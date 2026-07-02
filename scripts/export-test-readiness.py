#!/usr/bin/env python3
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple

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

CODE_EXTS = {".ts", ".tsx", ".js", ".jsx"}
TEXT_EXTS = CODE_EXTS | {".json", ".md", ".yml", ".yaml"}
TEST_FILE_RE = re.compile(r"(?:\.test|\.spec)\.(?:ts|tsx|js|jsx)$")

PATTERNS = {
    "jsx_components": re.compile(r"<[A-Z][A-Za-z0-9_.]*\b"),
    "jsx_html": re.compile(r"<[a-z][a-z0-9-]*\b"),
    "react_hooks": re.compile(
        r"\buseEffect\b|\buseMemo\b|\buseCallback\b|\buseRef\b|\buseState\b|\buseReducer\b|\buseLayoutEffect\b"
    ),
    "rhf_core": re.compile(
        r"\buseForm\b|\bFormProvider\b|\buseFormContext\b|\bController\b|\buseFieldArray\b"
    ),
    "rhf_runtime": re.compile(
        r"\buseWatch\b|\bwatch\s*\(|\breset\s*\(|\bsetValue\s*\(|\bgetValues\s*\(|\btrigger\s*\("
    ),
    "http": re.compile(
        r"\bauthApi\.(get|post|put|patch|delete)\b|"
        r"\baxios\.(get|post|put|patch|delete)\b|"
        r"\bfetch\s*\(|"
        r"\bapi\.(get|post|put|patch|delete)\b|"
        r"https?://"
    ),
    "websocket": re.compile(r"\bnew\s+WebSocket\s*\(|\bWebSocket\b|\bsocket\.\w+"),
    "upload": re.compile(r"\bupload\b|\bFormData\b|\binput\s+type\s*=\s*[\"']file[\"']"),
    "navigate": re.compile(r"\bnavigate\s*\(|\buseNavigate\s*\("),
    "table": re.compile(r"\bDataTable\b|\bTable\b|\bTableRow\b|\bTableCell\b"),
    "modal": re.compile(r"\bDialog\b|\bAlertDialog\b|\bDrawer\b|\bSheet\b|\bModal\b"),
    "async_ops": re.compile(r"\basync\b|\bawait\b|\.then\s*\(|Promise<"),
    "try_catch": re.compile(r"\btry\s*\{|\bcatch\s*\("),
    "conditional_render": re.compile(r"\?\s*<|&&\s*<"),
    "array_map_render": re.compile(r"\.map\s*\("),
    "router": re.compile(r"react-router|createBrowserRouter|RouterProvider|Routes|Route"),
    "context": re.compile(r"\bcreateContext\b|\buseContext\b|Provider>"),
}

CONFIG_NAMES = [
    "vitest.config.ts",
    "vitest.config.js",
    "vitest.config.mts",
    "jest.config.ts",
    "jest.config.js",
    "jest.config.mjs",
    "playwright.config.ts",
    "playwright.config.js",
    "cypress.config.ts",
    "cypress.config.js",
    "setupTests.ts",
    "setupTests.js",
    "vitest.setup.ts",
    "vitest.setup.js",
]

TOP_LIMIT = 25


def should_skip(path: Path) -> bool:
    return any(part in IGNORE_DIRS for part in path.parts)


def iter_files(root: Path):
    for p in root.rglob("*"):
        if p.is_file() and not should_skip(p):
            yield p


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except Exception:
        try:
            return path.read_text(encoding="latin-1")
        except Exception:
            return ""


def count_lines(text: str) -> int:
    return text.count("\n") + 1 if text else 0


def detect_package_json(root: Path):
    pkg = root / "package.json"
    if not pkg.exists():
        return None
    try:
        return json.loads(read_text(pkg))
    except Exception:
        return None


def find_configs(root: Path) -> List[str]:
    found = []
    for name in CONFIG_NAMES:
        for p in root.rglob(name):
            if not should_skip(p):
                found.append(str(p.relative_to(root)))
    return sorted(set(found))


def compute_counts(text: str) -> Dict[str, int]:
    return {name: len(pattern.findall(text)) for name, pattern in PATTERNS.items()}


def classify_file_type(path: Path, text: str, counts: Dict[str, int]) -> str:
    rel = str(path).lower()
    if "/pages/" in rel or "\\pages\\" in rel:
        return "page"
    if "/components/" in rel or "\\components\\" in rel:
        return "component"
    if counts["jsx_components"] > 0 or counts["jsx_html"] > 0:
        return "ui"
    if counts["http"] > 0 and counts["jsx_components"] == 0:
        return "service_or_api"
    return "code"


def compute_candidate_scores(counts: Dict[str, int], line_count: int, file_type: str) -> Dict[str, int]:
    unit_score = (
        counts["react_hooks"] * 1
        + counts["async_ops"] * 2
        + counts["try_catch"] * 2
        + counts["http"] * 1
    )

    component_score = (
        counts["jsx_components"] * 1
        + counts["conditional_render"] * 3
        + counts["array_map_render"] * 4
        + counts["modal"] * 3
        + counts["table"] * 3
    )

    integration_score = (
        counts["rhf_core"] * 6
        + counts["rhf_runtime"] * 8
        + counts["http"] * 7
        + counts["navigate"] * 4
        + counts["upload"] * 6
        + counts["modal"] * 2
        + counts["table"] * 2
        + counts["async_ops"] * 2
    )

    e2e_score = (
        counts["navigate"] * 6
        + counts["upload"] * 7
        + counts["websocket"] * 10
        + counts["table"] * 3
        + counts["modal"] * 3
        + counts["http"] * 3
        + counts["conditional_render"] * 2
    )

    risk_score = (
        counts["rhf_core"] * 5
        + counts["rhf_runtime"] * 7
        + counts["http"] * 6
        + counts["websocket"] * 10
        + counts["upload"] * 7
        + counts["navigate"] * 4
        + counts["table"] * 2
        + counts["modal"] * 2
        + counts["conditional_render"] * 2
        + counts["array_map_render"] * 3
        + (line_count // 120)
        + (line_count // 300) * 2
    )

    if file_type == "page":
        integration_score += 8
        e2e_score += 8
        risk_score += 6
    elif file_type == "component":
        component_score += 4
    elif file_type == "service_or_api":
        unit_score += 5

    return {
        "unit": unit_score,
        "component": component_score,
        "integration": integration_score,
        "e2e": e2e_score,
        "risk": risk_score,
    }


def infer_test_buckets(scores: Dict[str, int]) -> List[str]:
    buckets = []
    if scores["unit"] >= 8:
        buckets.append("unit")
    if scores["component"] >= 10:
        buckets.append("component")
    if scores["integration"] >= 14:
        buckets.append("integration")
    if scores["e2e"] >= 14:
        buckets.append("e2e")
    if not buckets:
        buckets.append("light")
    return buckets


def build_reasons(counts: Dict[str, int], scores: Dict[str, int], line_count: int, file_type: str) -> List[str]:
    reasons = []

    if file_type == "page":
        reasons.append("arquivo de página/fluxo")
    elif file_type == "component":
        reasons.append("arquivo de componente/UI")

    if counts["rhf_runtime"] >= 2:
        reasons.append(f"RHF com lógica runtime ({counts['rhf_runtime']})")
    if counts["rhf_core"] >= 2:
        reasons.append(f"formulário estruturado ({counts['rhf_core']})")
    if counts["http"] >= 2:
        reasons.append(f"integração HTTP/API ({counts['http']})")
    if counts["websocket"] >= 1:
        reasons.append(f"tempo real/websocket ({counts['websocket']})")
    if counts["upload"] >= 1:
        reasons.append(f"upload/arquivo ({counts['upload']})")
    if counts["navigate"] >= 1:
        reasons.append(f"navegação programática ({counts['navigate']})")
    if counts["table"] >= 2:
        reasons.append(f"tabela/listagem relevante ({counts['table']})")
    if counts["modal"] >= 2:
        reasons.append(f"modal/drawer relevante ({counts['modal']})")
    if counts["array_map_render"] >= 2:
        reasons.append(f"listas com map ({counts['array_map_render']})")
    if counts["conditional_render"] >= 3:
        reasons.append(f"render condicional ({counts['conditional_render']})")
    if line_count >= 300:
        reasons.append(f"arquivo grande ({line_count} linhas)")

    top_scores = sorted(scores.items(), key=lambda item: (-item[1], item[0]))[:2]
    for bucket, value in top_scores:
        if value >= 10:
            reasons.append(f"alta prioridade para {bucket} (score {value})")

    deduped = []
    seen = set()
    for reason in reasons:
        if reason in seen:
            continue
        seen.add(reason)
        deduped.append(reason)
    return deduped[:8]


def likely_has_test(path: Path, root: Path) -> bool:
    rel = path.relative_to(root)
    stem = path.stem
    suffix = path.suffix
    parent = path.parent

    candidate_names = [
        f"{stem}.test{suffix}",
        f"{stem}.spec{suffix}",
    ]

    for candidate_name in candidate_names:
        if (parent / candidate_name).exists():
            return True

    tests_dir = root / "__tests__"
    if tests_dir.exists():
        for candidate_name in candidate_names:
            if (tests_dir / candidate_name).exists():
                return True

    return False


def scan(root: Path):
    counters = Counter()
    package_json = detect_package_json(root)
    configs = find_configs(root)

    rows = []
    test_files = []
    websocket_files = []

    for p in iter_files(root):
        rel = str(p.relative_to(root))

        if TEST_FILE_RE.search(p.name):
            counters["test_files"] += 1
            test_files.append(rel)

        if p.suffix not in TEXT_EXTS:
            continue

        text = read_text(p)
        if not text:
            continue

        lowered = text.lower()
        if "vitest" in lowered:
            counters["mentions_vitest"] += 1
        if "jest" in lowered:
            counters["mentions_jest"] += 1
        if "playwright" in lowered:
            counters["mentions_playwright"] += 1
        if "msw" in lowered or "setupserver(" in lowered or "setupworker(" in lowered:
            counters["mentions_msw"] += 1

        if p.suffix not in CODE_EXTS:
            continue

        counts = compute_counts(text)
        line_count = count_lines(text)
        file_type = classify_file_type(p, text, counts)
        scores = compute_candidate_scores(counts, line_count, file_type)
        buckets = infer_test_buckets(scores)
        reasons = build_reasons(counts, scores, line_count, file_type)
        has_test = likely_has_test(p, root)

        if counts["websocket"] > 0:
            websocket_files.append(rel)
            counters["uses_websocket"] += 1

        if counts["rhf_core"] > 0 or counts["rhf_runtime"] > 0:
            counters["uses_rhf"] += 1
        if counts["http"] > 0:
            counters["uses_http"] += 1
        if counts["upload"] > 0:
            counters["uses_upload"] += 1
        if counts["navigate"] > 0:
            counters["uses_navigation"] += 1
        if counts["table"] > 0:
            counters["uses_tables"] += 1
        if counts["modal"] > 0:
            counters["uses_modals"] += 1
        if counts["jsx_components"] > 0:
            counters["ui_files"] += 1

        rows.append(
            {
                "rel": rel,
                "file_type": file_type,
                "line_count": line_count,
                "counts": counts,
                "scores": scores,
                "buckets": buckets,
                "reasons": reasons,
                "has_apparent_test": has_test,
            }
        )

    rows.sort(key=lambda item: (-item["scores"]["risk"], item["rel"]))

    return {
        "package_json": package_json,
        "configs": configs,
        "counters": counters,
        "rows": rows,
        "test_files": sorted(set(test_files)),
        "websocket_files": sorted(set(websocket_files)),
    }


def top_by(rows: List[dict], key: str, limit: int = TOP_LIMIT, only_without_test: bool = False) -> List[dict]:
    filtered = rows
    if only_without_test:
        filtered = [row for row in rows if not row["has_apparent_test"]]
    return sorted(filtered, key=lambda item: (-item["scores"][key], item["rel"]))[:limit]


def write_markdown(summary: dict, md_path: Path, plan_path: Path, commands_path: Path):
    package_json = summary["package_json"] or {}
    scripts = package_json.get("scripts", {}) if isinstance(package_json, dict) else {}
    rows = summary["rows"]
    counters = summary["counters"]
    configs = summary["configs"]

    top_risk_without_test = top_by(rows, "risk", only_without_test=True)
    top_unit = top_by(rows, "unit")
    top_component = top_by(rows, "component")
    top_integration = top_by(rows, "integration")
    top_e2e = top_by(rows, "e2e")

    md_lines = []
    md_lines.append("# Test Readiness")
    md_lines.append("")
    md_lines.append("## Resumo")
    md_lines.append("")
    md_lines.append(f"- Arquivos analisados: {len(rows)}")
    md_lines.append(f"- Arquivos de teste encontrados: {len(summary['test_files'])}")
    md_lines.append(f"- Configs de teste detectadas: {len(configs)}")
    md_lines.append(f"- Arquivos com RHF: {counters['uses_rhf']}")
    md_lines.append(f"- Arquivos com HTTP/API: {counters['uses_http']}")
    md_lines.append(f"- Arquivos com WebSocket: {counters['uses_websocket']}")
    md_lines.append(f"- Arquivos com upload: {counters['uses_upload']}")
    md_lines.append(f"- Arquivos com navegação: {counters['uses_navigation']}")
    md_lines.append("")

    md_lines.append("## Prioridade: críticos sem teste aparente")
    md_lines.append("")
    if top_risk_without_test:
        for row in top_risk_without_test[:15]:
            md_lines.append(
                f"- `{row['rel']}` — risk {row['scores']['risk']} — {', '.join(row['buckets'])} — "
                + ("; ".join(row["reasons"]) if row["reasons"] else "sem justificativa forte")
            )
    else:
        md_lines.append("- Nenhum arquivo crítico sem teste aparente.")
    md_lines.append("")

    md_lines.append("## Melhores candidatos por tipo")
    md_lines.append("")
    sections = [
        ("Unit", top_unit),
        ("Component", top_component),
        ("Integration", top_integration),
        ("E2E", top_e2e),
    ]
    for title, items in sections:
        md_lines.append(f"### {title}")
        md_lines.append("")
        if items:
            for row in items[:10]:
                md_lines.append(
                    f"- `{row['rel']}` — score {row['scores'][title.lower()]} — "
                    + ("; ".join(row["reasons"]) if row["reasons"] else "sem justificativa forte")
                )
        else:
            md_lines.append("- Nenhum candidato forte.")
        md_lines.append("")

    md_path.write_text("\n".join(md_lines), encoding="utf-8")

    plan_lines = []
    plan_lines.append("# Test Plan")
    plan_lines.append("")
    plan_lines.append("## Ordem sugerida")
    plan_lines.append("")
    plan_lines.append("1. Cobrir primeiro arquivos críticos sem teste aparente.")
    plan_lines.append("2. Em seguida, cobrir páginas com RHF + HTTP + navegação.")
    plan_lines.append("3. Depois, cobrir fluxos com websocket e upload.")
    plan_lines.append("4. Por fim, cobrir componentes visuais de alto reuso.")
    plan_lines.append("")
    plan_lines.append("## Arquivos prioritários")
    plan_lines.append("")
    for row in top_risk_without_test[:20]:
        plan_lines.append(f"- `{row['rel']}` — risk {row['scores']['risk']}")
    plan_path.write_text("\n".join(plan_lines), encoding="utf-8")

    command_lines = []
    command_lines.append("# Test Commands")
    command_lines.append("")
    if scripts:
        command_lines.append("## Scripts detectados em package.json")
        command_lines.append("")
        for key in sorted(scripts.keys()):
            command_lines.append(f"- `{key}`: `{scripts[key]}`")
        command_lines.append("")
    else:
        command_lines.append("## Scripts detectados em package.json")
        command_lines.append("")
        command_lines.append("- Nenhum script detectado ou package.json ausente.")
        command_lines.append("")
    commands_path.write_text("\n".join(command_lines), encoding="utf-8")


def write_text_map(summary: dict, txt_path: Path):
    rows = summary["rows"]
    counters = summary["counters"]
    configs = summary["configs"]

    top_risk_without_test = top_by(rows, "risk", only_without_test=True)
    top_unit = top_by(rows, "unit")
    top_component = top_by(rows, "component")
    top_integration = top_by(rows, "integration")
    top_e2e = top_by(rows, "e2e")

    lines = []
    lines.append("TEST MAP")
    lines.append("")

    lines.append("=== RESUMO ===")
    lines.append(f"files_analyzed: {len(rows)}")
    lines.append(f"test_files_found: {len(summary['test_files'])}")
    lines.append(f"configs_found: {len(configs)}")
    lines.append(f"uses_rhf: {counters['uses_rhf']}")
    lines.append(f"uses_http: {counters['uses_http']}")
    lines.append(f"uses_websocket: {counters['uses_websocket']}")
    lines.append(f"uses_upload: {counters['uses_upload']}")
    lines.append(f"uses_navigation: {counters['uses_navigation']}")
    lines.append(f"uses_tables: {counters['uses_tables']}")
    lines.append(f"uses_modals: {counters['uses_modals']}")
    lines.append("")

    lines.append("=== CONFIGS DETECTADAS ===")
    if configs:
        for item in configs:
            lines.append(item)
    else:
        lines.append("[nenhuma config detectada]")
    lines.append("")

    lines.append("=== TOP CRÍTICOS SEM TESTE APARENTE ===")
    if top_risk_without_test:
        for row in top_risk_without_test:
            lines.append(f"{row['rel']}")
            lines.append(f"  risk: {row['scores']['risk']}")
            lines.append(f"  file_type: {row['file_type']}")
            lines.append(f"  buckets: {', '.join(row['buckets'])}")
            lines.append(f"  reasons: {'; '.join(row['reasons']) if row['reasons'] else '[nenhuma]'}")
            lines.append("")
    else:
        lines.append("[nenhum]")
        lines.append("")

    for title, key, items in [
        ("TOP UNIT CANDIDATES", "unit", top_unit),
        ("TOP COMPONENT CANDIDATES", "component", top_component),
        ("TOP INTEGRATION CANDIDATES", "integration", top_integration),
        ("TOP E2E CANDIDATES", "e2e", top_e2e),
    ]:
        lines.append(f"=== {title} ===")
        if items:
            for row in items:
                lines.append(f"{row['rel']}")
                lines.append(f"  {key}: {row['scores'][key]}")
                lines.append(f"  file_type: {row['file_type']}")
                lines.append(f"  has_apparent_test: {row['has_apparent_test']}")
                lines.append(f"  reasons: {'; '.join(row['reasons']) if row['reasons'] else '[nenhuma]'}")
                lines.append("")
        else:
            lines.append("[nenhum]")
            lines.append("")

    lines.append("=== ARQUIVOS DE TESTE ENCONTRADOS ===")
    if summary["test_files"]:
        for rel in summary["test_files"][:200]:
            lines.append(rel)
        if len(summary["test_files"]) > 200:
            lines.append(f"... {len(summary['test_files']) - 200} arquivos adicionais omitidos")
    else:
        lines.append("[nenhum arquivo de teste encontrado]")
    lines.append("")

    lines.append("=== ARQUIVOS COM WEBSOCKET ===")
    if summary["websocket_files"]:
        for rel in summary["websocket_files"]:
            lines.append(rel)
    else:
        lines.append("[nenhum arquivo com websocket]")
    lines.append("")

    lines.append("=== DETALHE POR ARQUIVO ===")
    for row in rows:
        counts = row["counts"]
        scores = row["scores"]
        lines.append(f"FILE: {row['rel']}")
        lines.append(f"  file_type: {row['file_type']}")
        lines.append(f"  lines: {row['line_count']}")
        lines.append(f"  has_apparent_test: {row['has_apparent_test']}")
        lines.append(f"  buckets: {', '.join(row['buckets'])}")
        lines.append(
            "  scores: "
            f"unit={scores['unit']}, component={scores['component']}, "
            f"integration={scores['integration']}, e2e={scores['e2e']}, risk={scores['risk']}"
        )
        lines.append(f"  reasons: {'; '.join(row['reasons']) if row['reasons'] else '[nenhuma]'}")
        lines.append(
            "  counts: "
            f"jsx_components={counts['jsx_components']}, "
            f"react_hooks={counts['react_hooks']}, "
            f"rhf_core={counts['rhf_core']}, "
            f"rhf_runtime={counts['rhf_runtime']}, "
            f"http={counts['http']}, "
            f"websocket={counts['websocket']}, "
            f"upload={counts['upload']}, "
            f"navigate={counts['navigate']}, "
            f"table={counts['table']}, "
            f"modal={counts['modal']}, "
            f"conditional_render={counts['conditional_render']}, "
            f"array_map_render={counts['array_map_render']}"
        )
        lines.append("")

    txt_path.write_text("\n".join(lines), encoding="utf-8")


def write_json(summary: dict, json_path: Path):
    payload = {
        "configs": summary["configs"],
        "test_files": summary["test_files"],
        "websocket_files": summary["websocket_files"],
        "rows": [
            {
                "rel": row["rel"],
                "file_type": row["file_type"],
                "line_count": row["line_count"],
                "has_apparent_test": row["has_apparent_test"],
                "buckets": row["buckets"],
                "reasons": row["reasons"],
                "scores": row["scores"],
                "counts": row["counts"],
            }
            for row in summary["rows"]
        ],
        "counters": dict(summary["counters"]),
    }
    json_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")


def main():
    if len(sys.argv) < 7:
        print(
            "Uso: export-test-readiness.py "
            "<input-dir> <readiness-md> <plan-md> <commands-md> <map-txt> <readiness-json>"
        )
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    readiness_md = Path(sys.argv[2]).resolve()
    plan_md = Path(sys.argv[3]).resolve()
    commands_md = Path(sys.argv[4]).resolve()
    map_txt = Path(sys.argv[5]).resolve()
    readiness_json = Path(sys.argv[6]).resolve()

    if not input_dir.is_dir():
        print(f"Diretório inválido: {input_dir}")
        sys.exit(1)

    summary = scan(input_dir)

    readiness_md.parent.mkdir(parents=True, exist_ok=True)
    write_markdown(summary, readiness_md, plan_md, commands_md)
    write_text_map(summary, map_txt)
    write_json(summary, readiness_json)

    print(f"Test readiness gerado em: {readiness_md}")
    print(f"Test plan gerado em: {plan_md}")
    print(f"Test commands gerado em: {commands_md}")
    print(f"Test map gerado em: {map_txt}")
    print(f"Test readiness json gerado em: {readiness_json}")


if __name__ == "__main__":
    main()