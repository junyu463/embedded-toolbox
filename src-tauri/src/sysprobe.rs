//! 系统探测：只读地跑外部查询命令（where / 版本参数 / netstat / tasklist / powershell），
//! 用于环境自检、设备枚举与端口占用排查。不写注册表、不装服务。

use std::path::Path;
use std::process::{Command, Stdio};

use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
pub struct ProbeRequest {
    pub name: String,
    #[serde(default)]
    pub args: Vec<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProbeResult {
    pub name: String,
    pub found: bool,
    pub path: String,
    pub version: String,
    pub error: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsbDevice {
    pub name: String,
    pub class: String,
    pub status: String,
    pub vid: String,
    pub pid: String,
    pub serial_no: String,
    pub instance_id: String,
    pub com_port: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsbSnapshot {
    pub devices: Vec<UsbDevice>,
    pub ports: Vec<String>,
    pub error: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortOwner {
    pub protocol: String,
    pub local: String,
    pub remote: String,
    pub state: String,
    pub pid: u32,
    pub process: String,
}

/// 外部命令一律隐藏窗口，避免探测时闪黑框。
fn hidden(cmd: &mut Command) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = cmd;
    }
}

fn output_text(cmd: &mut Command) -> Option<String> {
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    hidden(cmd);
    let out = cmd.output().ok()?;
    Some(String::from_utf8_lossy(&out.stdout).to_string())
}

fn truncate(text: &str, max: usize) -> String {
    let trimmed = text.trim();
    if trimmed.chars().count() <= max {
        return trimmed.to_string();
    }
    trimmed.chars().take(max).collect::<String>() + "…"
}

/// 展开 %VAR% 形式的环境变量，未定义时替换为空串。
fn expand_env(input: &str) -> String {
    let mut out = String::new();
    let mut rest = input;
    while let Some(start) = rest.find('%') {
        let Some(end_rel) = rest[start + 1..].find('%') else {
            break;
        };
        out.push_str(&rest[..start]);
        let key = &rest[start + 1..start + 1 + end_rel];
        out.push_str(&std::env::var(key).unwrap_or_default());
        rest = &rest[start + 1 + end_rel + 1..];
    }
    out.push_str(rest);
    out
}

/// 解析可执行文件位置：绝对路径直接判断存在，否则交给 where。
fn resolve(name: &str) -> Option<String> {
    let name = expand_env(name);
    if name.contains('\\') || name.contains('/') {
        return if Path::new(&name).is_file() {
            Some(name)
        } else {
            None
        };
    }
    let mut cmd = Command::new("where");
    cmd.arg(&name);
    let text = output_text(&mut cmd)?;
    text.lines()
        .map(|l| l.trim())
        .find(|l| !l.is_empty())
        .map(|s| s.to_string())
}

/// 用约定的版本参数跑一次，取第一行有效输出（gcc / openocd 等会写到 stderr）。
fn run_version(path: &str, args: &[String]) -> String {
    let mut cmd = Command::new(path);
    cmd.args(args);
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hidden(&mut cmd);
    match cmd.output() {
        Ok(out) => {
            let mut text = String::from_utf8_lossy(&out.stdout).to_string();
            if text.trim().is_empty() {
                text = String::from_utf8_lossy(&out.stderr).to_string();
            }
            let line = text
                .lines()
                .map(|l| l.trim())
                .find(|l| !l.is_empty())
                .unwrap_or("");
            truncate(line, 160)
        }
        Err(e) => format!("运行失败：{e}"),
    }
}

#[tauri::command]
pub fn probe_tools(reqs: Vec<ProbeRequest>) -> Vec<ProbeResult> {
    reqs.into_iter()
        .map(|req| {
            let name = req.name.clone();
            match resolve(&name) {
                Some(path) => {
                    let version = if req.args.is_empty() {
                        String::new()
                    } else {
                        run_version(&path, &req.args)
                    };
                    ProbeResult {
                        name,
                        found: true,
                        path,
                        version,
                        error: String::new(),
                    }
                }
                None => ProbeResult {
                    name,
                    found: false,
                    path: String::new(),
                    version: String::new(),
                    error: "不在 PATH 中".to_string(),
                },
            }
        })
        .collect()
}

fn extract_after(instance: &str, key: &str) -> String {
    match instance.to_uppercase().find(key) {
        Some(idx) => instance[idx + key.len()..].chars().take(4).collect(),
        None => String::new(),
    }
}

fn com_port_of(name: &str) -> String {
    if let Some(idx) = name.find("(COM") {
        let rest = &name[idx + 1..];
        if let Some(end) = rest.find(')') {
            return rest[..end].trim().to_string();
        }
    }
    String::new()
}

fn usb_via_powershell() -> Result<Vec<UsbDevice>, String> {
    let script = concat!(
        "[Console]::OutputEncoding=[Text.Encoding]::UTF8;",
        "Get-PnpDevice -PresentOnly | Where-Object { $_.InstanceId -like 'USB\\*' } | ",
        "Select-Object FriendlyName,InstanceId,Status,Class | ConvertTo-Json -Compress"
    );
    let mut cmd = Command::new("powershell");
    cmd.args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script]);
    let text = output_text(&mut cmd).ok_or_else(|| "powershell 不可用".to_string())?;
    if text.trim().is_empty() {
        return Ok(Vec::new());
    }
    let value: serde_json::Value =
        serde_json::from_str(text.trim()).map_err(|e| format!("解析设备列表失败：{e}"))?;
    let items = match value {
        serde_json::Value::Array(list) => list,
        other => vec![other],
    };

    let mut devices = Vec::new();
    for item in items {
        let get = |key: &str| item.get(key).and_then(|v| v.as_str()).unwrap_or("").to_string();
        let instance = get("InstanceId");
        let name = get("FriendlyName");
        devices.push(UsbDevice {
            com_port: com_port_of(&name),
            vid: extract_after(&instance, "VID_"),
            pid: extract_after(&instance, "PID_"),
            serial_no: instance.rsplit('\\').next().unwrap_or("").to_string(),
            name,
            class: get("Class"),
            status: get("Status"),
            instance_id: instance,
        });
    }
    devices.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(devices)
}

#[tauri::command]
pub fn list_usb_devices() -> UsbSnapshot {
    let ports = serialport::available_ports()
        .map(|list| list.into_iter().map(|p| p.port_name).collect())
        .unwrap_or_default();

    match usb_via_powershell() {
        Ok(devices) => UsbSnapshot {
            devices,
            ports,
            error: String::new(),
        },
        Err(error) => UsbSnapshot {
            devices: Vec::new(),
            ports,
            error,
        },
    }
}

fn tasklist_map() -> std::collections::HashMap<u32, String> {
    let mut map = std::collections::HashMap::new();
    let mut cmd = Command::new("tasklist");
    cmd.args(["/FO", "CSV", "/NH"]);
    let Some(text) = output_text(&mut cmd) else {
        return map;
    };
    for line in text.lines() {
        let cells: Vec<&str> = line.split("\",\"").collect();
        if cells.len() < 2 {
            continue;
        }
        let name = cells[0].trim_matches('"').to_string();
        let pid = cells[1].trim_matches('"').trim().parse::<u32>().ok();
        if let Some(pid) = pid {
            map.insert(pid, name);
        }
    }
    map
}

#[tauri::command]
pub fn port_owner(port: u16) -> Vec<PortOwner> {
    let mut cmd = Command::new("netstat");
    cmd.args(["-ano"]);
    let Some(text) = output_text(&mut cmd) else {
        return Vec::new();
    };

    let suffix = format!(":{port}");
    let mut hits: Vec<PortOwner> = Vec::new();
    for line in text.lines() {
        let cells: Vec<&str> = line.split_whitespace().collect();
        if cells.len() < 4 {
            continue;
        }
        let protocol = cells[0];
        if protocol != "TCP" && protocol != "UDP" {
            continue;
        }
        let local = cells[1];
        if !local.ends_with(&suffix) {
            continue;
        }
        let (state, pid_text) = if cells.len() >= 5 {
            (cells[3], cells[4])
        } else {
            ("", cells[3])
        };
        let Ok(pid) = pid_text.parse::<u32>() else {
            continue;
        };
        if hits.iter().any(|h| h.pid == pid && h.local == local && h.protocol == protocol) {
            continue;
        }
        hits.push(PortOwner {
            protocol: protocol.to_string(),
            local: local.to_string(),
            remote: cells[2].to_string(),
            state: state.to_string(),
            pid,
            process: String::new(),
        });
    }

    if hits.is_empty() {
        return hits;
    }
    let names = tasklist_map();
    for hit in &mut hits {
        hit.process = names.get(&hit.pid).cloned().unwrap_or_default();
    }
    hits
}
