"""ST-Link 烧录：封装 STM32CubeProgrammer 命令行。

按 --actions 依次执行 erase / write / verify / reset，逐步打印 CLI 原始输出。
未安装 STM32CubeProgrammer 时只提示下载地址，不伪造成功。
"""
import argparse
import os
import shutil
import subprocess
import sys

CANDIDATES = [
    r"%ProgramFiles%\STMicroelectronics\STM32Cube\STM32CubeProgrammer\bin\STM32_Programmer_CLI.exe",
    r"%ProgramFiles(x86)%\STMicroelectronics\STM32Cube\STM32CubeProgrammer\bin\STM32_Programmer_CLI.exe",
    r"%ProgramFiles%\STMicroelectronics\STM32CubeProgrammer\bin\STM32_Programmer_CLI.exe",
]


def find_cli():
    for raw in CANDIDATES:
        path = os.path.expandvars(raw)
        if os.path.isfile(path):
            return path
    return shutil.which("STM32_Programmer_CLI") or shutil.which("STM32_Programmer_CLI.exe")


def run(cmd):
    print("[stlink] $ " + " ".join(cmd), flush=True)
    try:
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
        )
    except OSError as err:
        print("[stlink] 启动失败：%s" % err, flush=True)
        return -1

    for line in proc.stdout:
        print(line.rstrip(), flush=True)
    return proc.wait()


def main():
    parser = argparse.ArgumentParser(description="ST-Link 烧录")
    parser.add_argument("--file", default="", help="固件文件（bin / hex / elf）")
    parser.add_argument("--addr", default="0x08000000", help="烧录地址，HEX / ELF 可留空")
    parser.add_argument("--probe", default="ST-LINK", help="ST-LINK 序列号，多调试器时指定")
    parser.add_argument("--actions", default="erase,write,verify,reset", help="动作列表")
    args = parser.parse_args()

    actions = [a.strip().lower() for a in args.actions.split(",") if a.strip()]
    cli = find_cli()
    if not cli:
        print("[stlink] 未找到 STM32_Programmer_CLI.exe，请先安装 STM32CubeProgrammer：", flush=True)
        print("         https://www.st.com/en/development-tools/stm32cubeprog.html", flush=True)
        print("[stlink] 安装后无需配置，脚本会在默认目录自动查找。", flush=True)
        return 2

    print("[stlink] CLI: %s" % cli, flush=True)
    print("[stlink] 动作: %s" % ", ".join(actions), flush=True)

    connect = ["--connect", "port=SWD"]
    if args.probe and args.probe.upper() != "ST-LINK":
        connect.append("sn=%s" % args.probe)

    steps = []
    if "erase" in actions:
        steps.append(("擦除", ["-e", "all"]))
    if "write" in actions:
        if not args.file:
            print("[stlink] 已选择写入但未填固件文件", flush=True)
            return 2
        write = ["-w", args.file]
        if args.addr and args.file.lower().endswith(".bin"):
            write.append(args.addr)
        steps.append(("写入", write))
    if "verify" in actions:
        steps.append(("校验", ["-v"]))
    if "reset" in actions:
        steps.append(("复位", ["--hardRst"]))

    for name, extra in steps:
        print("\n[stlink] ==== %s ====" % name, flush=True)
        code = run([cli, *connect, *extra])
        if code != 0:
            print("[stlink] %s 失败，退出码 %s" % (name, code), flush=True)
            return code or 1

    print("\n[stlink] 全部动作完成", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
