//! 网络能力：TCP 客户端 / TCP 服务端 / UDP，读写线程与事件推送。
//! 只做字节搬运，协议解析（MQTT、Modbus TCP 等）交给前端工具。

use std::collections::HashMap;
use std::io::{ErrorKind, Read, Write};
use std::net::{TcpListener, TcpStream, UdpSocket};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::hexutil::{parse_hex, to_hex};

pub struct Conn {
    stop: Arc<AtomicBool>,
    writer: Arc<Mutex<Option<Box<dyn Write + Send>>>>,
    udp: Option<Arc<UdpSocket>>,
}

#[derive(Default)]
pub struct NetState {
    conns: Arc<Mutex<HashMap<String, Conn>>>,
    seq: Arc<AtomicU64>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct NetData {
    id: String,
    hex: String,
    peer: Option<String>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct NetClosed {
    id: String,
    reason: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct NetAccept {
    id: String,
    peer: String,
}

fn read_loop(app: AppHandle, id: String, mut reader: Box<dyn Read + Send>, stop: Arc<AtomicBool>, peer: Option<String>) {
    let mut buf = [0u8; 4096];
    loop {
        if stop.load(Ordering::SeqCst) {
            break;
        }
        match reader.read(&mut buf) {
            Ok(0) => {
                let _ = app.emit(
                    "net://closed",
                    NetClosed { id: id.clone(), reason: "对端关闭连接".into() },
                );
                break;
            }
            Ok(n) => {
                let _ = app.emit(
                    "net://data",
                    NetData { id: id.clone(), hex: to_hex(&buf[..n]), peer: peer.clone() },
                );
            }
            Err(e) if e.kind() == ErrorKind::WouldBlock || e.kind() == ErrorKind::TimedOut => continue,
            Err(e) => {
                let _ = app.emit(
                    "net://closed",
                    NetClosed { id: id.clone(), reason: e.to_string() },
                );
                break;
            }
        }
    }
}

#[tauri::command]
pub fn net_open(
    app: AppHandle,
    state: State<'_, NetState>,
    mode: String,
    host: String,
    port: u16,
) -> Result<String, String> {
    let seq = state.seq.fetch_add(1, Ordering::SeqCst) + 1;
    let id = format!("net{seq}");

    match mode.as_str() {
        "tcp-client" => {
            let addr = format!("{host}:{port}");
            let socket: std::net::SocketAddr = addr.parse().map_err(|_| format!("地址无效：{addr}"))?;
            let stream = TcpStream::connect_timeout(&socket, Duration::from_secs(5))
                .map_err(|e| format!("连接 {addr} 失败：{e}"))?;
            let _ = stream.set_nodelay(true);
            let reader = stream.try_clone().map_err(|e| e.to_string())?;
            let stop = Arc::new(AtomicBool::new(false));
            let peer = stream.peer_addr().ok().map(|p| p.to_string());

            let t_app = app.clone();
            let t_id = id.clone();
            let t_stop = stop.clone();
            std::thread::spawn(move || read_loop(t_app, t_id, Box::new(reader), t_stop, peer));

            state.conns.lock().map_err(|e| e.to_string())?.insert(
                id.clone(),
                Conn {
                    stop,
                    writer: Arc::new(Mutex::new(Some(Box::new(stream)))),
                    udp: None,
                },
            );
        }
        "tcp-server" => {
            let listener = TcpListener::bind(format!("{host}:{port}"))
                .map_err(|e| format!("监听 {host}:{port} 失败：{e}"))?;
            listener.set_nonblocking(true).map_err(|e| e.to_string())?;
            let stop = Arc::new(AtomicBool::new(false));
            let conns = state.conns.clone();
            let t_app = app.clone();
            let base = id.clone();
            let t_stop = stop.clone();

            std::thread::spawn(move || {
                let mut count = 0u32;
                loop {
                    if t_stop.load(Ordering::SeqCst) {
                        break;
                    }
                    match listener.accept() {
                        Ok((stream, peer)) => {
                            count += 1;
                            let child = format!("{base}#{count}");
                            let _ = stream.set_nodelay(true);
                            let _ = t_app.emit(
                                "net://accept",
                                NetAccept { id: child.clone(), peer: peer.to_string() },
                            );
                            let Ok(reader) = stream.try_clone() else { continue };
                            let child_stop = Arc::new(AtomicBool::new(false));
                            if let Ok(mut guard) = conns.lock() {
                                guard.insert(
                                    child.clone(),
                                    Conn {
                                        stop: child_stop.clone(),
                                        writer: Arc::new(Mutex::new(Some(Box::new(stream)))),
                                        udp: None,
                                    },
                                );
                            }
                            let a = t_app.clone();
                            let cid = child.clone();
                            let peer_text = peer.to_string();
                            std::thread::spawn(move || {
                                read_loop(a, cid, Box::new(reader), child_stop, Some(peer_text))
                            });
                        }
                        Err(e) if e.kind() == ErrorKind::WouldBlock => {
                            std::thread::sleep(Duration::from_millis(50));
                        }
                        Err(e) => {
                            let _ = t_app.emit(
                                "net://closed",
                                NetClosed { id: base.clone(), reason: e.to_string() },
                            );
                            break;
                        }
                    }
                }
            });

            state.conns.lock().map_err(|e| e.to_string())?.insert(
                id.clone(),
                Conn { stop, writer: Arc::new(Mutex::new(None)), udp: None },
            );
        }
        "udp" => {
            let socket = UdpSocket::bind(format!("{host}:{port}"))
                .map_err(|e| format!("绑定 {host}:{port} 失败：{e}"))?;
            socket.set_read_timeout(Some(Duration::from_millis(200))).ok();
            let sock = Arc::new(socket);
            let reader = sock.try_clone().map_err(|e| e.to_string())?;
            reader.set_read_timeout(Some(Duration::from_millis(200))).ok();
            let stop = Arc::new(AtomicBool::new(false));
            let a = app.clone();
            let sid = id.clone();
            let st = stop.clone();

            std::thread::spawn(move || {
                let mut buf = [0u8; 4096];
                loop {
                    if st.load(Ordering::SeqCst) {
                        break;
                    }
                    match reader.recv_from(&mut buf) {
                        Ok((n, peer)) => {
                            let _ = a.emit(
                                "net://data",
                                NetData {
                                    id: sid.clone(),
                                    hex: to_hex(&buf[..n]),
                                    peer: Some(peer.to_string()),
                                },
                            );
                        }
                        Err(e) if e.kind() == ErrorKind::WouldBlock || e.kind() == ErrorKind::TimedOut => continue,
                        Err(e) => {
                            let _ = a.emit(
                                "net://closed",
                                NetClosed { id: sid.clone(), reason: e.to_string() },
                            );
                            break;
                        }
                    }
                }
            });

            state.conns.lock().map_err(|e| e.to_string())?.insert(
                id.clone(),
                Conn { stop, writer: Arc::new(Mutex::new(None)), udp: Some(sock) },
            );
        }
        other => return Err(format!("不支持的模式：{other}")),
    }

    Ok(id)
}

#[tauri::command]
pub fn net_send(state: State<'_, NetState>, id: String, hex: String, to: Option<String>) -> Result<usize, String> {
    let bytes = parse_hex(&hex)?;
    let conns = state.conns.lock().map_err(|e| e.to_string())?;
    let conn = conns.get(&id).ok_or("连接不存在或已关闭")?;

    if let Some(socket) = &conn.udp {
        let target = to.ok_or("UDP 需要提供目标地址")?;
        let sent = socket
            .send_to(&bytes, &target)
            .map_err(|e| format!("发送失败：{e}"))?;
        return Ok(sent);
    }

    let mut guard = conn.writer.lock().map_err(|e| e.to_string())?;
    let writer = guard.as_mut().ok_or("该连接不可写（服务端请使用客户端连接发送）")?;
    writer.write_all(&bytes).map_err(|e| format!("发送失败：{e}"))?;
    let _ = writer.flush();
    Ok(bytes.len())
}

#[tauri::command]
pub fn net_close(state: State<'_, NetState>, id: String) -> Result<(), String> {
    let mut conns = state.conns.lock().map_err(|e| e.to_string())?;
    if let Some(conn) = conns.remove(&id) {
        conn.stop.store(true, Ordering::SeqCst);
    }
    let children: Vec<String> = conns
        .keys()
        .filter(|k| k.starts_with(&format!("{id}#")))
        .cloned()
        .collect();
    for child in children {
        if let Some(conn) = conns.remove(&child) {
            conn.stop.store(true, Ordering::SeqCst);
        }
    }
    Ok(())
}
