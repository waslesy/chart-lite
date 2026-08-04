"""Measure saved tools/list JSON with the official DeepSeek V3 tokenizer.

Requires the optional Python packages `transformers` and `sentencepiece`; these
are development-only and are not Node runtime dependencies.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from transformers import AutoTokenizer


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("files", nargs="+", type=Path)
    parser.add_argument("--tokenizer", default="deepseek-ai/DeepSeek-V3")
    args = parser.parse_args()
    tokenizer = AutoTokenizer.from_pretrained(args.tokenizer, trust_remote_code=True)

    for path in args.files:
        serialized = path.read_text(encoding="utf-8").strip()
        tools = json.loads(serialized)
        tokens = tokenizer.encode(serialized, add_special_tokens=False)
        print(
            f"{path}: tools={len(tools)} bytes={len(serialized.encode('utf-8'))} "
            f"chars={len(serialized)} tokens={len(tokens)}"
        )


if __name__ == "__main__":
    main()
