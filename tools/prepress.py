"""Compatibility entry point for the bundled 墨韵 atlas."""
import runpy
import sys
from pathlib import Path

if __name__ == "__main__":
    if len(sys.argv) > 1:
        print("使用内置墨韵字体，忽略旧版外部宋体路径。", file=sys.stderr)
    runpy.run_path(str(Path(__file__).with_name("bake-atlas.py")), run_name="__main__")
