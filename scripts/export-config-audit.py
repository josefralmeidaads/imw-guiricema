#!/usr/bin/env python3
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Dict, List, Optional, Tuple

IGNORE_DIRS = {
    "node_modules",
    "dist",
    "build",
    "coverage",
    ".git",
    ".next",
    ".turbo",
    ".chatgpt-context",
    ".vite",
}

TEXT_EXTS = {
    ".ts", ".tsx", ".js", ".jsx",
    ".json", ".md", ".css", ".scss", ".sass",
    ".yml", ".yaml", ".mjs", ".cjs"
}

CONFIG_CANDIDATES = [
    "package.json",
    "tsconfig.json",
    "jsconfig.json",
    "tailwind.config.js",
    "tailwind.config.cjs",
    "tailwind.config.mjs",
    "tailwind.config.ts",
    "postcss.config.js",
    "postcss.config.cjs",
    "postcss.config.mjs",
    "vite.config.js",
    "vite.config.ts",
    "vite.config.mjs",
    "next.config.js",
    "next.config.mjs",
    "eslint.config.js",
    "eslint.config.mjs",
    ".eslintrc",
    ".eslintrc.json",
    ".eslintrc.js",
    ".eslintrc.cjs",
    ".prettierrc",
    ".prettierrc.json",
    ".prettierrc.js",
    "prettier.config.js",
    "prettier.config.cjs",
    "components.json",
]

IMPORT_ALIAS_RE = re.compile(
    r'"paths"\s*:\s*\{(.*?)\}',
    re.DOTALL
)

BASEURL_RE = re.compile(
    r'"baseUrl"\s*:\s*"([^"]+)"'
)

DEPENDENCY_KEYS = [
    "dependencies",
    "devDependencies",
    "peerDependencies"
]


def should_skip(path: Path) -> bool:
    return any(part in IGNORE_DIRS for part in path.parts)


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return path.read_text(encoding="latin-1", errors="replace")
    except Exception:
        return ""


def read_json(path: Path) -> Optional[dict]:
    if not path.exists() or not path.is_file():
        return None
    try:
        return json.loads(read_text(path))
    except Exception:
        return None


def find_existing_files(root: Path, names: List[str]) -> List[Path]:
    found: List[Path] = []
    for name in names:
        candidate = root / name
        if candidate.exists() and candidate.is_file():
            found.append(candidate)
    return found


def scan_text_files(root: Path) -> List[Path]:
    files: List[Path] = []
    for p in root.rglob("*"):
        if p.is_file() and not should_skip(p) and p.suffix.lower() in TEXT_EXTS:
            files.append(p)
    return sorted(files, key=lambda x: str(x))


def collect_package_signals(pkg: dict) -> Dict[str, object]:
    scripts = pkg.get("scripts", {}) if isinstance(pkg.get("scripts"), dict) else {}
    all_deps: Dict[str, str] = {}

    for section in DEPENDENCY_KEYS:
        values = pkg.get(section)
        if isinstance(values, dict):
            all_deps.update(values)

    dep_names = set(all_deps.keys())

    signals = {
        "has_react": "react" in dep_names,
        "has_react_dom": "react-dom" in dep_names,
        "has_typescript": "typescript" in dep_names,
        "has_vite": "vite" in dep_names,
        "has_next": "next" in dep_names,
        "has_tailwind": "tailwindcss" in dep_names,
        "has_postcss": "postcss" in dep_names,
        "has_autoprefixer": "autoprefixer" in dep_names,
        "has_eslint": any(name.startswith("eslint") or name == "eslint" for name in dep_names),
        "has_prettier": "prettier" in dep_names,
        "has_rhf": "react-hook-form" in dep_names,
        "has_zod": "zod" in dep_names,
        "has_yup": "yup" in dep_names,
        "has_cva": "class-variance-authority" in dep_names,
        "has_clsx": "clsx" in dep_names or "classnames" in dep_names,
        "has_vitest": "vitest" in dep_names,
        "has_jest": "jest" in dep_names,
        "has_playwright": "@playwright/test" in dep_names or "playwright" in dep_names,
        "has_cypress": "cypress" in dep_names,
        "scripts": scripts,
        "dependencies_flat": dict(sorted(all_deps.items())),
    }
    return signals


def collect_tsconfig_signals(config_path: Path, payload: dict) -> Dict[str, object]:
    compiler_options = payload.get("compilerOptions", {}) if isinstance(payload, dict) else {}

    base_url = compiler_options.get("baseUrl")
    paths = compiler_options.get("paths", {})
    jsx = compiler_options.get("jsx")
    strict = compiler_options.get("strict")
    target = compiler_options.get("target")
    module = compiler_options.get("module")

    aliases = []
    if isinstance(paths, dict):
        for key, value in sorted(paths.items()):
            aliases.append({
                "alias": key,
                "targets": value if isinstance(value, list) else [value]
            })

    return {
        "config_file": config_path.name,
        "base_url": base_url,
        "jsx": jsx,
        "strict": strict,
        "target": target,
        "module": module,
        "aliases": aliases,
    }


def collect_components_json_signals(path: Path, payload: dict) -> Dict[str, object]:
    keys_of_interest = ["style", "rsc", "tsx", "tailwind", "aliases", "iconLibrary"]
    out = {"file": path.name}
    for key in keys_of_interest:
        if key in payload:
            out[key] = payload[key]
    return out


def detect_text_signals(root: Path) -> Dict[str, object]:
    files = scan_text_files(root)

    counters = Counter()
    examples: Dict[str, List[str]] = {
        "authApi": [],
        "axios": [],
        "fetch": [],
        "useForm": [],
        "Controller": [],
        "useWatch": [],
        "zod": [],
        "yup": [],
        "cva": [],
        "components_ui": [],
        "websocket": [],
    }
    zod_files: List[str] = []
    yup_files: List[str] = []

    patterns = {
        "authApi": re.compile(r"\bauthApi\.(get|post|put|patch|delete)\b"),
        "axios": re.compile(r"\baxios\.(get|post|put|patch|delete)\b|\baxios\("),
        "fetch": re.compile(r"\bfetch\s*\("),
        "useForm": re.compile(r"\buseForm\b"),
        "Controller": re.compile(r"\bController\b"),
        "useWatch": re.compile(r"\buseWatch\b|\bwatch\s*\("),
        "zod": re.compile(r"\bzod\b|\bfrom\s+[\"']zod[\"']"),
        "yup": re.compile(r"\byup\b|\bfrom\s+[\"']yup[\"']"),
        "cva": re.compile(r"\bcva\s*\("),
        "components_ui": re.compile(r"components/ui/"),
        "websocket": re.compile(r"\bnew\s+WebSocket\s*\(|\bWebSocket\b"),
    }

    for file_path in files:
        text = read_text(file_path)
        rel = file_path.relative_to(root).as_posix()

        for key, pattern in patterns.items():
            if pattern.search(text):
                counters[key] += 1
                if len(examples[key]) < 10:
                    examples[key].append(rel)

        if patterns["zod"].search(text):
            zod_files.append(rel)
        if patterns["yup"].search(text):
            yup_files.append(rel)

        if "/pages/" in rel or "\\pages\\" in rel:
            counters["pages_files"] += 1
        if "/components/" in rel or "\\components\\" in rel:
            counters["components_files"] += 1

    yup_zod_overlap_files = sorted(set(zod_files) & set(yup_files))

    return {
        "counters": dict(counters),
        "examples": examples,
        "yup_zod_overlap_files": yup_zod_overlap_files,
        "files_scanned": len(files),
    }


def infer_summary(
    package_signals: Optional[Dict[str, object]],
    ts_signals: Optional[Dict[str, object]],
    components_json_signals: Optional[Dict[str, object]],
    text_signals: Dict[str, object],
    existing_configs: List[Path],
) -> Dict[str, object]:
    counters = text_signals["counters"]

    has_tailwind_config = any(p.name.startswith("tailwind.config.") for p in existing_configs)
    has_postcss_config = any(p.name.startswith("postcss.config.") for p in existing_configs)
    has_vite_config = any(p.name.startswith("vite.config.") for p in existing_configs)
    has_eslint_config = any("eslint" in p.name for p in existing_configs)
    has_prettier_config = any("prettier" in p.name or p.name == ".prettierrc" for p in existing_configs)
    has_components_json = any(p.name == "components.json" for p in existing_configs)

    summary = {
        "react_found": bool(package_signals and package_signals.get("has_react")),
        "typescript_found": bool(package_signals and package_signals.get("has_typescript")),
        "vite_found": bool(package_signals and package_signals.get("has_vite")) or has_vite_config,
        "next_found": bool(package_signals and package_signals.get("has_next")),
        "tailwind_found": bool(package_signals and package_signals.get("has_tailwind")) or has_tailwind_config,
        "postcss_found": bool(package_signals and package_signals.get("has_postcss")) or has_postcss_config,
        "eslint_found": bool(package_signals and package_signals.get("has_eslint")) or has_eslint_config,
        "prettier_found": bool(package_signals and package_signals.get("has_prettier")) or has_prettier_config,
        "components_json_found": has_components_json,
        "aliases_found": bool(ts_signals and ts_signals.get("aliases")),
        "base_url_found": bool(ts_signals and ts_signals.get("base_url")),
        "rhf_found": bool(package_signals and package_signals.get("has_rhf")) or counters.get("useForm", 0) > 0,
        "zod_found": bool(package_signals and package_signals.get("has_zod")) or counters.get("zod", 0) > 0,
        "yup_found": bool(package_signals and package_signals.get("has_yup")) or counters.get("yup", 0) > 0,
        "cva_found": bool(package_signals and package_signals.get("has_cva")) or counters.get("cva", 0) > 0,
        "shadcn_usage_found": counters.get("components_ui", 0) > 0 or components_json_signals is not None,
        "websocket_usage_found": counters.get("websocket", 0) > 0,
        "files_scanned": text_signals["files_scanned"],
    }
    return summary


def build_warnings(
    summary: Dict[str, object],
    package_signals: Optional[Dict[str, object]],
    text_signals: Optional[Dict[str, object]] = None,
) -> List[str]:
    warnings: List[str] = []

    if summary["react_found"] and not summary["typescript_found"]:
        warnings.append("Projeto React sem TypeScript detectável no package/config.")
    if summary["tailwind_found"] and not summary["postcss_found"]:
        warnings.append("Tailwind detectado sem PostCSS explícito; vale validar pipeline CSS.")
    if summary["rhf_found"] and not (summary["zod_found"] or summary["yup_found"]):
        warnings.append("React Hook Form detectado sem schema validation explícita por Zod/Yup.")
    if summary["zod_found"] and summary["yup_found"]:
        overlap = (text_signals or {}).get("yup_zod_overlap_files") or []
        if overlap:
            warnings.append(
                "Zod e Yup usados no MESMO arquivo em "
                f"{len(overlap)} caso(s) (ex.: {', '.join(overlap[:5])}) — "
                "provável duplicidade/migração incompleta; o projeto padroniza schemas em "
                "packages/shared (Zod), Yup não deveria coexistir na mesma validação."
            )
        else:
            warnings.append(
                "Zod e Yup detectados no mesmo escopo (arquivos diferentes) — confirmar se é "
                "migração em andamento; o padrão do projeto é Zod via packages/shared/schemas."
            )
    if summary["shadcn_usage_found"] and not summary["components_json_found"]:
        warnings.append("Uso aparente de components/ui sem components.json detectado.")
    if not summary["eslint_found"]:
        warnings.append("Nenhuma configuração explícita de ESLint encontrada.")
    if not summary["prettier_found"]:
        warnings.append("Nenhuma configuração explícita de Prettier encontrada.")
    if not summary["vite_found"] and not summary["next_found"]:
        warnings.append("Nenhum vite.config.* ou Next.js detectado; bundler não identificado explicitamente.")

    if package_signals:
        scripts = package_signals.get("scripts", {})
        if isinstance(scripts, dict):
            if "test" not in scripts:
                warnings.append("package.json sem script 'test'.")
            if "build" not in scripts:
                warnings.append("package.json sem script 'build'.")

    return warnings


def build_strengths(summary: Dict[str, object]) -> List[str]:
    strengths: List[str] = []

    if summary["typescript_found"]:
        strengths.append("TypeScript detectado.")
    if summary["aliases_found"]:
        strengths.append("Aliases de import detectados em tsconfig/jsconfig.")
    if summary["tailwind_found"]:
        strengths.append("Tailwind detectado.")
    if summary["rhf_found"]:
        strengths.append("React Hook Form detectado.")
    if summary["cva_found"]:
        strengths.append("class-variance-authority/cva detectado.")
    if summary["shadcn_usage_found"]:
        strengths.append("Sinais de design system/components/ui detectados.")
    if summary["eslint_found"]:
        strengths.append("Configuração de ESLint encontrada.")
    if summary["prettier_found"]:
        strengths.append("Configuração de Prettier encontrada.")

    return strengths


def write_markdown(
    md_path: Path,
    root: Path,
    existing_configs: List[Path],
    package_signals: Optional[Dict[str, object]],
    ts_signals: Optional[Dict[str, object]],
    components_json_signals: Optional[Dict[str, object]],
    text_signals: Dict[str, object],
    summary: Dict[str, object],
    strengths: List[str],
    warnings: List[str],
) -> None:
    lines: List[str] = []

    lines.append("# Config Audit")
    lines.append("")
    lines.append(f"- Root: `{root}`")
    lines.append(f"- Files scanned: **{summary['files_scanned']}**")
    lines.append("")

    lines.append("## Summary")
    lines.append("")
    for key in [
        "react_found",
        "typescript_found",
        "vite_found",
        "next_found",
        "tailwind_found",
        "postcss_found",
        "eslint_found",
        "prettier_found",
        "components_json_found",
        "aliases_found",
        "base_url_found",
        "rhf_found",
        "zod_found",
        "yup_found",
        "cva_found",
        "shadcn_usage_found",
        "websocket_usage_found",
    ]:
        lines.append(f"- **{key}**: `{summary[key]}`")
    lines.append("")

    lines.append("## Config files found")
    lines.append("")
    if existing_configs:
        for path in existing_configs:
            lines.append(f"- `{path.relative_to(root).as_posix()}`")
    else:
        lines.append("- Nenhum arquivo de configuração conhecido encontrado.")
    lines.append("")

    if package_signals:
        lines.append("## package.json")
        lines.append("")
        deps = package_signals.get("dependencies_flat", {})
        scripts = package_signals.get("scripts", {})
        lines.append(f"- Total deps/devDeps/peerDeps mapeadas: **{len(deps)}**")
        lines.append(f"- Scripts detectados: **{len(scripts) if isinstance(scripts, dict) else 0}**")
        if isinstance(scripts, dict) and scripts:
            lines.append("")
            lines.append("### Scripts")
            lines.append("")
            for key in sorted(scripts.keys()):
                lines.append(f"- `{key}`: `{scripts[key]}`")
        lines.append("")

    if ts_signals:
        lines.append("## tsconfig/jsconfig")
        lines.append("")
        lines.append(f"- Config file: `{ts_signals.get('config_file')}`")
        lines.append(f"- baseUrl: `{ts_signals.get('base_url')}`")
        lines.append(f"- jsx: `{ts_signals.get('jsx')}`")
        lines.append(f"- strict: `{ts_signals.get('strict')}`")
        lines.append(f"- target: `{ts_signals.get('target')}`")
        lines.append(f"- module: `{ts_signals.get('module')}`")
        lines.append("")
        lines.append("### Aliases")
        lines.append("")
        aliases = ts_signals.get("aliases", [])
        if aliases:
            for item in aliases:
                lines.append(f"- `{item['alias']}` → {', '.join(item['targets'])}")
        else:
            lines.append("- Nenhum alias detectado.")
        lines.append("")

    if components_json_signals:
        lines.append("## components.json")
        lines.append("")
        for key, value in components_json_signals.items():
            if key == "file":
                continue
            lines.append(f"- **{key}**: `{json.dumps(value, ensure_ascii=False)}`")
        lines.append("")

    lines.append("## Runtime/config usage signals")
    lines.append("")
    counters = text_signals["counters"]
    for key in sorted(counters.keys()):
        lines.append(f"- `{key}`: {counters[key]}")
    lines.append("")

    overlap = text_signals.get("yup_zod_overlap_files") or []
    if overlap:
        lines.append("## Zod + Yup no mesmo arquivo")
        lines.append("")
        for item in overlap:
            lines.append(f"- `{item}`")
        lines.append("")

    lines.append("## Examples")
    lines.append("")
    examples = text_signals["examples"]
    for key in sorted(examples.keys()):
        lines.append(f"### {key}")
        lines.append("")
        if examples[key]:
            for item in examples[key]:
                lines.append(f"- `{item}`")
        else:
            lines.append("- [nenhum]")
        lines.append("")

    lines.append("## Strengths")
    lines.append("")
    if strengths:
        for item in strengths:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhuma força clara detectada.")
    lines.append("")

    lines.append("## Warnings")
    lines.append("")
    if warnings:
        for item in warnings:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum alerta relevante.")
    lines.append("")

    md_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    if len(sys.argv) < 4:
        print("Uso: export-config-audit.py <input-dir> <output-md> <output-json>")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_md = Path(sys.argv[2]).resolve()
    output_json = Path(sys.argv[3]).resolve()

    if not input_dir.is_dir():
        print(f"Diretório inválido: {input_dir}")
        sys.exit(1)

    output_md.parent.mkdir(parents=True, exist_ok=True)
    output_json.parent.mkdir(parents=True, exist_ok=True)

    existing_configs = find_existing_files(input_dir, CONFIG_CANDIDATES)

    package_json_path = input_dir / "package.json"
    package_payload = read_json(package_json_path)
    package_signals = collect_package_signals(package_payload) if package_payload else None

    tsconfig_path = input_dir / "tsconfig.json"
    jsconfig_path = input_dir / "jsconfig.json"
    ts_payload = None
    ts_source = None
    if tsconfig_path.exists():
        ts_payload = read_json(tsconfig_path)
        ts_source = tsconfig_path
    elif jsconfig_path.exists():
        ts_payload = read_json(jsconfig_path)
        ts_source = jsconfig_path

    ts_signals = collect_tsconfig_signals(ts_source, ts_payload) if ts_payload and ts_source else None

    components_json_path = input_dir / "components.json"
    components_json_payload = read_json(components_json_path)
    components_json_signals = (
        collect_components_json_signals(components_json_path, components_json_payload)
        if components_json_payload else None
    )

    text_signals = detect_text_signals(input_dir)
    summary = infer_summary(
        package_signals,
        ts_signals,
        components_json_signals,
        text_signals,
        existing_configs,
    )
    strengths = build_strengths(summary)
    warnings = build_warnings(summary, package_signals, text_signals)

    payload = {
        "root": str(input_dir),
        "summary": summary,
        "config_files_found": [p.relative_to(input_dir).as_posix() for p in existing_configs],
        "package_signals": package_signals,
        "tsconfig_signals": ts_signals,
        "components_json_signals": components_json_signals,
        "text_signals": text_signals,
        "strengths": strengths,
        "warnings": warnings,
    }

    write_markdown(
        output_md,
        input_dir,
        existing_configs,
        package_signals,
        ts_signals,
        components_json_signals,
        text_signals,
        summary,
        strengths,
        warnings,
    )
    output_json.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Config audit gerado em: {output_md}")
    print(f"Config audit JSON gerado em: {output_json}")


if __name__ == "__main__":
    main()