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
    "react_hooks": re.compile(
        r"\buseEffect\b|\buseMemo\b|\buseCallback\b|\buseRef\b|\buseState\b|\buseReducer\b|\buseLayoutEffect\b"
    ),
    "effect_hooks": re.compile(r"\buseEffect\b|\buseLayoutEffect\b"),
    "memo_hooks": re.compile(r"\buseMemo\b|\buseCallback\b|\bReact\.memo\b|\bmemo\("),
    "custom_hooks": re.compile(r"\buse[A-Z][A-Za-z0-9_]+"),
    "rhf_core": re.compile(
        r"\buseForm\b|\bFormProvider\b|\buseFormContext\b|\bController\b|\buseFieldArray\b"
    ),
    "rhf_runtime": re.compile(
        r"\buseWatch\b|\bwatch\s*\(|\breset\s*\(|\bsetValue\s*\(|\bgetValues\s*\(|\btrigger\s*\("
    ),
    "api": re.compile(
        r"\bauthApi\.(get|post|put|patch|delete)\b|"
        r"\baxios\.(get|post|put|patch|delete)\b|"
        r"\bfetch\s*\(|"
        r"\bapi\.(get|post|put|patch|delete)\b|"
        r"https?://"
    ),
    "imports": re.compile(r"^\s*import\s", re.MULTILINE),
    "jsx_component_tags": re.compile(r"<[A-Z][A-Za-z0-9_.]*\b"),
    "jsx_html_tags": re.compile(r"<[a-z][a-z0-9-]*\b"),
    "conditional_render": re.compile(r"\?\s*<|&&\s*<"),
    "array_map_render": re.compile(r"\.map\s*\("),
    "ternary": re.compile(r"\?[^:\n]{0,200}:"),
    "websocket": re.compile(r"\bnew\s+WebSocket\s*\(|\bWebSocket\b|\bsocket\.\w+"),
    "navigate": re.compile(r"\bnavigate\s*\(|\buseNavigate\s*\("),
    "upload": re.compile(r"\bupload\b|\bFormData\b|\binput\s+type\s*=\s*[\"']file[\"']"),
    "modal": re.compile(r"\bDialog\b|\bAlertDialog\b|\bDrawer\b|\bSheet\b|\bModal\b"),
    "table": re.compile(r"\bDataTable\b|\bTable\b|\bTableRow\b|\bTableCell\b"),
    "async_ops": re.compile(r"\basync\b|\bawait\b|\.then\s*\(|Promise<"),
    "state_setters": re.compile(r"\bset[A-Z][A-Za-z0-9_]+\s*\("),
    "try_catch": re.compile(r"\btry\s*\{|\bcatch\s*\("),
}

WEIGHTS = {
    "react_hooks": 2,
    "effect_hooks": 5,
    "memo_hooks": 2,
    "custom_hooks": 2,
    "rhf_core": 8,
    "rhf_runtime": 9,
    "api": 7,
    "imports": 1,
    "jsx_component_tags": 1,
    "jsx_html_tags": 0,
    "conditional_render": 4,
    "array_map_render": 5,
    "ternary": 2,
    "websocket": 12,
    "navigate": 5,
    "upload": 6,
    "modal": 2,
    "table": 3,
    "async_ops": 2,
    "state_setters": 2,
    "try_catch": 2,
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
    return {name: len(pattern.findall(text)) for name, pattern in PATTERNS.items()}


def compute_dimension_scores(counts: Dict[str, int], line_count: int) -> Dict[str, int]:
    form_score = (
        counts["rhf_core"] * 8
        + counts["rhf_runtime"] * 9
        + counts["state_setters"] * 1
    )

    render_score = (
        counts["jsx_component_tags"] * 1
        + counts["conditional_render"] * 4
        + counts["array_map_render"] * 5
        + counts["ternary"] * 2
        + counts["memo_hooks"] * 2
    )

    api_score = (
        counts["api"] * 7
        + counts["async_ops"] * 2
        + counts["try_catch"] * 2
    )

    realtime_score = counts["websocket"] * 12

    navigation_score = counts["navigate"] * 5

    ui_flow_score = (
        counts["modal"] * 2
        + counts["table"] * 3
        + counts["upload"] * 6
    )

    hook_pressure_score = (
        counts["react_hooks"] * 2
        + counts["effect_hooks"] * 5
        + counts["custom_hooks"] * 2
    )

    size_score = (
        (line_count // 80)
        + (line_count // 200)
        + (line_count // 400) * 2
    )

    return {
        "form": form_score,
        "render": render_score,
        "api": api_score,
        "realtime": realtime_score,
        "navigation": navigation_score,
        "ui_flow": ui_flow_score,
        "hooks": hook_pressure_score,
        "size": size_score,
    }


def infer_profiles(counts: Dict[str, int], dimension_scores: Dict[str, int], line_count: int) -> List[str]:
    profiles = []

    if dimension_scores["form"] >= 18:
        profiles.append("Form-heavy")

    if dimension_scores["render"] >= 18:
        profiles.append("Render-heavy")

    if dimension_scores["api"] >= 14:
        profiles.append("API-heavy")

    if dimension_scores["realtime"] >= 12:
        profiles.append("Realtime-heavy")

    if dimension_scores["navigation"] >= 10:
        profiles.append("Navigation-heavy")

    if dimension_scores["ui_flow"] >= 12:
        profiles.append("UI-flow-heavy")

    high_dimensions = sum(
        1
        for key in ("form", "render", "api", "realtime", "navigation", "ui_flow", "hooks")
        if dimension_scores[key] >= 12
    )
    if high_dimensions >= 3:
        profiles.append("Mixed-responsibility")

    if line_count >= 350:
        profiles.append("Large-file")

    if not profiles:
        profiles.append("General")

    return profiles


def build_reasons(counts: Dict[str, int], dimension_scores: Dict[str, int], line_count: int) -> List[str]:
    reasons = []

    if counts["rhf_runtime"] >= 3:
        reasons.append(f"muito RHF em runtime ({counts['rhf_runtime']})")

    if counts["rhf_core"] >= 2:
        reasons.append(f"formulário estruturado com RHF ({counts['rhf_core']})")

    if counts["effect_hooks"] >= 2:
        reasons.append(f"múltiplos effects ({counts['effect_hooks']})")

    if counts["api"] >= 2:
        reasons.append(f"integração HTTP/API ({counts['api']})")

    if counts["websocket"] >= 1:
        reasons.append(f"tempo real/websocket ({counts['websocket']})")

    if counts["array_map_render"] >= 2:
        reasons.append(f"listas/renderizações com map ({counts['array_map_render']})")

    if counts["conditional_render"] >= 3:
        reasons.append(f"muito render condicional ({counts['conditional_render']})")

    if counts["navigate"] >= 1:
        reasons.append(f"navegação programática ({counts['navigate']})")

    if counts["upload"] >= 1:
        reasons.append(f"fluxo de upload/arquivo ({counts['upload']})")

    if counts["modal"] >= 2:
        reasons.append(f"múltiplos elementos de modal/drawer ({counts['modal']})")

    if counts["table"] >= 2:
        reasons.append(f"tabela/listagem relevante ({counts['table']})")

    if line_count >= 350:
        reasons.append(f"arquivo grande ({line_count} linhas)")

    top_dimensions = sorted(
        dimension_scores.items(),
        key=lambda item: (-item[1], item[0]),
    )[:2]
    for key, score in top_dimensions:
        if score >= 10:
            reasons.append(f"pressão alta em {key} (score {score})")

    deduped = []
    seen = set()
    for reason in reasons:
        if reason in seen:
            continue
        seen.add(reason)
        deduped.append(reason)
    return deduped[:8]


def compute_total_score(counts: Dict[str, int], line_count: int) -> Tuple[int, Dict[str, int]]:
    base_score = sum(counts[key] * WEIGHTS[key] for key in WEIGHTS)
    dimension_scores = compute_dimension_scores(counts, line_count)

    bonus = 0
    if dimension_scores["form"] >= 18 and dimension_scores["api"] >= 14:
        bonus += 6
    if dimension_scores["render"] >= 18 and line_count >= 250:
        bonus += 4
    if dimension_scores["realtime"] >= 12 and dimension_scores["api"] >= 10:
        bonus += 6
    if sum(1 for value in dimension_scores.values() if value >= 12) >= 3:
        bonus += 8

    return base_score + bonus, dimension_scores


def main():
    if len(sys.argv) < 3:
        print("Uso: export-hotspots.py <input-dir> <output-file>")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_file = Path(sys.argv[2]).resolve()

    if not input_dir.is_dir():
        print(f"Diretório inválido: {input_dir}")
        sys.exit(1)

    files = collect_files(input_dir)

    rows = []
    profile_counter = Counter()

    for file_path in files:
        text = read_text(file_path)
        counts = compute_counts(text)
        line_count = count_lines(text)
        total_score, dimension_scores = compute_total_score(counts, line_count)
        profiles = infer_profiles(counts, dimension_scores, line_count)
        reasons = build_reasons(counts, dimension_scores, line_count)

        for profile in profiles:
            profile_counter[profile] += 1

        rows.append(
            {
                "file_path": file_path,
                "rel": file_path.relative_to(input_dir).as_posix(),
                "score": total_score,
                "line_count": line_count,
                "counts": counts,
                "dimension_scores": dimension_scores,
                "profiles": profiles,
                "reasons": reasons,
            }
        )

    rows.sort(key=lambda item: (-item["score"], item["rel"]))

    lines = []
    lines.append("HOTSPOTS")
    lines.append(f"ROOT: {input_dir}")
    lines.append(f"TOTAL_FILES: {len(files)}")
    lines.append("")
    lines.append("Arquivos com maior chance de complexidade, rerender, acoplamento ou mistura de responsabilidades.")
    lines.append("")

    lines.append("=== RESUMO ===")
    lines.append(f"files_ranked: {len(rows)}")
    if rows:
        lines.append(f"highest_score: {rows[0]['score']}")
        lines.append(f"median_like_reference: {rows[min(len(rows) - 1, max(0, len(rows)//2))]['score']}")
    else:
        lines.append("highest_score: 0")
        lines.append("median_like_reference: 0")
    lines.append("profiles_detected:")
    if profile_counter:
        for profile, count in profile_counter.most_common():
            lines.append(f"  - {profile}: {count}")
    else:
        lines.append("  - [nenhum]")
    lines.append("")

    lines.append(f"=== TOP {TOP_LIMIT} CRÍTICOS ===")
    if rows:
        for idx, item in enumerate(rows[:TOP_LIMIT], start=1):
            lines.append(f"{idx:02d}. {item['rel']}")
            lines.append(f"    score: {item['score']}")
            lines.append(f"    lines: {item['line_count']}")
            lines.append(f"    profiles: {', '.join(item['profiles'])}")
            if item["reasons"]:
                lines.append(f"    reasons: {'; '.join(item['reasons'])}")
            else:
                lines.append("    reasons: [nenhuma razão forte detectada]")
            dims = item["dimension_scores"]
            lines.append(
                "    dimension_scores: "
                f"form={dims['form']}, render={dims['render']}, api={dims['api']}, "
                f"realtime={dims['realtime']}, navigation={dims['navigation']}, "
                f"ui_flow={dims['ui_flow']}, hooks={dims['hooks']}, size={dims['size']}"
            )
            lines.append("")
    else:
        lines.append("[nenhum arquivo encontrado]")
        lines.append("")

    lines.append("=== DETALHE POR ARQUIVO ===")
    for item in rows:
        counts = item["counts"]
        dims = item["dimension_scores"]

        lines.append(f"FILE: {item['rel']}")
        lines.append(f"  score: {item['score']}")
        lines.append(f"  lines: {item['line_count']}")
        lines.append(f"  profiles: {', '.join(item['profiles'])}")
        if item["reasons"]:
            lines.append(f"  reasons: {'; '.join(item['reasons'])}")
        else:
            lines.append("  reasons: [nenhuma razão forte detectada]")

        lines.append("  dimension_scores:")
        lines.append(f"    form: {dims['form']}")
        lines.append(f"    render: {dims['render']}")
        lines.append(f"    api: {dims['api']}")
        lines.append(f"    realtime: {dims['realtime']}")
        lines.append(f"    navigation: {dims['navigation']}")
        lines.append(f"    ui_flow: {dims['ui_flow']}")
        lines.append(f"    hooks: {dims['hooks']}")
        lines.append(f"    size: {dims['size']}")

        lines.append("  counts:")
        lines.append(f"    react_hooks: {counts['react_hooks']}")
        lines.append(f"    effect_hooks: {counts['effect_hooks']}")
        lines.append(f"    memo_hooks: {counts['memo_hooks']}")
        lines.append(f"    custom_hooks: {counts['custom_hooks']}")
        lines.append(f"    rhf_core: {counts['rhf_core']}")
        lines.append(f"    rhf_runtime: {counts['rhf_runtime']}")
        lines.append(f"    api: {counts['api']}")
        lines.append(f"    imports: {counts['imports']}")
        lines.append(f"    jsx_component_tags: {counts['jsx_component_tags']}")
        lines.append(f"    jsx_html_tags: {counts['jsx_html_tags']}")
        lines.append(f"    conditional_render: {counts['conditional_render']}")
        lines.append(f"    array_map_render: {counts['array_map_render']}")
        lines.append(f"    ternary: {counts['ternary']}")
        lines.append(f"    websocket: {counts['websocket']}")
        lines.append(f"    navigate: {counts['navigate']}")
        lines.append(f"    upload: {counts['upload']}")
        lines.append(f"    modal: {counts['modal']}")
        lines.append(f"    table: {counts['table']}")
        lines.append(f"    async_ops: {counts['async_ops']}")
        lines.append(f"    state_setters: {counts['state_setters']}")
        lines.append(f"    try_catch: {counts['try_catch']}")
        lines.append("")

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text("\n".join(lines), encoding="utf-8")
    print(f"Hotspots gerado em: {output_file}")


if __name__ == "__main__":
    main()