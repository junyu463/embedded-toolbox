"""avrdude 烧写：AVR 单片机的 flash / eeprom 读写与熔丝位。

Arduino IDE 自带 avrdude，也可装 WinAVR / AVRDUDE 官方包。
熔丝位读写用 lfuse / hfuse / efuse，务必先读再写，写错会把芯片锁死。
"""
import argparse
import glob
import os
import shutil
import subprocess
import sys

ARDUINO_GLOBS = [
    r"%LOCALAPPDATA%\Arduino15\packages\arduino\tools\avrdude\*\bin\avrdude.exe",
    r"%ProgramFiles%\Arduino\hardware\tools\avr\bin\avrdude.exe",
    r"%ProgramFiles(x86)%\Arduino\hardware\tools\avr\bin\avrdude.exe",
]


def find_avrdude():
    for pattern in ARDUINO_GLOBS:
        hits = sorted(glob.glob(os.path.expandvars(pattern)), reverse=True)
        if hits:
            return hits[0]
    return shutil.which("avrdude") or shutil.which("avrdude.exe")


def run(cmd):
    print("[avrdude] $ " + " ".join(cmd), flush=True)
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
        print("[avrdude] 启动失败：%s" % err, flush=True)
        return -1

    for line in proc.stdout:
        print(line.rstrip(), flush=True)
    return proc.wait()


def main():
    parser = argparse.ArgumentParser(description="avrdude 烧写")
    parser.add_argument("--port", default="COM3", help="串口")
    parser.add_argument("--programmer", default="arduino", help="编程器，如 arduino / usbasp / usbtiny")
    parser.add_argument("--part", default="m328p", help="芯片型号，如 m328p / m2560")
    parser.add_argument("--baud", default="115200", help="串口编程器波特率")
    parser.add_argument("--file", default="", help="固件文件（hex）")
    parser.add_argument("--action", default="flash", help="flash / eeprom / read-fuse / write-fuse")
    parser.add_argument("--fuse", default="lfuse=0x62,hfuse=0xD9,efuse=0xFF", help="写入的熔丝位")
    args = parser.parse_args()

    tool = find_avrdude()
    if not tool:
        print("[avrdude] 未找到 avrdude.exe：", flush=True)
        print("          装 Arduino IDE 会自带，或从 https://github.com/avrdudes/avrdude/releases 下载", flush=True)
        return 2

    common = [
        "-c", args.programmer,
        "-p", args.part,
        "-P", args.port,
        "-b", args.baud,
    ]
    action = args.action.strip().lower()

    if action in ("read-fuse", "readfuse"):
        print("\n[avrdude] ==== 读取熔丝位 ====", flush=True)
        code = run([tool, *common, "-U", "lfuse:r:-:h", "-U", "hfuse:r:-:h", "-U", "efuse:r:-:h"])
        print("[avrdude] 三个值依次为 lfuse / hfuse / efuse，改动前先记下来", flush=True)
        return code

    if action in ("write-fuse", "writefuse"):
        print("\n[avrdude] ==== 写入熔丝位 ====", flush=True)
        updates = []
        for item in args.fuse.split(","):
            if "=" not in item:
                continue
            key, value = item.split("=", 1)
            updates.extend(["-U", "%s:w:%s:m" % (key.strip(), value.strip())])
        if not updates:
            print("[avrdude] 熔丝位参数格式应为 lfuse=0x62,hfuse=0xD9", flush=True)
            return 2
        return run([tool, *common, *updates])

    if not args.file:
        print("[avrdude] 未填固件文件", flush=True)
        return 2

    memory = "eeprom" if action == "eeprom" else "flash"
    print("\n[avrdude] ==== 写入 %s ====" % memory, flush=True)
    code = run([tool, *common, "-U", "%s:w:%s:i" % (memory, args.file)])
    if code == 0:
        print("[avrdude] 写入完成", flush=True)
    return code


if __name__ == "__main__":
    sys.exit(main())
