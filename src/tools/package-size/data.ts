/** 常用封装尺寸与手焊焊盘建议，单位 mm。数据取自常见厂商 datasheet 的典型值。 */

export interface PkgRow {
  name: string
  group: 'passive' | 'ic' | 'power'
  size: string
  pitch: string
  pad: string
  note: string
}

export const PACKAGES: PkgRow[] = [
  // ---------- 贴片无源 ----------
  { name: '0201', group: 'passive', size: '0.6 × 0.3', pitch: '—', pad: '焊盘 0.3 × 0.3，间距 0.3', note: '1/20 W，需钢网与回流，手焊基本不可行' },
  { name: '0402', group: 'passive', size: '1.0 × 0.5', pitch: '—', pad: '焊盘 0.6 × 0.6，间距 0.5', note: '1/16 W，手焊需镊子 + 尖头，容易立碑' },
  { name: '0603', group: 'passive', size: '1.6 × 0.8', pitch: '—', pad: '焊盘 0.8 × 0.9，间距 0.7', note: '1/10 W，手焊最常用的下限尺寸' },
  { name: '0805', group: 'passive', size: '2.0 × 1.25', pitch: '—', pad: '焊盘 1.0 × 1.3，间距 0.9', note: '1/8 W，手焊舒适，样板首选' },
  { name: '1206', group: 'passive', size: '3.2 × 1.6', pitch: '—', pad: '焊盘 1.2 × 1.6，间距 1.6', note: '1/4 W，可过大电流' },
  { name: '1210', group: 'passive', size: '3.2 × 2.5', pitch: '—', pad: '焊盘 1.2 × 2.5，间距 1.6', note: '1/2 W，与 1206 同长、更宽' },
  { name: '1812', group: 'passive', size: '4.5 × 3.2', pitch: '—', pad: '焊盘 1.4 × 3.2，间距 1.8', note: '1 W，常用于限流 / 采样' },
  { name: '2010', group: 'passive', size: '5.0 × 2.5', pitch: '—', pad: '焊盘 1.4 × 2.5，间距 2.2', note: '3/4 W' },
  { name: '2512', group: 'passive', size: '6.3 × 3.2', pitch: '—', pad: '焊盘 1.6 × 3.2，间距 3.1', note: '1 W，大电流采样常用' },
  { name: '3225 晶振', group: 'passive', size: '3.2 × 2.5', pitch: '—', pad: '4 焊盘 1.4 × 1.0，中心距 2.2', note: '无源晶振，负载电容按 datasheet 配' },
  { name: '2016 晶振', group: 'passive', size: '2.0 × 1.6', pitch: '—', pad: '4 焊盘 0.9 × 0.8，中心距 1.4', note: '32.768 kHz / 24 MHz 小型晶振' },

  // ---------- IC 封装 ----------
  { name: 'SOT-23', group: 'ic', size: '2.9 × 1.3', pitch: '0.95', pad: '焊盘 0.6 × 1.0，间距 0.95', note: '3 脚（另有一种 5/6 脚 SOT-23-5/6，体尺寸相同）' },
  { name: 'SOT-23-5 / 6', group: 'ic', size: '2.9 × 1.6', pitch: '0.95', pad: '焊盘 0.6 × 1.0，间距 0.95', note: 'LDO、运放、小 MOS，手焊可行' },
  { name: 'SOT-89', group: 'ic', size: '4.5 × 2.5', pitch: '1.5', pad: '中间脚焊盘加大到 1.5 × 2.0 散热', note: '功率三极管 / LDO，中间脚接铜箔散热' },
  { name: 'SOT-223', group: 'ic', size: '6.5 × 3.5', pitch: '2.3', pad: '大脚焊盘 2.0 × 3.6 并铺铜', note: 'AMS1117 等，散热靠大焊盘 + 铜箔' },
  { name: 'SOP-8 / SOIC-8', group: 'ic', size: '4.9 × 3.9', pitch: '1.27', pad: '焊盘 0.6 × 1.5，间距 1.27', note: '手焊友好，0.5 mm 间距以上都算好焊' },
  { name: 'SOIC-14', group: 'ic', size: '8.65 × 3.9', pitch: '1.27', pad: '焊盘 0.6 × 1.5', note: '逻辑器件常用' },
  { name: 'SOIC-16', group: 'ic', size: '9.9 × 3.9', pitch: '1.27', pad: '焊盘 0.6 × 1.5', note: '逻辑 / 驱动常用' },
  { name: 'MSOP-8', group: 'ic', size: '3.0 × 3.0', pitch: '0.65', pad: '焊盘 0.4 × 1.0', note: '0.65 间距，手焊需助焊剂 + 拖焊' },
  { name: 'TSSOP-20', group: 'ic', size: '6.5 × 4.4', pitch: '0.65', pad: '焊盘 0.4 × 1.2', note: '0.65 间距，拖焊可行' },
  { name: 'SSOP-20', group: 'ic', size: '7.2 × 5.3', pitch: '0.65', pad: '焊盘 0.4 × 1.4', note: '比 TSSOP 更宽，注意区分' },
  { name: 'DFN-8 2×2', group: 'ic', size: '2.0 × 2.0', pitch: '0.5', pad: '焊盘 0.25 × 0.6，底部散热焊盘 1.0 × 1.6', note: '无引脚，必须回流或热风，底部焊盘要开散热孔' },
  { name: 'QFN-32 5×5', group: 'ic', size: '5.0 × 5.0', pitch: '0.5', pad: '焊盘 0.25 × 0.8，中心焊盘 3.4 × 3.4', note: '中心焊盘接 GND，用热风 + 锡膏' },
  { name: 'LQFP-48', group: 'ic', size: '7.0 × 7.0', pitch: '0.5', pad: '焊盘 0.3 × 1.5', note: 'STM32F103C8T6 常用，拖焊可完成' },
  { name: 'LQFP-64', group: 'ic', size: '10 × 10', pitch: '0.5', pad: '焊盘 0.3 × 1.5', note: '0.5 间距，拖焊 + 吸锡带' },
  { name: 'LQFP-100', group: 'ic', size: '14 × 14', pitch: '0.5', pad: '焊盘 0.3 × 1.5', note: '四边引脚，需检查连锡' },
  { name: 'BGA-64 8×8', group: 'ic', size: '8.0 × 8.0', pitch: '0.8', pad: '焊盘 φ0.4（NSMD），需回流', note: '球栅阵列，手焊不可行' },

  // ---------- 功率 / 直插 ----------
  { name: 'TO-252 / DPAK', group: 'power', size: '6.6 × 6.1', pitch: '2.3', pad: '大焊盘 5.0 × 6.0 + 散热铜箔', note: 'MOS / 稳压，可 1–2 W 耗散' },
  { name: 'TO-263 / D2PAK', group: 'power', size: '10.2 × 9.9', pitch: '2.54', pad: '大焊盘 9.0 × 10.0', note: '更大功率，回流焊固定' },
  { name: 'TO-220', group: 'power', size: '10.2 × 4.6', pitch: '2.54', pad: '通孔 φ1.0，三孔', note: '可加散热片，注意背部金属与中间脚同电位' },
  { name: 'TO-92', group: 'power', size: '4.6 × 3.9', pitch: '1.27（排距 2.54）', pad: '通孔 φ0.8', note: '小功率三极管，注意平面对自己时引脚顺序' },
  { name: 'SMA / DO-214AC', group: 'power', size: '4.3 × 2.6', pitch: '—', pad: '焊盘 1.6 × 1.8，间距 1.8', note: '1 A 整流 / TVS，SS14 常用' },
  { name: 'SMB / DO-214AA', group: 'power', size: '5.3 × 3.6', pitch: '—', pad: '焊盘 2.0 × 2.2，间距 2.0', note: '2–3 A' },
  { name: 'SMC / DO-214AB', group: 'power', size: '7.9 × 5.9', pitch: '—', pad: '焊盘 2.5 × 3.0，间距 3.0', note: '5 A 以上' },
  { name: 'SOD-123', group: 'power', size: '2.7 × 1.6', pitch: '—', pad: '焊盘 0.9 × 1.2，间距 1.4', note: '小信号二极管 1N4148W' },
  { name: 'SOD-323', group: 'power', size: '1.7 × 1.25', pitch: '—', pad: '焊盘 0.6 × 0.9，间距 0.9', note: '更小的二极管 / TVS' },
  { name: 'DO-41 直插', group: 'power', size: 'φ2.6 × 5.2', pitch: '10.16（成型后）', pad: '通孔 φ0.9，孔距 10.16', note: '1N4007 等，注意引脚成型尺寸' }
]

export const GROUP_LABEL: Record<PkgRow['group'], string> = {
  passive: '贴片无源',
  ic: 'IC 封装',
  power: '功率 / 二极管'
}
