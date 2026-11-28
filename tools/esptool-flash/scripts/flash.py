"""esptool 烧写：ESP32 / ESP8266 擦除、写 flash、读 MAC。

esptool 随 ESP-IDF / Arduino 自带，也可 pip install esptool。
写 flash 用 offset:file 形式，多个固件可写成 "0x1000:boot.bin 0x8000:part.bin"。
"""
import argparse
import shutil
import subprocess
import sys


def esptool_cmd():
    exe = shutil.which("esptool.py") or shutil.which("esptool")
    if exe:
        return [exe]
    if shutil.which("python"):
        return ["python", "-m", "esptool"]
    return None


def run(cmd):
    print("[esptool] $ " + " ".join(cmd), flush=True)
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
        print("[esptool] 启动失败：%s" % err, flush=True)
        print("[esptool] 先安装依赖：pip install esptool", flush=True)
        return -1

    for line in proc.stdout:
        print(line.rstrip(), flush=True)
    return proc.wait()


def main():
    parser = argparse.ArgumentParser(description="esptool 烧写")
    parser.add_argument("--port", default="COM3", help="串口")
    parser.add_argument("--chip", default="esp32", help="esp32 / esp8266 / esp32s3 …")
    parser.add_argument("--baud", default="460800", help="烧写波特率")
    parser.add_argument("--file", default="", help="固件文件")
    parser.add_argument("--addr", default="0x10000", help="固件写入偏移")
    parser.add_argument("--action", default="write", help="write / erase / mac / id")
    args = parser.parse_args()

    base = esptool_cmd()
    if not base:
        print("[esptool] 未找到 esptool，请先安装：pip install esptool", flush=True)
        return 2

    common = ["--chip", args.chip, "--port", args.port, "--baud", args.baud]
    action = args.action.strip().lower()

    if action in ("mac", "id"):
        print("\n[esptool] ==== 读取芯片信息 ====", flush=True)
        target = "read_mac" if action == "mac" else "flash_id"
        return run([*base, *common, target])

    if action == "erase":
        print("\n[esptool] ==== 擦除 flash ====", flush=True)
        return run([*base, *common, "erase_flash"])

    if action != "write":
        print("[esptool] 未知动作：%s（可选 write / erase / mac / id）" % action, flush=True)
        return 2

    if not args.file:
        print("[esptool] 未填固件文件", flush=True)
        return 2

    print("\n[esptool] ==== 写入 flash ====", flush=True)
    return run([*base, *common, "write_flash", args.addr, args.file])


if __name__ == "__main__":
    sys.exit(main())
