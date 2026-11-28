/** 在线工具：交给系统浏览器，避免在应用内加载第三方页面。 */
import { bridge } from '@/core/bridge'
import { resolveTemplate } from '@/core/manifest'
import type { ToolProvider } from './types'

export const webProvider: ToolProvider = {
  type: 'web',
  async launch({ manifest, vars }) {
    const url = resolveTemplate(manifest.entry, vars)
    if (!/^https?:\/\//.test(url)) throw new Error(`在线工具 entry 必须是 http(s) 地址：${url}`)
    await bridge.openUrl(url)
    return { kind: 'none', message: '已在浏览器中打开' }
  }
}
