//! 串口能力：枚举、打开、读线程、写入、关闭。
//! 只做数据搬运，协议解析交给前端工具。

use std::io::{ErrorKind, Read, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::hexutil::{parse_hex, to_hex};

#[derive(Default)]
pub struct SerialState {
    port: Arc<Mutex<Option<Box<dyn serialport::SerialPort>>>>,
    stop: Arc<AtomicBool>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortInfo {
    port_name: String,
    port_type: String,
    manufacturer: Option<String>,
    product: Option<String>,
    vid: Option<u16>,
    pid: Option<u16>,
    serial_number: Option<String>,
}

#[tauri::command]
pub fn list_serial_ports() -> Vec<PortInfo> {
    let Ok(ports) = serialport::available_ports() else {
        return Vec::new();
    };

    ports
        .into_iter()
        .map(|p| {
            let (port_type, manufacturer, product, vid, pid, serial_number) = match p.port_type {
                serialport::SerialPortType::UsbPort(info) => (
                    "UsbPort".to_string(),
                    info.manufacturer,
                    info.product,
                    Some(info.vid),
                    Some(info.pid),
                    info.serial_number,
                ),
                serialport::SerialPortType::PciPort => ("PciPort".to_string(), None, None, None, None, None),
                serialport::SerialPortType::BluetoothPort => {
                    ("BluetoothPort".to_string(), None, None, None, None, None)
                }
                serialport::SerialPortType::Unknown => ("Unknown".to_string(), None, None, None, None, None),
            };

            PortInfo {
                port_name: p.port_name,
                port_type,
                manufacturer,
                product,
                vid,
                pid,
                serial_number,
            }
        })
        .collect()
}

fn close_inner(state: &SerialState) {
    state.stop.store(true, Ordering::SeqCst);
    if let Ok(mut guard) = state.port.lock() {
        if let Some(port) = guard.take() {
            let _ = port.clear(serialport::ClearBuffer::All);
        }
    }
}

#[tauri::command]
pub fn open_serial(
    app: AppHandle,
    state: State<'_, SerialState>,
    port: String,
    baud: u32,
    data_bits: Option<u8>,
    stop_bits: Option<u8>,
    parity: Option<String>,
) -> Result<(), String> {
    close_inner(&state);

    let bits = match data_bits.unwrap_or(8) {
        5 => serialport::DataBits::Five,
        6 => serialport::DataBits::Six,
        7 => serialport::DataBits::Seven,
        _ => serialport::DataBits::Eight,
    };
    let stop_kind = match stop_bits.unwrap_or(1) {
        2 => serialport::StopBits::Two,
        _ => serialport::StopBits::One,
    };
    let check = match parity.as_deref() {
        Some("even") => serialport::Parity::Even,
        Some("odd") => serialport::Parity::Odd,
        _ => serialport::Parity::None,
    };

    let serial = serialport::new(&port, baud)
        .data_bits(bits)
        .stop_bits(stop_kind)
        .parity(check)
        .timeout(Duration::from_millis(50))
        .open()
        .map_err(|e| format!("打开 {port} 失败：{e}"))?;

    state.stop.store(false, Ordering::SeqCst);
    if let Ok(mut guard) = state.port.lock() {
        *guard = Some(serial);
    }

    let shared = state.port.clone();
    let stop = state.stop.clone();
    let handle = app.clone();

    std::thread::spawn(move || {
        let mut buf = [0u8; 2048];
        loop {
            if stop.load(Ordering::SeqCst) {
                break;
            }

            let read_result = {
                let mut guard = match shared.lock() {
                    Ok(g) => g,
                    Err(_) => break,
                };
                match guard.as_mut() {
                    Some(port) => port.read(&mut buf),
                    None => break,
                }
            };

            match read_result {
                Ok(0) => continue,
                Ok(n) => {
                    let _ = handle.emit("serial://data", to_hex(&buf[..n]));
                }
                Err(e) if e.kind() == ErrorKind::TimedOut => continue,
                Err(e) => {
                    let _ = handle.emit("serial://closed", e.to_string());
                    break;
                }
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub fn close_serial(state: State<'_, SerialState>) -> Result<(), String> {
    close_inner(&state);
    Ok(())
}

#[tauri::command]
pub fn write_serial(state: State<'_, SerialState>, hex: String) -> Result<usize, String> {
    let bytes = parse_hex(&hex)?;
    let mut guard = state.port.lock().map_err(|e| e.to_string())?;
    let port = guard.as_mut().ok_or("串口未打开")?;
    port.write_all(&bytes)
        .map_err(|e| format!("写入失败：{e}"))?;
    let _ = port.flush();
    Ok(bytes.len())
}
