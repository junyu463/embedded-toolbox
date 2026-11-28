/** HAL / CMSIS / errno / FreeRTOS 常见返回码与寄存器位。 */

export interface CodeRow {
  code: string
  value: string
  group: string
  meaning: string
  note: string
}

export const CODES: CodeRow[] = [
  // ---------- HAL 状态 ----------
  { code: 'HAL_OK', value: '0x00', group: 'HAL 状态', meaning: '操作成功', note: 'HAL 绝大多数函数返回它；判断时用 == HAL_OK 而不是非零' },
  { code: 'HAL_ERROR', value: '0x01', group: 'HAL 状态', meaning: '通用错误', note: '外设报错但没细分类，通常要再看 ErrorCode 字段' },
  { code: 'HAL_BUSY', value: '0x02', group: 'HAL 状态', meaning: '外设忙', note: '上一次传输还没结束就再次调用，常见于连续调用 Transmit' },
  { code: 'HAL_TIMEOUT', value: '0x03', group: 'HAL 状态', meaning: '超时', note: '等标志位超时：先查时钟、引脚复用与从设备是否应答' },

  // ---------- HAL 外设错误 ----------
  { code: 'HAL_UART_ERROR_PE', value: '0x01', group: 'HAL 外设错误', meaning: 'UART 校验错', note: '校验位配置不一致，或波特率偏差过大' },
  { code: 'HAL_UART_ERROR_NE', value: '0x02', group: 'HAL 外设错误', meaning: 'UART 噪声错', note: '线路干扰或地线不良，长线建议加 120 Ω 与 TVS' },
  { code: 'HAL_UART_ERROR_FE', value: '0x04', group: 'HAL 外设错误', meaning: 'UART 帧错', note: '停止位 / 数据位不一致，或对端波特率不准' },
  { code: 'HAL_UART_ERROR_ORE', value: '0x08', group: 'HAL 外设错误', meaning: 'UART 溢出', note: '数据来得比处理快：加大缓冲、用 DMA 或降速' },
  { code: 'HAL_I2C_ERROR_BERR', value: '0x01', group: 'HAL 外设错误', meaning: 'I2C 总线错误', note: '起始 / 停止位异常，常见于总线被拉死，需要手动发 9 个时钟解锁' },
  { code: 'HAL_I2C_ERROR_ARLO', value: '0x02', group: 'HAL 外设错误', meaning: 'I2C 仲裁丢失', note: '多主同时发；单主系统出现多半是从设备拉住了 SDA' },
  { code: 'HAL_I2C_ERROR_AF', value: '0x04', group: 'HAL 外设错误', meaning: 'I2C 应答失败', note: '地址错或器件不在：先扫描总线确认地址，再查上拉' },
  { code: 'HAL_I2C_ERROR_OVR', value: '0x08', group: 'HAL 外设错误', meaning: 'I2C 溢出', note: '时钟被拉低过久，检查是否有从设备忙' },
  { code: 'HAL_SPI_ERROR_MODF', value: '0x01', group: 'HAL 外设错误', meaning: 'SPI 模式错', note: 'NSS 配置或片选时序问题' },
  { code: 'HAL_SPI_ERROR_OVR', value: '0x02', group: 'HAL 外设错误', meaning: 'SPI 溢出', note: '收得比读得快，DMA 与中断要配合好' },
  { code: 'HAL_ADC_ERROR_OVR', value: '0x02', group: 'HAL 外设错误', meaning: 'ADC 溢出', note: '转换完成没及时读，DMA 模式下会持续覆盖' },

  // ---------- HardFault ----------
  { code: 'CFSR.IACCVIOL', value: '0x01', group: 'HardFault', meaning: '取指访问违例（MPU）', note: 'MPU 区域权限配错，或从不可执行区取指' },
  { code: 'CFSR.DACCVIOL', value: '0x02', group: 'HardFault', meaning: '数据访问违例（MPU）', note: '同上，检查 MPU 配置与栈区' },
  { code: 'CFSR.MSTKERR', value: '0x10', group: 'HardFault', meaning: '异常入栈失败', note: '栈指针指向非法区域，多半是栈溢出' },
  { code: 'CFSR.MMARVALID', value: '0x80', group: 'HardFault', meaning: 'MMFAR 有效', note: '配合 CFSR.MMARVALID 读 MMFAR 得到出错地址' },
  { code: 'CFSR.IBUSERR', value: '0x0100', group: 'HardFault', meaning: '取指总线错误', note: '跳转到了错误地址，常见于函数指针未初始化' },
  { code: 'CFSR.PRECISERR', value: '0x0200', group: 'HardFault', meaning: '精确数据总线错误', note: 'BFAR 给出出错地址：空指针、越界、未使能外设时钟' },
  { code: 'CFSR.IMPRECISERR', value: '0x0400', group: 'HardFault', meaning: '非精确总线错误', note: '写缓冲导致地址延后，需开 UNALIGNED / 检查 DMA 目标' },
  { code: 'CFSR.BFARVALID', value: '0x8000', group: 'HardFault', meaning: 'BFAR 有效', note: '读出 BFAR 即出错地址，配合反汇编定位' },
  { code: 'CFSR.UNDEFINSTR', value: '0x010000', group: 'HardFault', meaning: '未定义指令', note: 'PC 跑飞、Flash 内容损坏或指令集模式错（Thumb 位）' },
  { code: 'CFSR.INVSTATE', value: '0x020000', group: 'HardFault', meaning: '非法状态', note: '跳转到偶数地址导致进入 ARM 模式，函数指针最低位要置 1' },
  { code: 'CFSR.INVPC', value: '0x040000', group: 'HardFault', meaning: '非法 PC', note: '异常返回地址损坏，常见于手写汇编或栈被冲' },
  { code: 'CFSR.UNALIGNED', value: '0x01000000', group: 'HardFault', meaning: '非对齐访问', note: '对 uint32_t 指针做强转访问奇数地址' },
  { code: 'CFSR.DIVBYZERO', value: '0x02000000', group: 'HardFault', meaning: '除零', note: 'SCB->CCR 的 DIV_0_TRP 置位后才会触发' },

  // ---------- errno ----------
  { code: 'EPERM', value: '1', group: 'errno', meaning: '操作不允许', note: 'Newlib 常见于文件只读或权限不足' },
  { code: 'ENOENT', value: '2', group: 'errno', meaning: '文件或目录不存在', note: '挂载点没挂上、路径拼错，或 FatFs 未初始化' },
  { code: 'EIO', value: '5', group: 'errno', meaning: 'I/O 错误', note: '底层驱动返回失败，查 SPI Flash / SD 卡状态' },
  { code: 'EBADF', value: '9', group: 'errno', meaning: '文件描述符无效', note: '没 open 就 read，或已被 close' },
  { code: 'EAGAIN', value: '11', group: 'errno', meaning: '资源暂时不可用', note: '非阻塞 socket 无数据，稍后重试' },
  { code: 'ENOMEM', value: '12', group: 'errno', meaning: '内存不足', note: 'malloc 失败：查堆大小与内存泄漏' },
  { code: 'EACCES', value: '13', group: 'errno', meaning: '访问被拒绝', note: '权限位或写保护' },
  { code: 'EBUSY', value: '16', group: 'errno', meaning: '设备忙', note: '同一外设被重复打开，如串口被占用' },
  { code: 'EEXIST', value: '17', group: 'errno', meaning: '已存在', note: '创建目录或文件时重名' },
  { code: 'EINVAL', value: '22', group: 'errno', meaning: '参数无效', note: '长度、地址或句柄参数不合法' },
  { code: 'ENOSPC', value: '28', group: 'errno', meaning: '空间不足', note: 'Flash 或 SD 卡写满，或扇区超出范围' },
  { code: 'EROFS', value: '30', group: 'errno', meaning: '只读文件系统', note: 'FatFs 以只读方式挂载' },
  { code: 'EPIPE', value: '32', group: 'errno', meaning: '管道断开', note: '对端已关闭连接' },
  { code: 'ENOSYS', value: '38', group: 'errno', meaning: '功能未实现', note: 'Newlib 桩函数没写，如 _sbrk / _write' },

  // ---------- FreeRTOS ----------
  { code: 'pdPASS', value: '1', group: 'FreeRTOS', meaning: '成功', note: '队列 / 信号量操作成功' },
  { code: 'pdFAIL', value: '0', group: 'FreeRTOS', meaning: '失败', note: '超时未拿到资源，检查等待时间与优先级' },
  { code: 'errCOULD_NOT_ALLOCATE_REQUIRED_MEMORY', value: '-1', group: 'FreeRTOS', meaning: '堆内存不足', note: '调大 configTOTAL_HEAP_SIZE 或用静态分配' }
]
