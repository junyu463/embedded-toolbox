//! 前端可调用的全部宿主命令。新增能力先在这里加命令，再到 src/core/bridge.ts 登记。

use std::process::Command;

use serde::Serialize;
use tauri::{AppHandle, State};

use crate::manifest::ToolEntry;
use crate::process::{self, ProcessState, SpawnRequest};
use crate::scanner;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub os: String,
    pub arch: String,
    pub app_version: String,
    pub tools_dir: String,
    pub mode: String,
}

#[tauri::command]
pub fn scan_tools(app: AppHandle) -> Vec<ToolEntry> {
    scanner::scan_all(&app)
}

#[tauri::command]
pub fn spawn_process(state: State<'_, ProcessState>, req: SpawnRequest) -> Result<String, String> {
    process::spawn(&state, req)
}

#[tauri::command]
pub fn read_process_output(state: State<'_, ProcessState>, id: String) -> String {
    process::read_output(&state, &id)
}

#[tauri::command]
pub fn kill_process(state: State<'_, ProcessState>, id: String) -> Result<(), String> {
    process::kill(&state, &id)
}

#[tauri::command]
pub fn open_in_explorer(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("打开目录失败：{e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = path;
        Err("当前仅支持 Windows".into())
    }
}

#[tauri::command]
pub fn open_url(url: String) -> Result<(), String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("只允许打开 http(s) 地址".into());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/c", "start", "", &url])
            .spawn()
            .map_err(|e| format!("打开链接失败：{e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = url;
        Err("当前仅支持 Windows".into())
    }
}

#[tauri::command]
pub fn system_info(app: AppHandle) -> SystemInfo {
    let tools_dir = std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|p| p.join("tools").to_string_lossy().to_string()))
        .unwrap_or_default();

    SystemInfo {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        app_version: app.package_info().version.to_string(),
        tools_dir,
        mode: "tauri".to_string(),
    }
}
