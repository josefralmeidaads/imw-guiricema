#!/usr/bin/env python3
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple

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
    ".vite",
}

PATTERNS = {
    "jsx_components": re.compile(r"<([A-Z][A-Za-z0-9_.]*)\b"),
    "jsx_html": re.compile(r"<([a-z][a-z0-9-]*)\b"),
    "conditional_render": re.compile(r"\?\s*<|&&\s*<"),
    "array_map_render": re.compile(r"\.map\s*\("),
    "fragment": re.compile(r"<>\s*|</>\s*|<React\.Fragment\b|</React\.Fragment>"),
    "memo": re.compile(r"\bReact\.memo\b|\bmemo\s*\("),
    "callback": re.compile(r"\buseCallback\b"),
    "memo_value": re.compile(r"\buseMemo\b"),
    "ternary": re.compile(r"\?[^:\n]{0,200}:"),
    "controller": re.compile(r"\bController\b"),
    "form_provider": re.compile(r"\bFormProvider\b"),
    "use_watch": re.compile(r"\buseWatch\b|\bwatch\s*\("),
    "inline_arrow_prop": re.compile(r"\b[a-zA-Z_][A-Za-z0-9_]*\s*=\s*\{\s*(?:\([^)]*\)|[A-Za-z0-9_]+)\s*=>"),
    "inline_function_prop": re.compile(r"\b[a-zA-Z_][A-Za-z0-9_]*\s*=\s*\{\s*function\b"),
    "inline_object_prop": re.compile(r"\b[a-zA-Z_][A-Za-z0-9_]*\s*=\s*\{\s*\{"),
    "inline_array_prop": re.compile(r"\b[a-zA-Z_][A-Za-z0-9_]*\s*=\s*\{\s*\["),
}

TOP_LIMIT = 30


def should_include(path: Path) -> bool:
    if any(part in IGNORED_DIRS for part in path.parts):
        return False
    return path.suffix in ALLOWED_EXTENSIONS


def collect_files(root: Path) -> List[Path]:
    return sorted(
        [p for p in root.rglob("*") if p.is_file() and should_include(p)],
        key=lambda p: str(p),
    )


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return path.read_text(encoding="latin-1", errors="replace")
    except Exception:
        return ""


def count_lines(text: str) -> int:
    return text.count("\n") + 1 if text else 0


def compute_counts(text: str) -> Dict[str, int]:
    counts = {}
    for name, pattern in PATTERNS.items():
        if name in {"jsx_components", "jsx_html"}:
            counts[name] = len(pattern.findall(text))
        else:
            counts[name] = len(pattern.findall(text))
    return counts


def list_unique_jsx_components(text: str) -> List[str]:
    found = PATTERNS["jsx_components"].findall(text)
    cleaned = []
    for item in found:
        name = item.split(".")[0]
        cleaned.append(name)
    return sorted(set(cleaned))


def top_jsx_components(text: str, limit: int = 10) -> List[Tuple[str, int]]:
    counter = Counter()
    found = PATTERNS["jsx_components"].findall(text)
    for item in found:
        name = item.split(".")[0]
        counter[name] += 1
    return counter.most_common(limit)


def compute_dimension_scores(counts: Dict[str, int], unique_components_count: int, line_count: int) -> Dict[str, int]:
    composition_score = (
        unique_components_count * 2
        + counts["jsx_html"]
        + counts["fragment"] * 1
    )

    branch_score = (
        counts["conditional_render"] * 4
        + counts["ternary"] * 2
    )

    list_score = counts["array_map_render"] * 5

    rerender_risk_score = (
        counts["inline_arrow_prop"] * 5
        + counts["inline_function_prop"] * 6
        + counts["inline_object_prop"] * 4
        + counts["inline_array_prop"] * 4
        + counts["callback"] * 2
        + counts["memo_value"] * 2
        + counts["memo"] * 2
    )

    form_render_score = (
        counts["controller"] * 5
        + counts["form_provider"] * 3
        + counts["use_watch"] * 6
    )

    size_score = (
        (line_count // 80)
        + (line_count // 200)
        + (line_count // 400) * 2
    )

    return {
        "composition": composition_score,
        "branching": branch_score,
        "lists": list_score,
        "rerender_risk": rerender_risk_score,
        "form_render": form_render_score,
        "size": size_score,
    }


def compute_total_score(dimension_scores: Dict[str, int]) -> int:
    base = sum(dimension_scores.values())

    bonus = 0
    if dimension_scores["lists"] >= 10 and dimension_scores["branching"] >= 8:
        bonus += 4
    if dimension_scores["rerender_risk"] >= 12 and dimension_scores["composition"] >= 12:
        bonus += 5
    if dimension_scores["form_render"] >= 10 and dimension_scores["rerender_risk"] >= 10:
        bonus += 5
    if sum(1 for value in dimension_scores.values() if value >= 10) >= 3:
        bonus += 6

    return base + bonus


def classify_render_profile(score: int) -> str:
    if score >= 60:
        return "critical"
    if score >= 35:
        return "complex"
    if score >= 18:
        return "moderate"
    return "simple"


def build_reasons(counts: Dict[str, int], dimension_scores: Dict[str, int], unique_components_count: int, line_count: int) -> List[str]:
    reasons = []

    if unique_components_count >= 8:
        reasons.append(f"muitos componentes JSX distintos ({unique_components_count})")

    if counts["array_map_render"] >= 2:
        reasons.append(f"múltiplas listas com map ({counts['array_map_render']})")

    if counts["conditional_render"] >= 3:
        reasons.append(f"muito render condicional ({counts['conditional_render']})")

    if counts["inline_arrow_prop"] >= 2:
        reasons.append(f"callbacks inline em props ({counts['inline_arrow_prop']})")

    if counts["inline_object_prop"] >= 2 or counts["inline_array_prop"] >= 2:
        reasons.append(
            f"objetos/arrays inline em props ({counts['inline_object_prop'] + counts['inline_array_prop']})"
        )

    if counts["controller"] >= 2 or counts["use_watch"] >= 2:
        reasons.append(
            f"render de formulário com RHF ({counts['controller'] + counts['use_watch'] + counts['form_provider']})"
        )

    if counts["memo"] >= 1 or counts["callback"] >= 2 or counts["memo_value"] >= 2:
        reasons.append(
            f"mecanismos de memoização presentes (memo/callback/memo: {counts['memo']}/{counts['callback']}/{counts['memo_value']})"
        )

    if line_count >= 300:
        reasons.append(f"arquivo grande ({line_count} linhas)")

    top_dimensions = sorted(
        dimension_scores.items(),
        key=lambda item: (-item[1], item[0]),
    )[:2]
    for key, value in top_dimensions:
        if value >= 10:
            reasons.append(f"pressão alta em {key} (score {value})")

    deduped = []
    seen = set()
    for reason in reasons:
        if reason in seen:
            continue
        seen.add(reason)
        deduped.append(reason)

    return deduped[:8]


def main():
    if len(sys.argv) < 3:
        print("Uso: export-render-map.py <input-dir> <output-file>")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_file = Path(sys.argv[2]).resolve()

    if not input_dir.is_dir():
        print(f"Diretório inválido: {input_dir}")
        sys.exit(1)

    files = collect_files(input_dir)
    rows = []

    global_component_usage = Counter()

    for file_path in files:
        text = read_text(file_path)
        rel = file_path.relative_to(input_dir).as_posix()

        counts = compute_counts(text)
        line_count = count_lines(text)
        unique_components = list_unique_jsx_components(text)
        unique_components_count = len(unique_components)
        top_components = top_jsx_components(text, limit=10)

        for name, qty in top_components:
            global_component_usage[name] += qty

        dimension_scores = compute_dimension_scores(counts, unique_components_count, line_count)
        total_score = compute_total_score(dimension_scores)
        render_profile = classify_render_profile(total_score)
        reasons = build_reasons(counts, dimension_scores, unique_components_count, line_count)

        rows.append(
            {
                "rel": rel,
                "score": total_score,
                "profile": render_profile,
                "line_count": line_count,
                "counts": counts,
                "dimension_scores": dimension_scores,
                "unique_components": unique_components,
                "top_components": top_components,
                "reasons": reasons,
            }
        )

    rows.sort(key=lambda item: (-item["score"], item["rel"]))

    lines = []
    lines.append("RENDER MAP")
    lines.append(f"ROOT: {input_dir}")
    lines.append(f"TOTAL_FILES: {len(files)}")
    lines.append("")
    lines.append("Mapa heurístico de composição visual, listas, render condicional e risco potencial de rerender.")
    lines.append("")

    lines.append(f"=== TOP {TOP_LIMIT} MAIOR RISCO DE RENDER ===")
    if rows:
        for idx, item in enumerate(rows[:TOP_LIMIT], start=1):
            dims = item["dimension_scores"]
            lines.append(f"{idx:02d}. {item['rel']}")
            lines.append(f"    render_score: {item['score']}")
            lines.append(f"    render_profile: {item['profile']}")
            lines.append(f"    lines: {item['line_count']}")
            lines.append(
                "    dimension_scores: "
                f"composition={dims['composition']}, "
                f"branching={dims['branching']}, "
                f"lists={dims['lists']}, "
                f"rerender_risk={dims['rerender_risk']}, "
                f"form_render={dims['form_render']}, "
                f"size={dims['size']}"
            )
            if item["reasons"]:
                lines.append(f"    reasons: {'; '.join(item['reasons'])}")
            else:
                lines.append("    reasons: [nenhuma razão forte detectada]")
            if item["top_components"]:
                components_preview = ", ".join(f"{name}({qty})" for name, qty in item["top_components"][:5])
                lines.append(f"    top_jsx_components: {components_preview}")
            else:
                lines.append("    top_jsx_components: [nenhum]")
            lines.append("")
    else:
        lines.append("[nenhum arquivo encontrado]")
        lines.append("")

    lines.append("=== COMPONENTES JSX MAIS USADOS NO CONJUNTO ===")
    if global_component_usage:
        for name, qty in global_component_usage.most_common(50):
            lines.append(f"{qty:04d}x  {name}")
    else:
        lines.append("[nenhum componente JSX detectado]")
    lines.append("")

    lines.append("=== DETALHE POR ARQUIVO ===")
    for item in rows:
        counts = item["counts"]
        dims = item["dimension_scores"]

        lines.append(f"FILE: {item['rel']}")
        lines.append(f"  render_score: {item['score']}")
        lines.append(f"  render_profile: {item['profile']}")
        lines.append(f"  lines: {item['line_count']}")
        if item["reasons"]:
            lines.append(f"  reasons: {'; '.join(item['reasons'])}")
        else:
            lines.append("  reasons: [nenhuma razão forte detectada]")

        lines.append("  dimension_scores:")
        lines.append(f"    composition: {dims['composition']}")
        lines.append(f"    branching: {dims['branching']}")
        lines.append(f"    lists: {dims['lists']}")
        lines.append(f"    rerender_risk: {dims['rerender_risk']}")
        lines.append(f"    form_render: {dims['form_render']}")
        lines.append(f"    size: {dims['size']}")

        lines.append(
            f"  jsx_components: {', '.join(item['unique_components']) if item['unique_components'] else '[nenhum]'}"
        )
        if item["top_components"]:
            lines.append(
                "  top_jsx_components: "
                + ", ".join(f"{name}({qty})" for name, qty in item["top_components"])
            )
        else:
            lines.append("  top_jsx_components: [nenhum]")

        lines.append("  counts:")
        lines.append(f"    jsx_component_count: {counts['jsx_components']}")
        lines.append(f"    jsx_html_count: {counts['jsx_html']}")
        lines.append(f"    conditional_render_count: {counts['conditional_render']}")
        lines.append(f"    array_map_render_count: {counts['array_map_render']}")
        lines.append(f"    fragment_count: {counts['fragment']}")
        lines.append(f"    memo_count: {counts['memo']}")
        lines.append(f"    useCallback_count: {counts['callback']}")
        lines.append(f"    useMemo_count: {counts['memo_value']}")
        lines.append(f"    ternary_count: {counts['ternary']}")
        lines.append(f"    controller_count: {counts['controller']}")
        lines.append(f"    form_provider_count: {counts['form_provider']}")
        lines.append(f"    useWatch_or_watch_count: {counts['use_watch']}")
        lines.append(f"    inline_arrow_prop_count: {counts['inline_arrow_prop']}")
        lines.append(f"    inline_function_prop_count: {counts['inline_function_prop']}")
        lines.append(f"    inline_object_prop_count: {counts['inline_object_prop']}")
        lines.append(f"    inline_array_prop_count: {counts['inline_array_prop']}")
        lines.append("")

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text("\n".join(lines), encoding="utf-8")
    print(f"Render map gerado em: {output_file}")


if __name__ == "__main__":
    main()