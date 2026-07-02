#!/usr/bin/env python3
import sys
from pathlib import Path

ALLOWED_EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".css", ".scss", ".sass"}
IGNORED_DIRS = {
    "node_modules",
    "dist",
    "build",
    "coverage",
    ".git",
    ".next",
    ".turbo",
    ".chatgpt-context",
}

def should_include(path: Path) -> bool:
    if any(part in IGNORED_DIRS for part in path.parts):
        return False
    return path.suffix in ALLOWED_EXTENSIONS

def collect_files(root: Path):
    files = []
    for path in root.rglob("*"):
        if path.is_file() and should_include(path):
            files.append(path)
    files.sort(key=lambda p: str(p))
    return files

def read_text_safe(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return path.read_text(encoding="latin-1", errors="replace")
    except Exception as exc:
        return f"<<ERRO AO LER ARQUIVO: {exc}>>"

def count_lines(text: str) -> int:
    if not text:
        return 0
    return text.count("\n") + 1

def main():
    if len(sys.argv) < 3:
        print("Uso: export-page-context.py <input-dir> <output-file>")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_file = Path(sys.argv[2]).resolve()

    if not input_dir.is_dir():
        print(f"Diretório inválido: {input_dir}")
        sys.exit(1)

    files = collect_files(input_dir)

    lines = []
    lines.append("CHATGPT PAGE CONTEXT")
    lines.append(f"ROOT: {input_dir}")
    lines.append(f"TOTAL_FILES: {len(files)}")
    lines.append("")

    lines.append("FILE_INDEX")
    for idx, file_path in enumerate(files, start=1):
        rel = file_path.relative_to(input_dir)
        lines.append(f"{idx:03d}. {rel}")
    lines.append("")
    lines.append("BEGIN_FILES")
    lines.append("")

    for idx, file_path in enumerate(files, start=1):
        rel = file_path.relative_to(input_dir)
        content = read_text_safe(file_path)
        line_count = count_lines(content)

        lines.append("=" * 120)
        lines.append(f"FILE_NUMBER: {idx:03d}")
        lines.append(f"FILE_PATH: {rel}")
        lines.append(f"FILE_EXTENSION: {file_path.suffix}")
        lines.append(f"LINE_COUNT: {line_count}")
        lines.append("=" * 120)
        lines.append(content)
        lines.append("")
        lines.append("")

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text("\n".join(lines), encoding="utf-8")
    print(f"Contexto gerado em: {output_file}")

if __name__ == "__main__":
    main()
