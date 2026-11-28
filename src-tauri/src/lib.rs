mod commands;
mod fsio;
mod hexutil;
mod manifest;
mod net;
mod process;
mod scanner;
mod serial;
mod sysprobe;

pub fn run() {
    tauri::Builder::default()
        .manage(process::ProcessState::default())
        .manage(serial::SerialState::default())
        .manage(net::NetState::default())
        .invoke_handler(tauri::generate_handler![
            commands::scan_tools,
            commands::spawn_process,
            commands::read_process_output,
            commands::kill_process,
            commands::open_in_explorer,
            commands::open_url,
            commands::system_info,
            serial::list_serial_ports,
            serial::open_serial,
            serial::close_serial,
            serial::write_serial,
            net::net_open,
            net::net_send,
            net::net_close,
            fsio::read_file_hex,
            fsio::write_file_hex,
            sysprobe::probe_tools,
            sysprobe::list_usb_devices,
            sysprobe::port_owner
        ])
        .run(tauri::generate_context!())
        .expect("应用启动失败");
}
