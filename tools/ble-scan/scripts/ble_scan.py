"""BLE 扫描：列出周边蓝牙低功耗设备的名称、地址与 RSSI。

依赖 bleak（未安装时只提示，不抛异常）。
"""
import argparse
import asyncio
import sys


async def scan(timeout: float) -> int:
    try:
        from bleak import BleakScanner
    except ImportError:
        print("缺少 bleak，请先执行：pip install bleak")
        return 2

    try:
        devices = await BleakScanner.discover(timeout=timeout, return_adv=True)
    except Exception as exc:
        print(f"扫描失败：{exc}")
        print("请确认蓝牙已开启，且系统允许本程序访问蓝牙。")
        return 3

    if not devices:
        print(f"{timeout:.0f}s 内没有发现设备")
        return 0

    print(f"发现 {len(devices)} 个设备：")
    for address, (device, adv) in devices.items():
        name = device.name or adv.local_name or "(未广播名称)"
        print(f"{address}  RSSI {adv.rssi:>4} dBm  {name}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--timeout", type=float, default=5.0)
    args = parser.parse_args()
    return asyncio.run(scan(args.timeout))


if __name__ == "__main__":
    sys.exit(main())
