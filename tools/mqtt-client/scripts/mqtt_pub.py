"""MQTT 发布 + 回显：连接 Broker，发布一条消息并订阅同一主题。

依赖 paho-mqtt（未安装时只提示，不抛异常）。
"""
import argparse
import sys
import time


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="broker.emqx.io")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--topic", default="etb/test")
    parser.add_argument("--message", default="hello from etb")
    parser.add_argument("--username", default="")
    parser.add_argument("--password", default="")
    parser.add_argument("--wait", type=float, default=5.0, help="等待回显秒数")
    args = parser.parse_args()

    try:
        import paho.mqtt.client as mqtt
    except ImportError:
        print("缺少 paho-mqtt，请先执行：pip install paho-mqtt")
        return 2

    received: list[str] = []

    def on_connect(client, userdata, flags, rc):
        print(f"已连接 {args.host}:{args.port}（返回码 {rc}）")
        client.subscribe(args.topic)
        client.publish(args.topic, args.message)
        print(f"TX {args.topic} -> {args.message}")

    def on_message(client, userdata, msg):
        text = msg.payload.decode("utf-8", "replace")
        received.append(text)
        print(f"RX {msg.topic} <- {text}")

    client = mqtt.Client(client_id=f"etb-{int(time.time())}")
    if args.username:
        client.username_pw_set(args.username, args.password)
    client.on_connect = on_connect
    client.on_message = on_message

    try:
        client.connect(args.host, args.port, keepalive=30)
    except Exception as exc:
        print(f"连接 Broker 失败：{exc}")
        return 3

    client.loop_start()
    time.sleep(args.wait)
    client.loop_stop()
    client.disconnect()

    print(f"结束：收到 {len(received)} 条消息")
    return 0


if __name__ == "__main__":
    sys.exit(main())
