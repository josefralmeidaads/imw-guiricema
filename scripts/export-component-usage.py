#!/usr/bin/env python3
import re
import sys
from pathlib import Path

ALLOWED_EXTENSIONS = {".ts", ".tsx", ".js", ".jsx"}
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

COMPONENT_DEF_PATTERNS = [
    re.compile(r'export\s+default\s+function\s+([A-Z][A-Za-z0-9_]*)'),
    re.compile(r'export\s+function\s+([A-Z][A-Za-z0-9_]*)'),
    re.compile(r'function\s+([A-Z][A-Za-z0-9_]*)\s*\('),
    re.compile(r'export\s+const\s+([A-Z][A-Za-z0-9_]*)\s*='),
    re.compile(r'const\s+([A-Z][A-Za-z0-9_]*)\s*[:=]'),
]

JSX_USAGE_PATTERN = re.compile(r'<([A-Z][A-Za-z0-9_]*)\b')

def should_include(path: Path) -> bool:
    if any(part in IGNORED_DIRS for part in path.parts):
        return False
    return path.suffix in ALLOWED_EXTENSIONS

def collect_files(root: Path):
    files = [p for p in root.rglob("*") if p.is_file() and should_include(p)]
    return sorted(files, key=lambda p: str(p))

def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return path.read_text(encoding="latin-1", errors="replace")
    except Exception:
        return ""

def discover_components(files):
    found = {}
    for file_path in files:
        text = read_text(file_path)
        names = set()
        for pattern in COMPONENT_DEF_PATTERNS:
            for match in pattern.finditer(text):
                names.add(match.group(1))
        if names:
            found[file_path] = sorted(names)
    return found

def discover_usages(files):
    usages = {}
    for file_path in files:
        text = read_text(file_path)
        tags = JSX_USAGE_PATTERN.findall(text)
        unique_tags = sorted(set(tags))
        usages[file_path] = unique_tags
    return usages

def main():
    if len(sys.argv) < 3:
        print("Uso: export-component-usage.py <input-dir> <output-file>")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_file = Path(sys.argv[2]).resolve()

    files = collect_files(input_dir)
    components_by_file = discover_components(files)
    usages_by_file = discover_usages(files)

    all_components = {}
    for file_path, names in components_by_file.items():
        for name in names:
            all_components.setdefault(name, []).append(file_path)

    lines = []
    lines.append("COMPONENTS USAGE MAP")
    lines.append(f"ROOT: {input_dir}")
    lines.append("")

    lines.append("=== COMPONENTES DEFINIDOS ===")
    for file_path, names in sorted(components_by_file.items(), key=lambda x: str(x[0])):
        rel = file_path.relative_to(input_dir)
        lines.append(f"{rel}: {', '.join(names)}")
    lines.append("")

    lines.append("=== COMPONENTES USADOS POR ARQUIVO ===")
    for file_path, tags in sorted(usages_by_file.items(), key=lambda x: str(x[0])):
        rel = file_path.relative_to(input_dir)
        lines.append(f"FILE: {rel}")
        if tags:
            for tag in tags:
                lines.append(f"  - {tag}")
        else:
            lines.append("  - [nenhum componente JSX detectado]")
        lines.append("")
    lines.append("")

    lines.append("=== ONDE CADA COMPONENTE É USADO ===")
    for component_name in sorted(all_components.keys()):
        lines.append(f"COMPONENT: {component_name}")
        found_any = False
        for file_path, tags in sorted(usages_by_file.items(), key=lambda x: str(x[0])):
            if component_name in tags:
                rel = file_path.relative_to(input_dir)
                lines.append(f"  - usado em: {rel}")
                found_any = True
        if not found_any:
            lines.append("  - [nenhum uso JSX detectado dentro do escopo]")
        lines.append("")

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text("\n".join(lines), encoding="utf-8")
    print(f"Components usage map gerado em: {output_file}")

if __name__ == "__main__":
    main()
