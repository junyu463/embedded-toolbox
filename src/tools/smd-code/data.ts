/**
 * SMD 丝印（marking code）本地库。
 * 丝印由各厂商自定义，同一串字符可能对应多个器件；这里只收常见批次，用于缩小排查范围。
 */

export interface SmdCode {
  code: string
  pkg: string
  part: string
  kind: string
  note: string
}

export const SMD_CODES: SmdCode[] = [
  // ---------- SOT-23 三极管：Fairchild / ON 标准印字 ----------
  { code: '1A', pkg: 'SOT-23', part: 'MMBT3904 / 2N3904', kind: 'NPN', note: '通用小信号 NPN，40 V / 200 mA' },
  { code: '2A', pkg: 'SOT-23', part: 'MMBT3906 / 2N3906', kind: 'PNP', note: 'MMBT3904 的互补管' },
  { code: '1P', pkg: 'SOT-23', part: 'MMBT2222A', kind: 'NPN', note: '40 V / 600 mA 开关管' },
  { code: '2F', pkg: 'SOT-23', part: 'MMBT2907A', kind: 'PNP', note: '60 V / 600 mA' },
  { code: '2X', pkg: 'SOT-23', part: 'MMBT4401', kind: 'NPN', note: '40 V / 600 mA，hFE 分档' },
  { code: '2T', pkg: 'SOT-23', part: 'MMBT4403', kind: 'PNP', note: 'MMBT4401 的互补管' },
  { code: 'G1', pkg: 'SOT-23', part: 'MMBT5551', kind: 'NPN', note: '160 V 高压小信号' },
  { code: 'G2', pkg: 'SOT-23', part: 'MMBT5401', kind: 'PNP', note: '150 V 高压小信号' },
  { code: '1AM', pkg: 'SOT-23', part: 'MMBTA42', kind: 'NPN', note: '300 V 高压，常见于辉光 / 高压驱动' },

  // ---------- SOT-23 三极管：国产常见印字 ----------
  { code: 'J3Y', pkg: 'SOT-23', part: 'S8050', kind: 'NPN', note: '0.5 A 通用 NPN，模块板上最常见' },
  { code: '2TY', pkg: 'SOT-23', part: 'S8550', kind: 'PNP', note: 'S8050 的互补管' },
  { code: 'J3', pkg: 'SOT-23', part: 'S9013', kind: 'NPN', note: '0.5 A，老式小信号' },
  { code: 'J6', pkg: 'SOT-23', part: 'S9014', kind: 'NPN', note: '低噪放大小信号' },
  { code: 'M6', pkg: 'SOT-23', part: 'S9015', kind: 'PNP', note: 'S9014 的互补管' },
  { code: '2T1', pkg: 'SOT-23', part: 'S9012', kind: 'PNP', note: '0.5 A' },
  { code: 'J8', pkg: 'SOT-23', part: 'S9018', kind: 'NPN', note: '高频小信号，fT 约 1 GHz' },

  // ---------- 带 "1A" 的另一解：NXP / Nexperia BC846 系列 ----------
  { code: '1A', pkg: 'SOT-23', part: 'BC846A', kind: 'NPN', note: 'NXP 印字，65 V / 100 mA（与 MMBT3904 同码，需按封装与电路判断）' },
  { code: '1B', pkg: 'SOT-23', part: 'BC846B', kind: 'NPN', note: 'hFE 分组更高' },
  { code: '1E', pkg: 'SOT-23', part: 'BC847A', kind: 'NPN', note: '45 V / 100 mA' },
  { code: '1F', pkg: 'SOT-23', part: 'BC847B', kind: 'NPN', note: 'BC847 系列最常用档' },
  { code: '1G', pkg: 'SOT-23', part: 'BC847C', kind: 'NPN', note: 'hFE 最高档' },
  { code: '3E', pkg: 'SOT-23', part: 'BC857A', kind: 'PNP', note: 'BC847 的互补管' },
  { code: '3F', pkg: 'SOT-23', part: 'BC857B', kind: 'PNP', note: '最常用 PNP 小信号之一' },

  // ---------- SOT-23 MOS ----------
  { code: '702', pkg: 'SOT-23', part: '2N7002', kind: 'NMOS', note: '60 V / 115 mA 小信号 MOS，电平转换常用' },
  { code: '7002', pkg: 'SOT-23', part: '2N7002', kind: 'NMOS', note: '同上，部分厂商印全四位' },
  { code: 'K72', pkg: 'SOT-23', part: '2N7002', kind: 'NMOS', note: '国产批次印字，参数接近' },
  { code: 'A09T', pkg: 'SOT-23', part: 'AO3400A', kind: 'NMOS', note: '30 V / 5.7 A 低内阻，电源开关常用' },
  { code: 'A19T', pkg: 'SOT-23', part: 'AO3401A', kind: 'PMOS', note: '30 V / 4 A，高边开关常用' },
  { code: '2302', pkg: 'SOT-23', part: 'Si2302 / AO2302', kind: 'NMOS', note: '20 V 小功率，丝印随厂不同（也有 A2SHB）' },

  // ---------- SOT-23 二极管 / 基准 / LDO ----------
  { code: 'A7', pkg: 'SOT-23', part: 'BAV99', kind: '双二极管', note: '70 V 双串开关二极管，钳位常用' },
  { code: 'KL1', pkg: 'SOT-23', part: 'BAT54', kind: '肖特基', note: '30 V / 200 mA 单管' },
  { code: '431', pkg: 'SOT-23', part: 'TL431', kind: '基准', note: '2.5 V 可调并联基准，部分厂商印 431' },
  { code: '662K', pkg: 'SOT-23', part: 'XC6206P332MR', kind: 'LDO', note: '3.3 V / 200 mA，压差约 250 mV' },
  { code: '65xx', pkg: 'SOT-23', part: 'XC6206 系列', kind: 'LDO', note: '后两位为电压代码，需查表对应输出电压' },

  // ---------- SOD-123 / SMA ----------
  { code: 'T4', pkg: 'SOD-123', part: '1N4148W', kind: '开关二极管', note: '100 V / 150 mA 高速开关，最常见丝印' },
  { code: 'W1', pkg: 'SOD-123', part: '1N4148W', kind: '开关二极管', note: '部分厂商印 W1，与 T4 同用途' },
  { code: 'SS14', pkg: 'SMA', part: 'SS14', kind: '肖特基', note: '40 V / 1 A，多数直接印全称' },
  { code: 'SMAJ5.0A', pkg: 'SMA', part: 'SMAJ5.0A', kind: 'TVS', note: '单向 5 V TVS，印全称' }
]
