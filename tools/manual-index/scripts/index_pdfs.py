#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""手册本地检索：批量抽取 PDF 正文建索引，按关键字检索。

用法:
  python index_pdfs.py --mode build  --dir D:\\datasheets
  python index_pdfs.py --mode search --dir D:\\datasheets --keyword "时钟树"

依赖 pdfminer.six；未安装时给出安装提示。
"""

import argparse
import json
import os
import sys
import time
from pathlib import Path

try:  # 输出统一走 UTF-8，避免宿主按 UTF-8 读取时中文被丢弃
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:  # noqa: BLE001 - 老版本 Python 没有 reconfigure
    pass

MAX_CHARS = 200_000
CONTEXT = 60


def parse_args():
    parser = argparse.ArgumentParser(add_help=True)
    parser.add_argument("--mode", default="build", help="build 或 search")
    parser.add_argument("--dir", default="", help="PDF 目录")
    parser.add_argument("--keyword", default="", help="search 模式的关键字")
    parser.add_argument("--index", default="", help="索引文件路径")
    return parser.parse_args()


def index_path(root: Path, raw: str) -> Path:
    if raw.strip():
        return Path(raw.strip()).expanduser()
    return root / "manual-index.json"


def extract_text_fn():
    try:
        from pdfminer.high_level import extract_text
        return extract_text
    except ImportError:
        print("未安装 pdfminer.six，无法抽取 PDF 正文。")
        print("安装命令: pip install pdfminer.six")
        sys.exit(1)


def build(root: Path, target: Path):
    extract = extract_text_fn()
    pdfs = sorted(p for p in root.rglob("*.pdf") if p.is_file())
    if not pdfs:
        print("目录下没有找到 PDF: {}".format(root))
        sys.exit(1)

    print("开始建索引: {} 个 PDF".format(len(pdfs)))
    files = []
    ok = 0
    for i, pdf in enumerate(pdfs, 1):
        print("  [{}/{}] {}".format(i, len(pdfs), pdf.name))
        try:
            text = extract(str(pdf)) or ""
        except Exception as exc:  # noqa: BLE001 - 单个文件失败不影响整体
            print("      提取失败: {}".format(exc))
            continue
        text = " ".join(text.split())
        truncated = len(text) > MAX_CHARS
        files.append(
            {
                "name": pdf.name,
                "path": str(pdf),
                "chars": len(text),
                "truncated": truncated,
                "text": text[:MAX_CHARS],
            }
        )
        ok += 1

    index = {
        "version": 1,
        "built_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "root": str(root),
        "count": ok,
        "files": files,
    }
    target.parent.mkdir(parents=True, exist_ok=True)
    with open(target, "w", encoding="utf-8") as fp:
        json.dump(index, fp, ensure_ascii=False)

    total = sum(f["chars"] for f in files)
    print("完成: 成功 {} / {} 个，正文共 {} 字符".format(ok, len(pdfs), total))
    print("索引文件: {}".format(target))


def search(root: Path, target: Path, keyword: str):
    if not keyword.strip():
        print("search 模式需要 --keyword")
        sys.exit(1)
    if not target.is_file():
        print("索引文件不存在: {}".format(target))
        print("先跑一次 build 模式。")
        sys.exit(1)

    with open(target, encoding="utf-8") as fp:
        index = json.load(fp)

    print("索引建于 {}".format(index.get("built_at", "?")))
    print("检索: {}".format(keyword))
    needle = keyword.lower()
    hit_files = 0
    hit_total = 0

    for item in index.get("files", []):
        text = item.get("text", "")
        low = text.lower()
        count = low.count(needle)
        if not count:
            continue
        hit_files += 1
        hit_total += count
        print("")
        print("{}  (命中 {} 次, 正文 {} 字符{})".format(
            item["name"], count, item.get("chars", 0), "，已截断" if item.get("truncated") else ""
        ))
        start = 0
        for _ in range(3):
            pos = low.find(needle, start)
            if pos < 0:
                break
            left = max(0, pos - CONTEXT)
            right = min(len(text), pos + len(needle) + CONTEXT)
            snippet = text[left:right].replace("\n", " ")
            print("  …{}…".format(snippet))
            start = pos + len(needle)

    print("")
    if hit_files:
        print("合计: {} 个文件命中，共 {} 次".format(hit_files, hit_total))
    else:
        print("没有命中。可换同义词，或确认 PDF 不是扫描件。")


def main():
    args = parse_args()
    root = Path(args.dir.strip() or ".").expanduser()
    target = index_path(root, args.index)

    if not root.is_dir():
        print("目录不存在: {}".format(root))
        sys.exit(1)

    mode = args.mode.strip().lower() or "build"
    if mode == "search":
        search(root, target, args.keyword)
    elif mode == "build":
        build(root, target)
    else:
        print("未知模式: {}（只支持 build / search）".format(mode))
        sys.exit(1)


if __name__ == "__main__":
    main()
