/**
 * 前端与宿主层（Rust）之间的唯一通道。
 * 所有 IPC 必须在 bridge 中登记，业务代码禁止直接调用 invoke。
 */
import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import type { ToolEntry } from '@/types/tool'
import type { SerialPortInfo } from '@/core/capabilities/serial'

export const IS_TAURI = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export interface SpawnRequest {
  program: string
  args: string[]
  cwd?: string | null
  /** 外部 GUI 工具需要窗口；脚本默认隐藏 */
  showWindow?: boolean
}

export interface SystemInfo {
  os: string
  arch: string
  appVersion: string
  toolsDir: string
  mode: 'tauri' | 'browser'
}

export interface ProbeRequest {
  name: string
  /** 为空时只解析位置，不执行程序 */
  args?: string[]
}

export interface ProbeResult {
  name: string
  found: boolean
  path: string
  version: string
  error: string
}

export interface UsbDevice {
  name: string
  class: string
  status: string
  vid: string
  pid: string
  serialNo: string
  instanceId: string
  comPort: string
}

export interface UsbSnapshot {
  devices: UsbDevice[]
  ports: string[]
  error: string
}

export interface PortOwnerInfo {
  protocol: string
  local: string
  remote: string
  state: string
  pid: number
  process: string
}

interface RawToolEntry extends Record<string, unknown> {
  source?: string
  dir?: string
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!IS_TAURI) throw new Error(`预览模式不支持宿主命令：${cmd}`)
  return invoke<T>(cmd, args)
}

/** 浏览器预览用的假数据，仅用于 npm run dev 时查看界面。 */
const PREVIEW_TOOLS: RawToolEntry[] = [
  {
    id: 'keil', name: 'Keil µVision', version: '5.38', category: 'flash', type: 'external',
    entry: '%ProgramFiles(x86)%/Keil_v5/UV4/UV4.exe', icon: 'burn',
    description: '挂载本机 Keil 安装目录，启动时带上当前工程。',
    tags: ['keil', 'mdk', 'ide'], permissions: ['process'],
    args: ['${workspace}'], detect: ['registry:HKLM\\SOFTWARE\\Keil\\Products\\MDK'],
    source: 'external', dir: 'tools/keil'
  },
  {
    id: 'stlink-flash', name: 'ST-Link 烧录', version: '1.3.0', category: 'flash', type: 'script',
    entry: 'scripts/flash.py', runtime: 'python', icon: 'burn',
    description: '封装 STM32CubeProgrammer CLI，一键擦除、写入、校验。',
    tags: ['stlink', 'swd', '烧录'], permissions: ['process', 'usb'],
    source: 'external', dir: 'tools/stlink-flash'
  },
  {
    id: 'datasheet', name: '数据手册速查', version: '1.0.0', category: 'doc', type: 'web',
    entry: 'https://www.st.com/resource/en/datasheet/stm32f407vg.pdf', icon: 'book',
    description: '按型号跳转厂商手册页面。',
    tags: ['手册', 'pdf'], permissions: ['network'],
    source: 'external', dir: 'tools/datasheet'
  }
]

export const bridge = {
  /** 扫描 core/builtin、tools/、data/user-tools 下的 tool.json */
  async scanTools(): Promise<ToolEntry[]> {
    if (!IS_TAURI) return PREVIEW_TOOLS as unknown as ToolEntry[]
    const raw = await call<RawToolEntry[]>('scan_tools')
    return raw as unknown as ToolEntry[]
  },

  async spawnProcess(req: SpawnRequest): Promise<string> {
    return call<string>('spawn_process', { req })
  },

  async readProcessOutput(id: string): Promise<string> {
    return call<string>('read_process_output', { id })
  },

  async killProcess(id: string): Promise<void> {
    return call<void>('kill_process', { id })
  },

  async openInExplorer(path: string): Promise<void> {
    return call<void>('open_in_explorer', { path })
  },

  async openUrl(url: string): Promise<void> {
    return call<void>('open_url', { url })
  },

  async systemInfo(): Promise<SystemInfo> {
    if (!IS_TAURI) {
      return { os: 'browser', arch: '-', appVersion: '0.1.0', toolsDir: 'tools/', mode: 'browser' }
    }
    return call<SystemInfo>('system_info')
  },

  /* ---------- 串口 ---------- */

  async listSerialPorts(): Promise<SerialPortInfo[]> {
    return call<SerialPortInfo[]>('list_serial_ports')
  },

  async openSerial(
    port: string,
    baud: number,
    options?: { dataBits?: number; stopBits?: number; parity?: string }
  ): Promise<void> {
    return call<void>('open_serial', {
      port,
      baud,
      dataBits: options?.dataBits ?? null,
      stopBits: options?.stopBits ?? null,
      parity: options?.parity ?? null
    })
  },

  async closeSerial(): Promise<void> {
    return call<void>('close_serial')
  },

  /** 以十六进制串传输，避免数组序列化开销 */
  async writeSerial(hex: string): Promise<number> {
    return call<number>('write_serial', { hex })
  },

  onSerialData(cb: (hex: string) => void): Promise<UnlistenFn> {
    if (!IS_TAURI) return Promise.resolve(() => undefined)
    return listen<string>('serial://data', (e) => cb(e.payload))
  },

  onSerialClosed(cb: (reason: string) => void): Promise<UnlistenFn> {
    if (!IS_TAURI) return Promise.resolve(() => undefined)
    return listen<string>('serial://closed', (e) => cb(e.payload))
  },

  /* ---------- 网络 ---------- */

  async openNet(mode: 'tcp-client' | 'tcp-server' | 'udp', host: string, port: number): Promise<string> {
    return call<string>('net_open', { mode, host, port })
  },

  /** 以十六进制串发送，to 仅 UDP 需要 */
  async sendNet(id: string, hex: string, to?: string): Promise<number> {
    return call<number>('net_send', { id, hex, to: to ?? null })
  },

  async closeNet(id: string): Promise<void> {
    return call<void>('net_close', { id })
  },

  onNetData(cb: (payload: { id: string; hex: string; peer?: string | null }) => void): Promise<UnlistenFn> {
    if (!IS_TAURI) return Promise.resolve(() => undefined)
    return listen<{ id: string; hex: string; peer?: string | null }>('net://data', (e) => cb(e.payload))
  },

  onNetAccept(cb: (payload: { id: string; peer: string }) => void): Promise<UnlistenFn> {
    if (!IS_TAURI) return Promise.resolve(() => undefined)
    return listen<{ id: string; peer: string }>('net://accept', (e) => cb(e.payload))
  },

  onNetClosed(cb: (payload: { id: string; reason: string }) => void): Promise<UnlistenFn> {
    if (!IS_TAURI) return Promise.resolve(() => undefined)
    return listen<{ id: string; reason: string }>('net://closed', (e) => cb(e.payload))
  },

  /* ---------- 文件 ---------- */

  async readFileHex(path: string): Promise<{ name: string; size: number; hex: string }> {
    return call<{ name: string; size: number; hex: string }>('read_file_hex', { path })
  },

  async writeFileHex(path: string, hex: string): Promise<number> {
    return call<number>('write_file_hex', { path, hex })
  },

  /* ---------- 系统探测 ---------- */

  async probeTools(reqs: ProbeRequest[]): Promise<ProbeResult[]> {
    if (!IS_TAURI) {
      return reqs.map((req) => {
        const mock = PREVIEW_PROBES[req.name.toLowerCase()]
        return mock
          ? { name: req.name, found: true, path: mock.path, version: mock.version, error: '' }
          : { name: req.name, found: false, path: '', version: '', error: '不在 PATH 中' }
      })
    }
    return call<ProbeResult[]>('probe_tools', { reqs })
  },

  async listUsbDevices(): Promise<UsbSnapshot> {
    if (!IS_TAURI) {
      return {
        devices: [
          { name: 'STMicroelectronics STLink Virtual COM Port (COM3)', class: 'Ports', status: 'OK', vid: '0483', pid: '374B', serialNo: '066BFF575052717867111944', instanceId: 'USB\\VID_0483&PID_374B\\066BFF', comPort: 'COM3' },
          { name: 'USB 串行设备 (COM7)', class: 'Ports', status: 'OK', vid: '1A86', pid: '7523', serialNo: '5B4A123456', instanceId: 'USB\\VID_1A86&PID_7523\\5B4A', comPort: 'COM7' },
          { name: 'USB Composite Device', class: 'USB', status: 'OK', vid: '046D', pid: 'C52B', serialNo: '6B1A2C3D', instanceId: 'USB\\VID_046D&PID_C52B\\6B1A', comPort: '' }
        ],
        ports: ['COM3', 'COM7'],
        error: ''
      }
    }
    return call<UsbSnapshot>('list_usb_devices')
  },

  async portOwnerPort(port: number): Promise<PortOwnerInfo[]> {
    if (!IS_TAURI) {
      return port === 1420
        ? [{ protocol: 'TCP', local: '127.0.0.1:1420', remote: '0.0.0.0:0', state: 'LISTENING', pid: 14200, process: 'node.exe' }]
        : []
    }
    return call<PortOwnerInfo[]>('port_owner', { port })
  }
}

/** 预览模式下的假探测结果，仅用于 npm run dev 查看界面 */
const PREVIEW_PROBES: Record<string, { path: string; version: string }> = {
  python: { path: 'C:\\Program Files\\Python311\\python.exe', version: 'Python 3.11.5' },
  'arm-none-eabi-gcc': { path: 'C:\\Program Files\\Arm GNU Toolchain\\bin\\arm-none-eabi-gcc.exe', version: 'arm-none-eabi-gcc (Arm GNU Toolchain 12.2) 12.2.1' },
  openocd: { path: 'C:\\OpenOCD\\bin\\openocd.exe', version: 'Open On-Chip Debugger 0.12.0' },
  git: { path: 'C:\\Program Files\\Git\\cmd\\git.exe', version: 'git version 2.42.0.windows.1' },
  cmake: { path: 'C:\\Program Files\\CMake\\bin\\cmake.exe', version: 'cmake version 3.27.7' },
  ninja: { path: 'C:\\Program Files\\Ninja\\ninja.exe', version: '1.11.1' }
}
