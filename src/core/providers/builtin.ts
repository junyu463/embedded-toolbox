/** 内置工具：由前端路由承载，不产生子进程。 */
import type { ToolProvider } from './types'

export const builtinProvider: ToolProvider = {
  type: 'builtin',
  async launch({ manifest }) {
    return { kind: 'inline', message: `打开内置工具 ${manifest.id}` }
  }
}
