/** 脚本工具：用指定解释器执行脚本，输出由宿主层捕获。 */
import { bridge } from '@/core/bridge'
import { expandPath, resolveTemplate } from '@/core/manifest'
import type { ScriptRuntime } from '@/types/tool'
import type { ToolProvider } from './types'

const INTERPRETERS: Record<ScriptRuntime, (script: string, args: string[]) => { program: string; args: string[] }> = {
  python: (script, args) => ({ program: 'python', args: [script, ...args] }),
  node: (script, args) => ({ program: 'node', args: [script, ...args] }),
  powershell: (script, args) => ({
    program: 'powershell',
    args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args]
  }),
  cmd: (script, args) => ({ program: 'cmd', args: ['/c', script, ...args] })
}

export const scriptProvider: ToolProvider = {
  type: 'script',

  async launch({ manifest, vars }) {
    const runtime = manifest.runtime ?? 'python'
    const path = manifest.dir
      ? `${manifest.dir.replace(/[\\/]+$/, '')}/${manifest.entry}`
      : manifest.entry
    const script = expandPath(resolveTemplate(path, vars))
    const args = (manifest.args ?? []).map((a) => resolveTemplate(a, vars))

    const build = INTERPRETERS[runtime] ?? INTERPRETERS.python
    const cmd = build(script, args)

    const handle = await bridge.spawnProcess({
      program: cmd.program,
      args: cmd.args,
      cwd: vars.workspace || null,
      showWindow: false
    })
    return { kind: 'process', handle, message: `已运行 ${manifest.name}` }
  },

  async stop(handle) {
    await bridge.killProcess(handle)
  }
}
