/**
 * 系统探测能力：解析可执行文件位置与版本、查询端口占用进程。
 * 工具页通过 useToolHost().proc 使用，需要声明 process 权限。
 */
import type { PortOwnerInfo, ProbeRequest, ProbeResult } from '@/core/bridge'
import { bridge } from '@/core/bridge'

export interface ProcCapability {
  /** args 为空只解析路径，不执行程序 */
  probe(reqs: ProbeRequest[]): Promise<ProbeResult[]>
  portOwner(port: number): Promise<PortOwnerInfo[]>
}

export function createProcCapability(): ProcCapability {
  return {
    probe: (reqs) => bridge.probeTools(reqs),
    portOwner: (port) => bridge.portOwnerPort(port)
  }
}
