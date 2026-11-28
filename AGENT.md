# AGENT.md

本文件是本项目的强制约定，供编码代理阅读。内容是可执行的约束，不是产品说明文档。
改动任何接口（manifest 字段、provider、bridge 命令、`useToolHost`）必须先改本文件。

> **修改现有工具前先读 [§11 工具实现简介](#11-工具实现简介)**：每个工具落在哪些文件、依赖什么能力、实现时有哪些坑，都记在那里。
> 单次实现只允许做**同一个大模块**里的工具，一个模块做完验证通过后再进下一个。

## 1. 项目定位

Windows 绿色便携桌面壳：顶部搜索、左侧分类、右侧工具网格、底部状态栏，同时容纳自研内置工具与本机已有工具链（Keil、CubeMX、烧录器）。

- 形态参考图吧工具箱；视觉与交互基准 `prototype/index.html`（一次性原型，不参与构建）
- 不做：IDE、编译器、驱动安装器、云端账号体系
- 必须：解压即用、不写注册表、不装服务、断网可用

## 2. 技术栈（不得替换）

| 关注点 | 选型 |
| --- | --- |
| 应用壳 | Tauri 2 + Rust |
| 前端 | Vue 3 + TypeScript + Vite + Pinia + Vue Router |
| UI | 手写组件 + `src/styles/app.css` 的 CSS 变量，不引入 UI 组件库 |
| 图标 | 内联 SVG sprite（`IconSprite.vue`），不引外部图标 CDN |
| 串口 / USB | Rust 侧（`serialport` 枚举串口，USB 设备经 PowerShell Get-PnpDevice 查询），只经 bridge 暴露 |

## 3. 目录结构

```
src/
├─ main.ts / App.vue     # 外壳：IconSprite、抽屉、命令面板、Toast
├─ router/               # / 启动器，/tool/:id 内置工具宿主页
├─ views/                # LauncherView、ToolHostView
├─ components/           # TopBar、CategoryNav、ToolGrid、ToolCard、ToolDrawer、
│                        # CommandPalette、StatusBar、ToastHost、AppIcon、IconSprite
├─ core/
│  ├─ bridge.ts          # 唯一 IPC 入口（含浏览器 mock）
│  ├─ manifest.ts        # 校验、占位符解析
│  ├─ providers/         # builtin / external / script / web + 注册表
│  ├─ capabilities/      # 系统能力封装（serial …），只经 bridge 落地
│  ├─ hex.ts             # HEX / 文本与字节互转，协议类工具共用
│  ├─ tool-host.ts       # 内置工具页上下文
│  └─ storage.ts         # localStorage 兜底
├─ stores/               # registry、ui、runs（运行态）
├─ tools/<id>/ToolView.vue
└─ types/tool.ts
src-tauri/src/           # lib.rs、commands.rs、scanner.rs、process.rs、serial.rs、manifest.rs
core/builtin/            # 随包内置工具清单
tools/<id>/tool.json     # 绿色版即插即用，与 exe 同级
prototype/index.html     # 视觉参考，不参与构建
```

## 4. 分层

界面层 → 核心层 → 适配层 → 宿主层 → 系统与设备，只允许上层调用下层。

- 界面层只做展示与调度；核心层是 `stores/*`；适配层是 `core/providers/*`，把四类工具收敛为同一 `Tool` 模型
- 宿主层（Rust）独占进程、文件、打开目录/链接、系统信息、串口等系统能力
- 系统与设备只读探测，不写注册表、不装驱动

## 5. 工具模型

一个工具 = 一个目录 + 一份 `tool.json`。字段改动需同步 `src/types/tool.ts`、`src-tauri/src/manifest.rs` 与本节。

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 与目录名一致，全局唯一 |
| `name` | 是 | 展示名 |
| `version` | 否 | 缺省 `0.0.0` |
| `category` | 是 | `serial` / `flash` / `proto` / `calc` / `hw` / `doc` / `sys` |
| `type` | 是 | `builtin` / `external` / `script` / `web` |
| `entry` | 是 | builtin 页面标识；external exe 路径；script 脚本路径；web http(s) 地址 |
| `icon` | 否 | IconSprite 图标名 |
| `description` | 否 | 一句话简介，抽屉常显，建议 ≤ 40 字 |
| `detail` | 否 | 详细介绍，抽屉内默认折叠，换行分段 |
| `tags` | 否 | 搜索关键词 |
| `permissions` | 否 | `serial` / `usb` / `filesystem` / `network` / `process` / `admin` |
| `params` | 否 | 抽屉可编辑参数 `[{ key, label, value, placeholder? }]` |
| `args` | 否 | external / script 的固定参数，支持占位符 |
| `detect` | 否 | 探测规则 `registry:` / `glob:` / `env:`（仅声明，探测未实现） |
| `runtime` | 否 | script 解释器：`python`（默认）/ `node` / `powershell` / `cmd` |
| `requires` | 否 | `{ admin?: boolean, os?: string[] }` |

| type | 运行方式 | 典型用途 |
| --- | --- | --- |
| `builtin` | Vue 路由页面，同进程 | 串口、协议解析、计算换算 |
| `external` | 启动本机 exe 带参数 | Keil、CubeMX、厂商烧录器 |
| `script` | 解释器执行脚本，捕获 stdout/stderr | 批量转换、日志分析、环境自检 |
| `web` | 系统浏览器打开 | 数据手册、在线选型 |

加载优先级（同名 id 后者覆盖前者）：`core/builtin` < `tools/` < `data/user-tools`。`tools/` 优先读环境变量 `ETB_TOOLS_DIR`，否则从 exe 目录向上最多 4 层查找。`tool.json` 解析失败只打日志、不阻塞启动。

## 6. 扩展接口

### 6.1 新增内置工具

四步，不改主程序：新建 `src/tools/<id>/ToolView.vue` → 在 `src/tools/index.ts` 的 `builtinTools` 追加一项 → 图标在 `IconSprite.vue` 补 `<symbol>` → `npm run typecheck` 通过即生效，路由与网格按 manifest 自动生成。

```ts
// src/tools/index.ts（追加一项，示例）
{
  manifest: {
    id: 'crc-calc', name: 'CRC 计算器', version: '0.1.0',
    category: 'proto', type: 'builtin', entry: 'crc-calc', icon: 'calc',
    description: '一句话简介，抽屉常显',
    detail: '详细介绍，抽屉内默认折叠。\n\n支持换行分段。',
    tags: ['crc'], permissions: []
  },
  component: () => import('./crc-calc/ToolView.vue')   // 必须懒加载
}
```

### 6.2 工具页契约 `useToolHost()`

工具页**只**依赖这个接口，不得直接读 store、不得 `invoke`：

```ts
const host = useToolHost()
host.manifest / host.vars.port          // 参数与工程上下文
host.log('已连接 COM3', 'ok')            // level: info | ok | error
host.setStatus('运行中')
host.running                            // Ref<boolean>，只读
host.setRunning(true)                   // 工具内部状态驱动按钮
host.onStart(connect) / host.onStop(disconnect)
host.serial?.list() / open({ port, baud, dataBits?, stopBits?, parity? }) / write(bytes) / onData(cb)
host.net?.open(mode, host, port) / send(id, bytes, to?) / close(id) / onData(cb)
host.files?.read(path) / write(path, bytes) / reveal(path)
host.usb?.devices()                              // USB 设备与串口快照
host.proc?.probe([{ name, args }])               // 定位可执行文件并取版本
host.proc?.portOwner(port)                       // 查端口被哪个进程占用
```

- `serial` 需声明 `serial` 权限，`net` 需声明 `network` 权限，`files` 需声明 `filesystem` 权限，`usb` 需声明 `usb` 权限，`proc` 需声明 `process` 权限，未声明时为 `undefined`
- `vars` 含 `workspace`、`chip`、`serial` 及 `params` 的每个 key
- 启动 / 终止是**同一颗按钮同一位置**：`running` 为真渲染「终止」，否则渲染「启动」，工具页不要自己再画一颗开关
- 工具页不负责关闭自己，返回按钮由宿主页提供，返回时自动触发 `onStop`

### 6.3 新增外部 / 脚本 / 在线工具

只写 `tools/<id>/tool.json`，不改代码：

```json
{ "id": "keil", "name": "Keil µVision", "version": "5.38", "category": "flash", "type": "external",
  "entry": "%ProgramFiles(x86)%/Keil_v5/UV4/UV4.exe", "icon": "burn", "description": "带工程启动",
  "tags": ["keil"], "permissions": ["process"], "args": ["${workspace}"],
  "detect": ["registry:HKLM\\SOFTWARE\\Keil\\Products\\MDK"],
  "params": [{ "key": "workspace", "label": "工程文件", "value": "" }] }
```

```json
{ "id": "stlink-flash", "type": "script", "entry": "scripts/flash.py",
  "runtime": "python", "args": ["--chip", "${chip}"], "category": "flash" }
```

`entry` 里的 `%VAR%` 按环境变量展开，相对路径相对工具目录；占位符支持 `${workspace}` `${chip}` `${serial}` 与 `params` 的 key；脚本默认不弹控制台，输出由宿主捕获。

### 6.4 新增工具形态（少见）

四类 `type` 都表达不了时才做：`ToolType` 增新值 → `core/providers/` 实现 `ToolProvider` → `registerProvider(...)` → 若为内置页形态需改 `ToolHostView` → 同步第 5 节。

```ts
interface ToolProvider {
  readonly type: ToolType
  launch(i: { manifest: ToolEntry; vars: ResolveContext }): Promise<LaunchResult>
  stop?(handle: string): Promise<void>
}
// LaunchResult.kind: 'inline'（切内置页） | 'process'（已起进程） | 'none'（交给系统）
```

### 6.5 宿主命令（bridge）

前端只能通过 `src/core/bridge.ts` 调用宿主能力；新增能力 = Rust `#[tauri::command]` → bridge 登记 → `lib.rs` 的 `generate_handler!` 注册。

| bridge | Rust 命令 | 用途 |
| --- | --- | --- |
| `scanTools()` | `scan_tools` | 扫描工具目录，返回 `ToolEntry[]` |
| `spawnProcess({ program, args, cwd?, showWindow? })` | `spawn_process` | 起子进程，返回 handle |
| `readProcessOutput(handle)` | `read_process_output` | 取累计输出 |
| `killProcess(handle)` | `kill_process` | 结束进程 |
| `openInExplorer(path)` | `open_in_explorer` | 资源管理器定位 |
| `openUrl(url)` | `open_url` | 系统浏览器（仅 http/https） |
| `systemInfo()` | `system_info` | 系统、架构、版本、工具目录 |
| `listSerialPorts()` | `list_serial_ports` | 枚举串口 `[{ port, description }]` |
| `openSerial(port, baud, { dataBits?, stopBits?, parity? })` | `open_serial` | 打开串口，默认 8N1，bootloader 类工具用 8E1 |
| `closeSerial()` | `close_serial` | 关闭并结束读取线程 |
| `writeSerial(hex)` | `write_serial` | 按 HEX 写，返回字节数 |
| `onSerialData(cb)` | 事件 `serial://data` | 数据推送，payload 为 HEX |
| `onSerialClosed(cb)` | 事件 `serial://closed` | 拔线等异常断开 |
| `openNet(mode, host, port)` | `net_open` | 建立 TCP 客户端 / TCP 服务端 / UDP，返回连接 id |
| `sendNet(id, hex, to?)` | `net_send` | 发送数据，UDP 需给目标 `host:port` |
| `closeNet(id)` | `net_close` | 关闭连接或监听（服务端子连接一并释放） |
| `onNetData(cb)` | 事件 `net://data` | `{ id, hex, peer }` |
| `onNetAccept(cb)` | 事件 `net://accept` | 服务端接入新客户端 `{ id, peer }` |
| `onNetClosed(cb)` | 事件 `net://closed` | 断开原因 `{ id, reason }` |
| `readFileHex(path)` | `read_file_hex` | 读文件 `{ name, size, hex }`，上限 64 MB |
| `writeFileHex(path, hex)` | `write_file_hex` | 写文件并自动建目录，返回字节数 |
| `probeTools(reqs)` | `probe_tools` | 定位可执行文件并取版本首行；`args` 为空只查路径 |
| `listUsbDevices()` | `list_usb_devices` | USB 设备 `{ devices, ports, error }`，设备含 VID/PID/序列号/COM |
| `portOwnerPort(port)` | `port_owner` | 端口占用 `[{ protocol, local, remote, state, pid, process }]` |

系统探测类命令只读：`probe_tools` 用 `where` 定位后跑一次版本参数，`%VAR%` 由宿主展开；`list_usb_devices` 调 PowerShell `Get-PnpDevice` 并解析 JSON，串口另由 `serialport` 枚举；`port_owner` 解析 `netstat -ano` 并用 `tasklist` 补进程名。三者均以隐藏窗口方式启动，不写注册表。

串口同一时刻只允许一个工具占用，重复打开返回错误；读取线程 50ms 超时轮询。非 Tauri 环境 bridge 返回 mock（端口 COM3 / COM7、写入 80ms 回显、读文件返回 256 B 假固件、写文件只报字节数）并抛出明确错误。

### 6.6 未实现的接口（占位）

`detect` 规则解析、工程上下文（workspace / chip）、设置面板、工具导入导出。

## 7. 界面约定

- 顶部：全局搜索（`Ctrl+K` 命令面板）+ 主题切换 + 设置；左侧：分类 + 收藏 + 最近使用，单分类 6–12 项，超出拆分
- 右侧：网格 / 列表双视图，卡片含名称 + 类型标签 + 版本；底部：串口状态、USB 数、工程、版本
- 抽屉：启动脚本 / 外部工具后保持打开，并轮询 `readProcessOutput` 显示运行输出，便于看烧录进度
- 颜色 / 间距 / 圆角只用 `app.css` 的 CSS 变量，组件内不得新造色值或字号
- 交互基准（点击、悬停、抽屉、命令面板）以 `prototype/index.html` 为准

## 8. 命令与编码约定

TS `strict`（含 `noUnusedLocals`），Vue 用 `<script setup lang="ts">`；组件 PascalCase，工具目录与 `id` 用 kebab-case；注释只写中文且仅在逻辑不直观处；提交前必须 `npm run typecheck`。

Rust 工具链在 `D:\vibe\tool\rust`，未进系统 PATH，跑 `tauri:*` 前需 `$env:PATH = "D:\vibe\tool\rust\cargo\bin;" + $env:PATH`。

```bash
npm install        # 首次
npm run dev        # 浏览器预览（无宿主能力）
npm run typecheck  # 提交前必过
npm run build      # 产出 dist/
npm run tauri:dev  # 桌面端（需 Rust + MSVC）
npm run tauri:build
```

## 9. 禁止事项

- 前端直接访问串口、USB、文件系统或执行命令，一律走 `core/bridge.ts`
- 组件内直接 `invoke`，或绕过 `useToolHost()` 让工具页耦合 store
- 为单个工具修改主程序逻辑，必须走 manifest / provider / 内置注册表
- 写注册表、装驱动、进程注入、后台常驻服务
- 引入 Electron、UI 组件库或第二个状态库
- 改动无关文件、做未被要求的重构、实现清单外功能、跨大模块一次性铺开多个工具

## 10. 验收线

冷启动 → 网格可交互 ≤ 1.5s；50 个工具目录扫描 ≤ 200ms；主程序 ≤ 30MB，完整包 ≤ 80MB；断网可用，在线工具显式标注；单个工具异常（崩溃、超时、输出爆炸）不得影响主程序。

## 11. 工具实现简介

> 改任何现有工具之前先看本节。它记录每个工具落在哪些文件、依赖哪些宿主能力、实现时踩过的坑。
> 工具清单与完成状态在 [TOOLS.md](./TOOLS.md)，只作进度记录，不再是前置必读。

### 11.1 通用套路

- **内置工具 = 一个目录**：`src/tools/<id>/ToolView.vue` 是界面与逻辑，纯函数 / 查表数据放同目录的 `*.ts`（`crc.ts`、`modbus.ts`、`data.ts`…）。只有被两个以上工具复用的算法才上移到 `src/core/`，目前只有 `hex.ts`（HEX 解析与格式化）和 `firmware.ts`（HEX / SREC / BIN 互转、合并、填充）。
- **能力只走 `useToolHost()`**：工具页不直接 invoke 宿主命令，能力按 manifest 的 `permissions` 注入（`serial` / `network` / `filesystem` / `usb` / `process`），没声明就是 `undefined`，用前必须判空。
- **生命周期**：持续计算类在 `host.onStart` 里 `setRunning(true)` 并算一次、`onStop` 里停；一次性任务（自检、枚举、哈希、烧录）在 `onStart` 触发一次，再 `setRunning(true)` 让宿主保持运行态。
- **样式只复用 `app.css`**：骨架 `.calc` + `.calc-bar` + `.calc-cols` + `.calc-pane`；表单 `.calc-params`；读数 `.readouts` / `.readout`；表格 `.table`；代码块 `.codebox`；说明 `.crc-note`；页签 `.seg > button[aria-pressed]`；列表左栏直接复用 `.nav-item`；颜色只用 `var(--…)`。
- **长列表必须自带滚动**：`.calc-pane` 里的表格要包一层 `div` 并给 `overflow:auto; flex:1; min-height:0`，否则内容会把整页撑高，滚轮滚不动（`app.css` 外壳已用 `overflow:hidden` 兜底）。
- **脚本 / 在线 / 外部工具不用改前端**：只放 `tools/<id>/tool.json`，脚本入口在 `tools/<id>/scripts/`，宿主扫描目录即注册。Python 脚本第一件事必须把 stdout 设为 UTF-8（`sys.stdout.reconfigure(encoding="utf-8", errors="replace")`），否则中文输出在宿主侧按 UTF-8 读取会整行丢失。

### 11.2 各模块落点

| 模块 | 工具（id） | 实现要点 |
| --- | --- | --- |
| 协议与解析<br>`proto` | `crc-calc` `checksum` `frame-builder` `modbus-parse` `usb-descriptor` `codec-convert` `uds-parse` | 算法全在各目录内：`crc.ts`（14 预设 + 自定义参数，可导出 C 代码）、`sums.ts`（10 种校验）、`modbus.ts`、`usb.ts`、`uds.ts`、`codec.ts`；HEX 解析统一调 `core/hex.ts`；`frame-builder` 的 len / CRC 字段在渲染时按已生成字节回填 |
| 计算与换算<br>`calc` | `bit-ops` `byte-order` `uart-calc` `timer-calc` `can-timing` `adc-calc` `passive-code` `struct-layout` `analog-calc` `rf-budget` `rtos-calc` `power-calc` `image-oled` `text-oled` | 前 12 项纯前端、无能力依赖，输入即算，公式在组件内 `computed`；`image-oled` / `text-oled` 用 Canvas 渲染后二值化并按 SSD1306 页格式打包（每 8 行一页、纵向取位、bit0 在上），`text-oled` 的字体经 `FontFace` 从 ttf / otf 字节注册，仅本机内存有效 |
| 串口与总线<br>`serial` | `serial-monitor` `serial-plot` `serial-send-loop` `net-debug` `modbus-master`；脚本 `can-bus` `mqtt-client` `ble-scan`；外部 `logic-analyzer` | 串口类走 `host.serial`（打开 / 订阅 / 发送），TCP / UDP 走 `host.net`；`serial-monitor` 用 60 ms 空闲断帧、最多留 800 条；`serial-plot` 与 `serial-send-loop` 复用同一套收发；`modbus-master` 自己组帧并按时序轮询 |
| 烧录与固件<br>`flash` | `firmware-convert` `firmware-diff` `serial-isp`；脚本 `stlink-flash` `jlink-flash` `pyocd-flash` `esptool-flash` `avrdude-flash`；外部 `keil` | 格式互转 / 合并 / 填充都在 `core/firmware.ts`；`firmware-diff` 的 MD5 在 `diff.ts`（`file-hash` 也复用它）；`serial-isp` 走 `host.serial` + `host.files` 实现 STM32 bootloader 握手；5 个烧录脚本共用 `scripts/flash.py`，靠参数切换命令行工具 |
| 硬件与 BOM<br>`hw` | `package-size` `smd-code` `pinout` `power-select` `bom-organize` `ref-circuit` | 前三个是纯查表（`data.ts`：37 条封装 / 38 条丝印含同码多解、11 个连接器）；`power-select` 做 LDO 与 DCDC 双方案对比，结温 > 125 ℃ 标红；`bom-organize` 在前端解析 Tab / 逗号 / 分号与表头同义词，导出 CSV 走剪贴板；`ref-circuit` 8 个子电路各带一个速算 |
| 系统与环境<br>`sys` | `env-check` `device-enum` `port-owner` `binary-viewer` `file-hash` `log-filter`；脚本 `toolchain-matrix` | 宿主新增三个只读命令：`probe_tools`（where 定位 + 版本参数，`%VAR%` 由 Rust 展开）、`list_usb_devices`（PowerShell `Get-PnpDevice` + serialport）、`port_owner`（`netstat -ano` + `tasklist`）；`binary-viewer` 整文件读入后分页，宿主上限 64 MB；`file-hash` 的 SHA-256 是纯 TS 实现（`hash.ts`）；`log-filter` 全在前端 |
| 文档与资料<br>`doc` | `code-snippets` `error-codes` `build-errors`；脚本 `manual-index`；在线 `datasheet` | 三个内置都是查表（`data.ts`：18 段 HAL 片段 / 45 条返回码 / 20 条报错）；`code-snippets` 的内置片段固定只读，用户片段与自定义分类存在 localStorage（`user.ts` + `core/storage.ts`），支持只读锁；`manual-index` 依赖 `pdfminer.six`，未安装时打印安装提示后退出；`datasheet` 是 `type: web` 的外链项 |

### 11.3 改现有工具时的检查清单

1. **先递增版本号**：每个工具都必须有 `version`（内置在 `src/tools/index.ts` 的 manifest，脚本 / 在线 / 外部在 `tools/<id>/tool.json`）。只要改了该工具的代码、数据、文案或布局，就必须同步改版本号——功能或交互变化进位到 `x.(y+1).0`，纯文案 / 样式微调 `x.y.(z+1)`；同一个版本号不允许对应两种实现。版本号在启动器卡片与工具页右上角展示。
2. 先看同目录的 `*.ts`：算法与自检向量都在那里（CRC 用标准串 `123456789`，MD5 用 `abc`）。
3. 改 `detail` 文案必须与实现一致，别写还没做的能力。
4. 动权限要同时改 `permissions` 与代码里的判空，否则能力是 `undefined`。
5. 动布局要保证长表有独立滚动，1280×720 与最大化下都不出现整页滚动。
6. 新增内置工具：写 `src/tools/<id>/ToolView.vue` → 在 `src/tools/index.ts` 追加一项 → 图标只取 `IconSprite.vue` 里已有的 symbol id。
7. 涉及新宿主能力时，先改本文件 §6.5，再改 `bridge.ts` 与 `src-tauri`，工具侧只调能力。

## 12. 当前状态

已完成：M1 骨架（扫描 → 校验 → 注册 → 网格 → 抽屉 → 分发）、四类 provider、bridge 15 个命令、内置工具宿主页、3 个示例 `tool.json`、与原型一致的界面；启动 / 终止同键切换；简介 + 可折叠详细介绍。

内置工具：串口调试助手、位运算助手；**协议与解析模块 7 项**（CRC 计算器、校验和工具、帧构造器、Modbus 报文解析、USB 描述符解析、格式互转、UDS 报文解析）；**计算与换算模块 12 项**（位运算助手、字节序转换、串口参数计算、定时器 / PWM 计算、CAN 位时序计算、ADC / DAC 换算、元件代码速查、结构体对齐估算、模拟电路速算、无线链路预算、RTOS 参数换算、功耗与续航估算）；**串口与总线通信模块 9 项**（串口调试助手、串口波形绘制、串口循环发送、TCP / UDP 调试、Modbus RTU 主站，以及脚本型 CAN 收发 / MQTT 调试 / BLE 扫描与外部 PulseView）；**烧录与固件模块 8 项**（内置：固件格式转换、固件比对与校验、串口 ISP 烧写；脚本：ST-Link、J-Link、pyOCD、esptool、avrdude）；**硬件与 BOM 模块 6 项**（封装尺寸速查、丝印反查型号、接口引脚定义、电源选型、BOM 整理、参考电路速算）；**系统与环境模块 7 项**（内置：环境自检、设备枚举、端口占用排查、二进制 / HEX 查看器、文件哈希校验、日志过滤；脚本：工具链版本矩阵）；**文档与资料模块 5 项**（内置：代码片段库、错误码速查、编译链接报错速查；脚本：手册本地检索；在线：数据手册速查）。

校验方式：`npm run typecheck`、`vite build`、`cargo check`、`tauri build --debug`；CRC 14 个预设对照标准 check 值、Modbus / UDS / USB / 格式互转均用参考向量跑过，MD5 对照标准 "abc" 向量，界面行为在浏览器逐项验证。
