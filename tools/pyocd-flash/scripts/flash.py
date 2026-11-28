"""pyOCD 烧录：调用 pyocd 完成擦除、写入与复位。

适配 DAP-Link / CMSIS-DAP / ST-Link 等多种 CMSIS-DAP 探针，
目标芯片名用 pyocd 的 target 名（pyocd list --targets 可查）。
"""
import argparse
import shutil
import subprocess
import sys


def pyocd_cmd():
    exe = shutil.which("pyocd") or shutil.which("pyocd.exe")
    if exe:
        return [exe]
    if shutil.which("python"):
        return ["python", "-m", "pyocd"]
    return None


def run(cmd):
    print("[pyocd] $ " + " ".join(cmd), flush=True)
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
        print("[pyocd] 启动失败：%s" % err, flush=True)
        print("[pyocd] 先安装依赖：pip install pyocd", flush=True)
        return -1

    for line in proc.stdout:
        print(line.rstrip(), flush=True)
    return proc.wait()


def main():
    parser = argparse.ArgumentParser(description="pyOCD 烧录")
    parser.add_argument("--file", default="", help="固件文件")
    parser.add_argument("--target", default="stm32f407vg", help="pyocd target 名")
    parser.add_argument("--addr", default="", help="bin 起始地址，可留空")
    parser.add_argument("--probe", default="", help="探针 UID，可留空")
    parser.add_argument("--actions", default="erase,write,reset", help="动作列表")
    args = parser.parse_args()

    actions = [a.strip().lower() for a in args.actions.split(",") if a.strip()]
    base = pyocd_cmd()
    if not base:
        print("[pyocd] 未找到 pyocd，请先安装：pip install pyocd", flush=True)
        print("        安装后 `pyocd list` 可确认探针是否被识别。", flush=True)
        return 2

    version = run([*base, "--version"])
    if version != 0:
        print("[pyocd] pyocd 不可用，检查 pip 安装是否完整", flush=True)
        return version

    common = ["-t", args.target]
    if args.probe:
        common.extend(["--probe", args.probe])

    if "erase" in actions:
        print("\n[pyocd] ==== 擦除 ====", flush=True)
        code = run([*base, "erase", "--chip", *common])
        if code != 0:
            return code

    if "write" in actions:
        if not args.file:
            print("[pyocd] 已选择写入但未填固件文件", flush=True)
            return 2
        print("\n[pyocd] ==== 写入 ====", flush=True)
        cmd = [*base, "flash", *common, args.file]
        if args.addr:
            cmd.extend(["--base-address", args.addr])
        code = run(cmd)
        if code != 0:
            return code

    if "reset" in actions:
        print("\n[pyocd] ==== 复位 ====", flush=True)
        code = run([*base, "reset", *common])
        if code != 0:
            return code

    print("\n[pyocd] 全部动作完成", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
