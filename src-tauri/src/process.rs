//! 进程生命周期：只负责「怎么跑起来」和「怎么收日志」，
//! 用什么程序、带什么参数由前端的 provider 决定。

use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};

use serde::Deserialize;

#[derive(Default)]
pub struct ProcessState {
    children: Arc<Mutex<HashMap<String, Child>>>,
    output: Arc<Mutex<HashMap<String, String>>>,
    seq: Arc<Mutex<u32>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnRequest {
    pub program: String,
    #[serde(default)]
    pub args: Vec<String>,
    #[serde(default)]
    pub cwd: Option<String>,
    /// 外部 GUI 工具为 true；脚本默认隐藏窗口
    #[serde(default)]
    pub show_window: bool,
}

fn append_output(buf: &Arc<Mutex<HashMap<String, String>>>, id: &str, line: &str) {
    if let Ok(mut map) = buf.lock() {
        let entry = map.entry(id.to_string()).or_default();
        entry.push_str(line);
        entry.push('\n');
    }
}

pub fn spawn(state: &ProcessState, req: SpawnRequest) -> Result<String, String> {
    let id = {
        let mut seq = state.seq.lock().map_err(|e| e.to_string())?;
        *seq += 1;
        format!("proc-{}", *seq)
    };

    let mut cmd = Command::new(&req.program);
    cmd.args(&req.args);
    if let Some(cwd) = req.cwd.as_ref().filter(|c| !c.is_empty()) {
        cmd.current_dir(cwd);
    }
    cmd.stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::null());

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        if !req.show_window {
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("启动 {} 失败：{e}", req.program))?;

    {
        let mut map = state.output.lock().map_err(|e| e.to_string())?;
        map.insert(id.clone(), String::new());
    }

    if let Some(stdout) = child.stdout.take() {
        let buf = state.output.clone();
        let key = id.clone();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                append_output(&buf, &key, &line);
            }
        });
    }

    if let Some(stderr) = child.stderr.take() {
        let buf = state.output.clone();
        let key = id.clone();
        std::thread::spawn(move || {
            for line in BufReader::new(stderr).lines().map_while(Result::ok) {
                append_output(&buf, &key, &format!("[stderr] {line}"));
            }
        });
    }

    state
        .children
        .lock()
        .map_err(|e| e.to_string())?
        .insert(id.clone(), child);

    Ok(id)
}

pub fn read_output(state: &ProcessState, id: &str) -> String {
    state
        .output
        .lock()
        .ok()
        .and_then(|map| map.get(id).cloned())
        .unwrap_or_default()
}

pub fn kill(state: &ProcessState, id: &str) -> Result<(), String> {
    let mut children = state.children.lock().map_err(|e| e.to_string())?;
    if let Some(mut child) = children.remove(id) {
        let _ = child.kill();
        let _ = child.wait();
    }
    Ok(())
}
