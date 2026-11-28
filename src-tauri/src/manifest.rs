//! tool.json 的 Rust 侧结构。字段改动需同步 src/types/tool.ts 与 AGENT.md。

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolParam {
    pub key: String,
    pub label: String,
    #[serde(default)]
    pub value: String,
    #[serde(default)]
    pub placeholder: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolManifest {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub version: String,
    pub category: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub entry: String,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub detail: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub permissions: Vec<String>,
    #[serde(default)]
    pub params: Vec<ToolParam>,
    #[serde(default)]
    pub args: Vec<String>,
    #[serde(default)]
    pub detect: Vec<String>,
    #[serde(default)]
    pub runtime: Option<String>,
    #[serde(default)]
    pub requires: Option<serde_json::Value>,
}

/// 注册中心条目：manifest + 来源，前端 ToolEntry 与之对应。
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolEntry {
    #[serde(flatten)]
    pub manifest: ToolManifest,
    pub source: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dir: Option<String>,
}
