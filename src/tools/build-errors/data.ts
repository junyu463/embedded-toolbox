/** 常见编译 / 链接 / 烧录报错与处理办法。 */

export interface BuildError {
  id: string
  pattern: string
  title: string
  category: string
  cause: string
  fix: string
}

export const BUILD_ERRORS: BuildError[] = [
  {
    id: 'l6218e',
    pattern: 'L6218E: Undefined symbol xxx (referred from yyy.o)',
    title: 'armlink 未定义符号',
    category: 'Keil',
    cause: '调用到的函数 / 变量没有参与链接：源文件没加进工程组、库没添加，或 C++ 编译后名字被修饰而 C 侧按原名引用。',
    fix: '确认对应 .c 已加入工程并参与编译；库文件在 Target → Linker 里加上；C/C++ 混编时头文件用 extern "C" { } 包住；检查是否只是声明了却忘了实现。'
  },
  {
    id: 'l6200e',
    pattern: 'L6200E: Symbol xxx multiply defined (by a.o and b.o)',
    title: '符号重复定义',
    category: 'Keil',
    cause: '在头文件里定义了变量（不是声明），被多个 .c 包含后每个编译单元都生成一份实体。',
    fix: '头文件里只写 extern uint8_t buf[];，定义放到某一个 .c；常量放 const 并加 static 或改用 #define。'
  },
  {
    id: 'l6406e',
    pattern: 'L6406E: No space in execution regions with .ANY selector matching xxx.o(.bss)',
    title: 'RAM 不够',
    category: 'Keil',
    cause: '全局 / 静态变量总大小超过链接脚本规定的 RAM 区域。',
    fix: '减小大数组、把只读常量放 Flash（const），或调整 scatter 文件中 RW/ZI 的起始地址与大小，确认与芯片实际 SRAM 一致。'
  },
  {
    id: 'l6915e',
    pattern: 'L6915E: Library reports error: __use_no_semihosting was requested',
    title: '半主机模式冲突',
    category: 'Keil',
    cause: '代码里声明了 __use_no_semihosting 但仍在调用标准库的输入输出，链接器找不到实现。',
    fix: '重定向 fputc / _sys_exit 等桩函数，或改用 MicroLIB（Target → 勾选 Use MicroLIB）；纯裸机项目建议直接重定向 fputc 到串口。'
  },
  {
    id: 'l6002u',
    pattern: 'L6002U: Could not open file xxx.o',
    title: '找不到目标文件',
    category: 'Keil',
    cause: '路径含中文 / 空格导致编译器输出失败，或 Objects 目录被清理工具删掉、编译中途被中断。',
    fix: '把工程放到纯英文无空格路径；Rebuild All；检查杀毒软件是否拦截了 Objects 目录写入。'
  },
  {
    id: 'armclang-undef',
    pattern: 'error: use of undeclared identifier "xxx"',
    title: '标识符未声明',
    category: 'Keil',
    cause: '缺头文件、拼写错误，或宏开关没开导致声明被条件编译掉。',
    fix: '补 #include、检查大小写与工程宏定义；用 Ctrl+点击跳转确认声明确实被编译到。'
  },
  {
    id: 'c89-decl',
    pattern: 'error: #268: declaration may not appear after executable statement in block',
    title: 'C89 变量声明位置',
    category: 'Keil',
    cause: 'AC5 默认按 C90 编译，变量必须在语句块开头声明。',
    fix: '把声明挪到块首，或在 C/C++ → 勾选 C99 Mode；AC6 默认就是 C99 以上。'
  },
  {
    id: 'gcc-undef-ref',
    pattern: "undefined reference to `xxx'",
    title: 'GCC 链接缺符号',
    category: 'GCC',
    cause: '目标文件没参与链接、库顺序不对，或 C++ 符号未按 C 方式导出。',
    fix: '检查 Makefile / CMakeLists 是否包含该源文件；-l 库放到依赖它的目标之后；C++ 接口用 extern "C"。'
  },
  {
    id: 'gcc-multiple',
    pattern: "multiple definition of `xxx'; first defined here",
    title: 'GCC 重复定义',
    category: 'GCC',
    cause: 'GCC 10 起默认 -fno-common，头文件里的「暂定义」会变成重复定义。',
    fix: '头文件只留 extern 声明，定义放 .c；或给变量加 static；临时方案可加 -fcommon，但不推荐。'
  },
  {
    id: 'gcc-no-such-header',
    pattern: 'fatal error: xxx.h: No such file or directory',
    title: '找不到头文件',
    category: 'GCC',
    cause: '头文件搜索路径没加，或 CMake 的 target_include_directories 只写给了别的目标。',
    fix: '编译命令加 -I<目录>；CMake 用 target_include_directories(<target> PUBLIC <dir>)；确认路径大小写与分隔符。'
  },
  {
    id: 'gcc-no-sys',
    pattern: "undefined reference to `_sbrk' / `_write' / `_close'",
    title: 'Newlib 桩函数缺失',
    category: 'GCC',
    cause: '链接了 newlib 但没有提供系统调用桩，printf / malloc 需要它们。',
    fix: '补 syscalls.c（_write / _sbrk / _close / _fstat / _isatty / _lseek / _read），或链接 nosys.specs / 使用 --specs=nano.specs 并实现最小桩。'
  },
  {
    id: 'ld-flash-overflow',
    pattern: "region `FLASH' overflowed by N bytes",
    title: 'Flash 超出容量',
    category: 'ld',
    cause: '代码 + 常量数据超过 Flash 大小，常见于开了 -O0、带浮点 printf 或塞入了大字体数组。',
    fix: '改 -Os、去掉 printf 浮点支持、把常量表移到外部 Flash 或压缩；确认 .ld 中 FLASH 长度与芯片实际一致（型号选错也会报这个）。'
  },
  {
    id: 'ld-ram-overflow',
    pattern: "region `RAM' overflowed by N bytes",
    title: 'RAM 超出容量',
    category: 'ld',
    cause: '全局变量 + 堆 + 栈超过 SRAM；或把不该放 RAM 的段（如大缓冲）放进了 .bss。',
    fix: '减小缓冲区、用 const 放 Flash、调小 heap/stack；使用外部 SDRAM 时确认链接脚本已把 .bss 挪过去。'
  },
  {
    id: 'ld-no-lib',
    pattern: 'cannot find -lxxx',
    title: '链接库找不到',
    category: 'ld',
    cause: '-lxxx 只给了库名，没有给 -L 搜索路径，或库架构（arm vs x86）不匹配。',
    fix: '加 -L<库目录>；用 arm-none-eabi-gcc -print-file-name=libxxx.a 确认库存在且是 ARM 版本。'
  },
  {
    id: 'ld-collect2',
    pattern: 'collect2.exe: error: ld returned 1 exit status',
    title: '链接失败的汇总行',
    category: 'ld',
    cause: '这是汇总信息，真正原因在它上面的几行。',
    fix: '往上翻找第一条 error（未定义符号、区溢出、库找不到），按那条处理；只看这一行无法定位。'
  },
  {
    id: 'ld-invalid-section',
    pattern: 'section .text will not fit in region FLASH',
    title: '代码段放不下',
    category: 'ld',
    cause: '与 region overflowed 同类：代码段超出 FLASH 区域。',
    fix: '先看 map 文件里哪个 .o 占得最多（大数组、字库、浮点库），再决定优化等级或裁功能。'
  },
  {
    id: 'cmake-no-compiler',
    pattern: 'CMake Error: Could not find CMAKE_C_COMPILER',
    title: 'CMake 找不到编译器',
    category: 'CMake',
    cause: '工具链文件没指定，或交叉编译器不在 PATH。',
    fix: '用 -DCMAKE_TOOLCHAIN_FILE=arm-none-eabi.cmake，或设置 CMAKE_C_COMPILER 为绝对路径；Windows 下路径用正斜杠。'
  },
  {
    id: 'cmake-no-target',
    pattern: 'ninja: error: unknown target xxx',
    title: '构建目标不存在',
    category: 'CMake',
    cause: '目标名拼错，或当前 build 目录不是用这份 CMakeLists 配置的。',
    fix: '重新执行 cmake -S . -B build；用 cmake --build build --target help 查看可用目标。'
  },
  {
    id: 'stlink-no-target',
    pattern: 'No STM32 target found / Target not found',
    title: '调试器连不上芯片',
    category: '烧录',
    cause: 'SWD 接线错、目标未供电、芯片进入低功耗或选项字节把 SWD 关了。',
    fix: '确认 SWDIO / SWCLK / GND / 3V3 四根线；BOOT0 拉高进 bootloader 再连；Connect under reset 模式重试；查选项字节是否禁用了调试口。'
  },
  {
    id: 'flash-download-failed',
    pattern: 'Error: Flash Download failed - Target DLL has been cancelled',
    title: 'Keil 下载失败',
    category: '烧录',
    cause: 'Flash 算法与芯片型号不匹配、芯片被读保护，或复位方式选错。',
    fix: 'Options → Debug → Settings 里确认 Flash Download 算法与容量；Utilities 里勾选 Reset and Run；必要时先用 STM32CubeProgrammer 全片擦除解除读保护。'
  }
]
