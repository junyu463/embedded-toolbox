"""CAN 报文收发：连接适配器，发送一帧并打印收到的报文。

依赖 python-can（未安装时只提示，不抛异常）。
"""
import argparse
import sys
import time


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", default="COM5")
    parser.add_argument("--bitrate", default="500000")
    parser.add_argument("--id", dest="frame_id", default="0x123")
    parser.add_argument("--data", default="11 22 33 44 55 66 77 88")
    parser.add_argument("--listen", type=float, default=2.0, help="发送后监听秒数")
    args = parser.parse_args()

    try:
        import can
    except ImportError:
        print("缺少 python-can，请先执行：pip install python-can")
        return 2

    payload = bytes(int(x, 16) for x in args.data.replace(",", " ").split())
    frame_id = int(args.frame_id, 16) if args.frame_id.lower().startswith("0x") else int(args.frame_id)

    try:
        bus = can.Bus(interface="slcan", channel=args.channel, bitrate=int(args.bitrate))
    except Exception as exc:  # 适配器不在线、驱动缺失都会走到这里
        print(f"打开 CAN 通道 {args.channel} 失败：{exc}")
        print("windows 下 CANable 请确认已安装 slcan 驱动，通道名形如 COM5")
        return 3

    msg = can.Message(arbitration_id=frame_id, data=payload, is_extended_id=False)
    try:
        bus.send(msg)
        print(f"已发送 ID=0x{frame_id:03X} DLC={len(payload)} 数据={payload.hex(' ').upper()}")
    except Exception as exc:
        print(f"发送失败：{exc}")
        bus.shutdown()
        return 4

    deadline = time.time() + args.listen
    print(f"监听 {args.listen:.1f}s …")
    while time.time() < deadline:
        received = bus.recv(timeout=0.3)
        if received is not None:
            print(f"RX 0x{received.arbitration_id:03X} {received.data.hex(' ').upper()}")

    bus.shutdown()
    return 0


if __name__ == "__main__":
    sys.exit(main())
