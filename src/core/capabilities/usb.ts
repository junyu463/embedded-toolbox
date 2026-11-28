/**
 * USB / 串口设备能力：枚举当前接入的设备（名称、VID/PID、序列号、COM 号）。
 * 工具页通过 useToolHost().usb 使用，需要声明 usb 权限。
 */
import type { UsbSnapshot } from '@/core/bridge'
import { bridge } from '@/core/bridge'

export interface UsbCapability {
  devices(): Promise<UsbSnapshot>
}

export function createUsbCapability(): UsbCapability {
  return {
    devices: () => bridge.listUsbDevices()
  }
}
