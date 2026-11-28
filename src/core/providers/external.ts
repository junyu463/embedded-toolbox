/** 外部工具：解析路径与参数后拉起本机 exe。 */
import { bridge } from '@/core/bridge'
import { expandPath, resolveTemplate } from '@/core/manifest'
import type { ToolProvider } from './types'

function joinPath(dir: string, entry: string): string {
  if (/^[a-zA-Z]:[\\/]/.test(entry) || entry.startsWith('/') || entry.includes('%')) return entry
  return `${dir.replace(/[\\/]+$/, '')}/${entry}`
}

export const externalProvider: ToolProvider = {
  type: 'external',

  async launch({ manifest, vars }) {
    const raw = manifest.dir ? joinPath(manifest.dir, manifest.entry) : manifest.entry
    const program = expandPath(resolveTemplate(raw, vars))
    const args = (manifest.args ?? []).map((a) => resolveTemplate(a, vars))

    const handle = await bridge.spawnProcess({
      program,
      args,
      cwd: vars.workspace || null,
      showWindow: true
    })
    return { kind: 'process', handle, message: `已启动 ${manifest.name}` }
  },

  async stop(handle) {
    await bridge.killProcess(handle)
  }
}
