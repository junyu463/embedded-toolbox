<div align="center">

<img src="docs/cover.png" alt="嵌入式工程师工具箱" width="100%">

# 嵌入式工程师工具箱

**把日常调试要用的五十多个小工具塞进一个离线桌面程序里**

[![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Vue](https://img.shields.io/badge/Vue-3-42B883?logo=vue.js&logoColor=white)](https://vuejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License](https://img.shields.io/badge/License-MIT-c6f24d)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D4?logo=windows&logoColor=white)](#)

</div>

---

## 这是什么

调试现场的常见困境：协议帧要算 CRC、串口要看 HEX、寄存器位要换算、BOM 要整理、封装尺寸要查、手册要翻——每个需求背后都是一个网页工具，注册、广告、断网就废。

这个工具箱把它们收拢成一个 **单文件桌面程序**：全离线、无账号、无遥测，启动即用，57 个工具分七大类，随点随开。

## 界面

<div align="center">

| 启动页 | CRC 计算器 |
| --- | --- |
| ![启动页](docs/screenshots/launcher.jpg) | ![CRC 计算器](docs/screenshots/crc-calculator.jpg) |

| 图片转 OLED 字模 |
| --- |
| ![图片转 OLED](docs/screenshots/image-oled.jpg) |

</div>

## 功能一览

| 分类 | 数量 | 典型工具 |
| --- | ---: | --- |
| 协议与解析 | 7 | CRC 计算器、校验和（BCC/LRC/Fletcher/Adler）、帧构造器、Modbus RTU 解析、UDS 诊断解析、USB 描述符解析、格式互转 |
| 计算与换算 | 14 | 位运算助手、字节序与 IEEE754、串口 BRR、定时器 / PWM、CAN 位时序、ADC / DAC、无源元件代码、封装尺寸、丝印反查、接口引脚、电源选型、BOM 整理、参考电路速算、图片 / 汉字转 OLED 字模 |
| 串口与总线 | 5 + 4 | 串口调试助手、I2C / SPI 扫描、CAN 总线工具、MQTT 客户端、逻辑分析仪数据查看、BLE 扫描 |
| 烧录与固件 | 3 + 5 | 固件格式转换（HEX / SREC / BIN）、固件比对校验、串口 ISP 烧写；ST-Link / J-Link / pyOCD / esptool / avrdude 脚本封装 |
| 硬件与 BOM | 6 | 封装尺寸速查、丝印反查、接口引脚定义、电源选型、BOM 整理、参考电路 |
| 系统与环境 | 6 + 2 | 工具链自检、USB 设备枚举、端口占用排查、二进制查看器、文件哈希、日志过滤；工具链版本矩阵、Keil 工程助手 |
| 资料与文档 | 3 + 2 | 代码片段库（可自定义）、编译链接报错速查、错误码对照；PDF 手册建索引检索、芯片手册导航 |

合计 **44 个内置工具 + 13 个脚本 / 在线工具**。所有内置工具均为纯前端实现，不联网、不写注册表；脚本类工具调用本机已装好的命令行（Python / arm-none-eabi / OpenOCD 等），是否可用由「系统与环境 → 工具链自检」统一检测。

### 几个细节

- **代码片段库**可新建分类、写自己的注释、标记只读，数据存在本机。
- **字模工具**支持任意 M×N 像素（8–256 × 8–128），输出 SSD1306 页格式 C 数组，汉字支持导入 TTF / OTF 与自定义字号。
- **BOM 整理**支持表头识别、按型号合并位号、成本汇总并导出 CSV。
- 每个工具都带版本号，卡片、详情、页头均可见。

## 安装

**方式一：安装包**（推荐）

从 [Releases](../../releases) 下载 `embedded-toolbox_x.y.z_x64-setup.exe`，双击安装即可。约 9 MB 磁盘占用；若系统缺少 WebView2 运行时，安装器会提示在线补装。

**方式二：绿色版**

下载同页面的 `embedded-toolbox.exe` 单独运行，不写注册表，拷走即用。

> 程序为未签名构建，首次运行时 SmartScreen 可能提示，选择「更多信息 → 仍要运行」即可。

## 从源码构建

```bash
# 依赖：Node 18+ / pnpm 或 npm、Rust 1.77+、WebView2（Win10 1803+ 一般已自带）
npm install
npm run tauri:dev        # 开发调试
npm run tauri:build      # 打 release 包，产物在 src-tauri/target/release/bundle
```

常用校验：

```bash
npm run typecheck        # vue-tsc 类型检查
npm run tauri:build -- --debug --no-bundle   # 只编译 exe，不打安装包
```

### 脚本类工具的额外依赖

- Python 3.10+（`pdfminer.six` 用于手册索引、`pyserial` 用于部分串口脚本）
- 烧录类脚本需对应的官方命令行工具在 PATH 中：`ST-LINK_CLI` / `JLink` / `pyocd` / `esptool.py` / `avrdude`

## 项目结构

```
src/
  tools/            # 每个工具一个目录：ToolView.vue + 可选的数据文件
  core/             # 跨工具能力：工具宿主、桥接、串口、文件、固件算法
  views/            # 启动器与工具页外壳
  stores/           # 收藏、设置、主题
  styles/app.css    # 设计令牌与全部样式类
src-tauri/          # Rust 侧：串口、文件读写、系统探测、脚本执行
tools/              # 脚本类工具（tool.json + scripts/），运行时扫描注册
docs/               # README 用图
AGENT.md            # 接口契约与实现约定（改代码前先读）
TOOLS.md            # 模块与工具清单
```

## 文档

- [AGENT.md](AGENT.md) —— 宿主能力、工具 manifest、样式类与各模块实现落点；改动前请先读 §11
- [TOOLS.md](TOOLS.md) —— 七大模块的完整清单与状态

## 已知限制

- 仅面向 Windows；串口、文件与进程相关能力依赖 Windows API 与 PowerShell。
- 串口调试助手当前固定 8N1，数据位 / 校验位与循环发送在计划中。
- CAN FD 数据段时序、USB 描述符的少数类特定描述符尚未覆盖。
- 脚本类工具依赖本机环境，缺失时会在输出里给出明确提示而不是静默失败。

## 许可证

[MIT](LICENSE) © 2026 junyu463
