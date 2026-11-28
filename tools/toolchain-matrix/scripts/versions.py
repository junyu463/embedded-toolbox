#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""工具链版本矩阵：只读地探测本机嵌入式工具链版本，输出对齐表格。

PATH 里的命令行工具直接跑版本参数；GUI 工具按常见安装目录判断存在，不启动窗口。
"""

import os
import platform
import shutil
import subprocess
import sys

try:  # 输出统一走 UTF-8，避免宿主按 UTF-8 读取时中文被丢弃
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:  # noqa: BLE001 - 老版本 Python 没有 reconfigure
    pass

GROUPS = [
    (
        "编译器",
        [
            ("Arm GNU 工具链", ["arm-none-eabi-gcc"], ["--version"]),
            ("arm-none-eabi-gdb", ["arm-none-eabi-gdb"], ["--version"]),
            ("arm-none-eabi-objcopy", ["arm-none-eabi-objcopy"], ["--version"]),
        ],
    ),
    (
        "调试 / 烧录",
        [
            ("OpenOCD", ["openocd"], ["--version"]),
            ("pyOCD", ["pyocd"], ["--version"]),
            ("esptool", ["esptool.py", "esptool"], ["version"]),
            ("avrdude", ["avrdude"], ["-?"]),
        ],
    ),
    (
        "构建",
        [
            ("CMake", ["cmake"], ["--version"]),
            ("Ninja", ["ninja"], ["--version"]),
            ("make", ["make"], ["--version"]),
            ("Git", ["git"], ["--version"]),
        ],
    ),
    (
        "运行时",
        [
            ("Python", ["python", "python3"], ["--version"]),
            ("Node.js", ["node"], ["--version"]),
        ],
    ),
]

GUI_TOOLS = [
    ("SEGGER J-Link", [r"%ProgramFiles%\SEGGER\JLink\JLink.exe",
                        r"%ProgramFiles(x86)%\SEGGER\JLink\JLink.exe"]),
    ("STM32CubeProgrammer CLI",
     [r"%ProgramFiles%\STMicroelectronics\STM32Cube\STM32CubeProgrammer\bin\STM32_Programmer_CLI.exe"]),
    ("Keil µVision", [r"%ProgramFiles(x86)%\Keil_v5\UV4\UV4.exe",
                      r"%ProgramFiles%\Keil_v5\UV4\UV4.exe"]),
    ("STM32CubeMX",
     [r"%ProgramFiles%\STMicroelectronics\STM32Cube\STM32CubeMX\STM32CubeMX.exe"]),
]


def expand(path):
    for key, value in os.environ.items():
        path = path.replace("%" + key + "%", value)
    return path


def run_version(names, args):
    """返回 (路径, 版本行)；未找到返回 None。"""
    for name in names:
        path = shutil.which(name)
        if not path:
            continue
        try:
            out = subprocess.run(
                [path] + args,
                capture_output=True,
                timeout=15,
                encoding="utf-8",
                errors="replace",
            )
            text = (out.stdout or "").strip() or (out.stderr or "").strip()
            line = text.splitlines()[0].strip() if text else "(无输出)"
            return path, line[:110]
        except Exception as exc:  # noqa: BLE001 - 探测失败只需展示原因
            return path, "运行失败: {}".format(exc)
    return None


def gui_lookup(paths):
    for raw in paths:
        path = expand(raw)
        if os.path.isfile(path):
            return path
    return None


def main():
    print("=== 工具链版本矩阵 ===")
    print("系统: {} {} ({})".format(platform.system(), platform.release(), platform.machine()))
    print("Python: {}".format(platform.python_version()))
    print("")

    missing = 0
    total = 0
    for group, tools in GROUPS:
        print("[{}]".format(group))
        for label, names, args in tools:
            total += 1
            hit = run_version(names, args)
            if hit:
                path, version = hit
                print("  [OK]   {:<24} {}".format(label, version))
                print("         {}".format(path))
            else:
                missing += 1
                print("  [缺失] {:<24}".format(label))
        print("")

    print("[GUI / IDE]")
    for label, paths in GUI_TOOLS:
        total += 1
        path = gui_lookup(paths)
        if path:
            print("  [OK]   {:<24} {}".format(label, path))
        else:
            missing += 1
            print("  [缺失] {:<24}".format(label))
    print("")

    print("汇总: {}/{} 项可用，{} 项缺失".format(total - missing, total, missing))
    print("提示: 缺失项若确认已安装，多半是安装目录不在 PATH，或当前进程未继承新的环境变量。")


if __name__ == "__main__":
    main()
