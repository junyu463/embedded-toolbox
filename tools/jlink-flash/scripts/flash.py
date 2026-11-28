"""J-Link 烧录：生成 Commander 脚本并调用 JLink.exe。

把 device / speed / loadfile / verify / reset 写成 .jlink 脚本，
再执行 JLink -CommanderScript，避免手工敲交互命令。
"""
import argparse
import glob
import os
import shutil
import subprocess
import sys
import tempfile

SEGGER_DIRS = [
    r"%ProgramFiles%\SEGGER",
    r"%ProgramFiles(x86)%\SEGGER",
]


def find_jlink():
    found = []
    for raw in SEGGER_DIRS:
        root = os.path.expandvars(raw)
        found.extend(glob.glob(os.path.join(root, "JLink*", "JLink.exe")))
        found.extend(glob.glob(os.path.join(root, "JLink.exe")))
    found = [p for p in found if os.path.isfile(p)]
    if found:
        # 目录名带版本号，降序取最新的一个
        return sorted(found, reverse=True)[0]
    return shutil.which("JLink") or shutil.which("JLink.exe")


def build_script(args, actions):
    lines = ["device %s" % args.chip, "si SWD", "speed %s" % args.speed, "connect"]

    if "erase" in actions:
        lines.append("erase")
    if "write" in actions:
        if args.file.lower().endswith(".bin"):
            lines.append("loadfile %s, %s" % (args.file, args.addr))
        else:
            lines.append("loadfile %s" % args.file)
    if "verify" in actions:
        if args.file.lower().endswith(".bin"):
            lines.append("verifybin %s, %s" % (args.file, args.addr))
        else:
            lines.append("verifyfile %s" % args.file)
    if "reset" in actions:
        lines.append("r")
        lines.append("g")
    lines.append("qc")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description="J-Link 烧录")
    parser.add_argument("--file", default="", help="固件文件")
    parser.add_argument("--addr", default="0x08000000", help="烧录地址（bin 必填）")
    parser.add_argument("--chip", default="STM32F407VG", help="J-Link 器件名")
    parser.add_argument("--speed", default="4000", help="SWD 时钟 kHz")
    parser.add_argument("--probe", default="", help="调试器序列号")
    parser.add_argument("--actions", default="erase,write,verify,reset", help="动作列表")
    args = parser.parse_args()

    actions = [a.strip().lower() for a in args.actions.split(",") if a.strip()]
    jlink = find_jlink()
    if not jlink:
        print("[jlink] 未找到 JLink.exe，请先安装 SEGGER J-Link 软件包：", flush=True)
        print("        https://www.segger.com/downloads/jlink/", flush=True)
        return 2

    if "write" in actions and not args.file:
        print("[jlink] 已选择写入但未填固件文件", flush=True)
        return 2

    script = build_script(args, actions)
    handle, path = tempfile.mkstemp(suffix=".jlink", prefix="etb_")
    with os.fdopen(handle, "w", encoding="utf-8") as fp:
        fp.write(script)

    print("[jlink] 可执行文件: %s" % jlink, flush=True)
    print("[jlink] 生成的脚本:", flush=True)
    for line in script.strip().splitlines():
        print("        " + line, flush=True)

    cmd = [jlink, "-CommanderScript", path, "-ExitOnError", "1"]
    if args.probe:
        cmd.extend(["-SelectEmuBySN", args.probe])

    print("[jlink] $ " + " ".join(cmd), flush=True)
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
        print("[jlink] 启动失败：%s" % err, flush=True)
        os.remove(path)
        return -1

    for line in proc.stdout:
        print(line.rstrip(), flush=True)
    code = proc.wait()
    os.remove(path)

    print("[jlink] 退出码 %s" % code, flush=True)
    return code


if __name__ == "__main__":
    sys.exit(main())
