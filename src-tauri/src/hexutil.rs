//! 十六进制串与字节的互转，串口 / 网络 / 文件读写共用。

/// 宽松解析：忽略空格、逗号、0x 等非十六进制字符；位数为奇数时报错。
pub fn parse_hex(input: &str) -> Result<Vec<u8>, String> {
    let clean: Vec<u8> = input
        .chars()
        .filter(|c| c.is_ascii_hexdigit())
        .map(|c| c as u8)
        .collect();

    if clean.len() % 2 != 0 {
        return Err("十六进制数据长度必须为偶数".to_string());
    }

    let text = String::from_utf8_lossy(&clean).to_string();
    (0..text.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&text[i..i + 2], 16).map_err(|e| e.to_string()))
        .collect()
}

/// 小写、无分隔符，前端 `hexToBytes` 可直接还原。
pub fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}
