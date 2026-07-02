#!/usr/bin/env python3
import re
import sys
from pathlib import Path
from typing import Dict, List, Tuple


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except Exception:
        try:
            return path.read_text(encoding="latin-1")
        except Exception:
            return ""


def extract_simple_value(text: str, key: str) -> str:
    pattern = re.compile(rf"^{re.escape(key)}:\s*(.+)$", re.MULTILINE)
    match = pattern.search(text)
    return match.group(1).strip() if match else "[não encontrado]"


def extract_lines_after_header(text: str, header: str, stop_prefixes: Tuple[str, ...] = ("===",)) -> List[str]:
    lines = text.splitlines()
    out = []
    capture = False

    for line in lines:
        if line.strip() == header.strip():
            capture = True
            continue

        if capture:
            if any(line.startswith(prefix) for prefix in stop_prefixes):
                break
            out.append(line)

    while out and not out[0].strip():
        out.pop(0)
    while out and not out[-1].strip():
        out.pop()

    return out


def extract_ranked_block(text: str, header: str, item_prefix_pattern: str = r"^\d{2}\.\s") -> List[str]:
    lines = text.splitlines()
    out = []
    capture = False
    item_re = re.compile(item_prefix_pattern)

    for line in lines:
        if line.strip() == header.strip():
            capture = True
            continue

        if capture:
            if line.startswith("===") and out:
                break
            if line.startswith("===") and not out:
                break
            out.append(line)

    while out and not out[0].strip():
        out.pop(0)
    while out and not out[-1].strip():
        out.pop()

    return out


def extract_bullet_block(text: str, header: str) -> List[str]:
    lines = text.splitlines()
    out = []
    capture = False

    for line in lines:
        if line.strip() == header.strip():
            capture = True
            continue

        if capture:
            if line.startswith("==="):
                break
            out.append(line)

    while out and not out[0].strip():
        out.pop(0)
    while out and not out[-1].strip():
        out.pop()

    return out


def parse_top_hotspots(hotspots_text: str, limit: int = 10) -> List[Dict[str, str]]:
    block = extract_ranked_block(hotspots_text, "=== TOP 30 CRÍTICOS ===")
    items = []
    current = None

    for line in block:
        if re.match(r"^\d{2}\.\s", line):
            if current:
                items.append(current)
            current = {"file": line.split(". ", 1)[1].strip()}
        elif current is not None:
            stripped = line.strip()
            if stripped.startswith("score:"):
                current["score"] = stripped.split(":", 1)[1].strip()
            elif stripped.startswith("profiles:"):
                current["profiles"] = stripped.split(":", 1)[1].strip()
            elif stripped.startswith("reasons:"):
                current["reasons"] = stripped.split(":", 1)[1].strip()

    if current:
        items.append(current)

    return items[:limit]


def parse_top_render(render_text: str, limit: int = 10) -> List[Dict[str, str]]:
    block = extract_ranked_block(render_text, "=== TOP 30 MAIOR RISCO DE RENDER ===")
    items = []
    current = None

    for line in block:
        if re.match(r"^\d{2}\.\s", line):
            if current:
                items.append(current)
            current = {"file": line.split(". ", 1)[1].strip()}
        elif current is not None:
            stripped = line.strip()
            if stripped.startswith("render_score:"):
                current["score"] = stripped.split(":", 1)[1].strip()
            elif stripped.startswith("render_profile:"):
                current["profile"] = stripped.split(":", 1)[1].strip()
            elif stripped.startswith("reasons:"):
                current["reasons"] = stripped.split(":", 1)[1].strip()

    if current:
        items.append(current)

    return items[:limit]


def parse_dependency_sections(dep_text: str, limit: int = 10) -> Tuple[List[str], List[str], List[str]]:
    top_importers = extract_bullet_like_counts(dep_text, "=== TOP ARQUIVOS QUE MAIS IMPORTAM MÓDULOS LOCAIS ===", limit)
    top_imported = extract_bullet_like_counts(dep_text, "=== TOP ARQUIVOS MAIS IMPORTADOS LOCALMENTE ===", limit)
    unresolved_aliases = extract_bullet_like_counts(dep_text, "=== ALIASES NÃO RESOLVIDOS ===", limit)
    return top_importers, top_imported, unresolved_aliases


def extract_bullet_like_counts(text: str, header: str, limit: int = 10) -> List[str]:
    block = extract_bullet_block(text, header)
    results = []
    for line in block:
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("["):
            continue
        results.append(stripped)
        if len(results) >= limit:
            break
    return results


def parse_component_tree_sections(component_tree_text: str, limit: int = 10) -> Tuple[List[str], List[str], List[str]]:
    roots = extract_named_list(component_tree_text, "ROOT COMPONENTS:", limit)
    reused = extract_named_list(component_tree_text, "TOP COMPONENTES MAIS REUTILIZADOS (inbound):", limit)
    hubs = extract_named_list(component_tree_text, "TOP HUBS DE COMPOSIÇÃO (outbound):", limit)
    return roots, reused, hubs


def extract_named_list(text: str, header: str, limit: int = 10) -> List[str]:
    lines = text.splitlines()
    out = []
    capture = False

    for line in lines:
        if line.strip() == header.strip():
            capture = True
            continue

        if capture:
            if not line.strip():
                if out:
                    break
                continue
            if line.startswith("==="):
                break
            stripped = line.strip()
            if stripped.startswith("- "):
                out.append(stripped[2:])
            elif stripped.startswith("..."):
                out.append(stripped)
            else:
                out.append(stripped)
            if len(out) >= limit:
                break

    return out


def parse_test_readiness(test_map_text: str, limit: int = 10) -> List[Dict[str, str]]:
    block = extract_bullet_block(test_map_text, "=== TOP CRÍTICOS SEM TESTE APARENTE ===")
    items = []
    current = None

    for line in block:
        if not line.strip():
            continue

        if not line.startswith(" ") and not line.startswith("\t") and not line.startswith("["):
            if current:
                items.append(current)
            current = {"file": line.strip()}
        elif current is not None:
            stripped = line.strip()
            if stripped.startswith("risk:"):
                current["risk"] = stripped.split(":", 1)[1].strip()
            elif stripped.startswith("file_type:"):
                current["file_type"] = stripped.split(":", 1)[1].strip()
            elif stripped.startswith("buckets:"):
                current["buckets"] = stripped.split(":", 1)[1].strip()
            elif stripped.startswith("reasons:"):
                current["reasons"] = stripped.split(":", 1)[1].strip()

    if current:
        items.append(current)

    return items[:limit]


def safe_read(path: Path) -> str:
    return read_text(path) if path.exists() else ""


def main():
    if len(sys.argv) < 9:
        print(
            "Uso: export-project-overview.py "
            "<summary.txt> <hotspots.txt> <render-map.txt> <component-tree.txt> "
            "<dependency-graph.txt> <test-map.txt> <design-system-map.txt> <output.md>"
        )
        sys.exit(1)

    summary_path = Path(sys.argv[1]).resolve()
    hotspots_path = Path(sys.argv[2]).resolve()
    render_map_path = Path(sys.argv[3]).resolve()
    component_tree_path = Path(sys.argv[4]).resolve()
    dependency_graph_path = Path(sys.argv[5]).resolve()
    test_map_path = Path(sys.argv[6]).resolve()
    design_system_path = Path(sys.argv[7]).resolve()
    output_path = Path(sys.argv[8]).resolve()

    summary_text = safe_read(summary_path)
    hotspots_text = safe_read(hotspots_path)
    render_text = safe_read(render_map_path)
    component_tree_text = safe_read(component_tree_path)
    dependency_text = safe_read(dependency_graph_path)
    test_map_text = safe_read(test_map_path)
    design_system_text = safe_read(design_system_path)

    mode = extract_simple_value(summary_text, "Mode")
    project_root = extract_simple_value(summary_text, "Project root")
    target_abs = extract_simple_value(summary_text, "Target absolute")
    output_dir = extract_simple_value(summary_text, "Output dir")

    hotspots = parse_top_hotspots(hotspots_text, limit=10)
    render_risk = parse_top_render(render_text, limit=10)
    dep_importers, dep_imported, unresolved_aliases = parse_dependency_sections(dependency_text, limit=10)
    roots, reused_components, hub_components = parse_component_tree_sections(component_tree_text, limit=10)
    test_critical = parse_test_readiness(test_map_text, limit=10)

    design_signals = []
    if design_system_text:
        if "Tailwind" in design_system_text or "tailwind" in design_system_text:
            design_signals.append("Há sinais de uso de Tailwind/design tokens no export.")
        if "cva" in design_system_text.lower():
            design_signals.append("Há sinais de variantes/componentes com cva.")
        if "AlertDialog" in design_system_text or "Dialog" in design_system_text or "Sheet" in design_system_text:
            design_signals.append("Há sinais de primitives de UI para dialog/sheet/alert.")

    lines: List[str] = []
    lines.append("# Project Overview")
    lines.append("")
    lines.append("## Visão geral do export")
    lines.append("")
    lines.append(f"- **Modo:** {mode}")
    lines.append(f"- **Projeto raiz:** `{project_root}`")
    lines.append(f"- **Alvo absoluto:** `{target_abs}`")
    lines.append(f"- **Pasta de saída:** `{output_dir}`")
    lines.append("")

    lines.append("## Leitura executiva")
    lines.append("")
    lines.append("Este overview sintetiza os artefatos do MCP para acelerar a análise inicial do projeto ou da página exportada.")
    lines.append("A ideia é priorizar primeiro os arquivos com maior chance de concentrar complexidade de formulário, render, dependências, fluxo e ausência de testes.")
    lines.append("")

    lines.append("## Top hotspots")
    lines.append("")
    if hotspots:
        for item in hotspots:
            file_name = item.get("file", "[arquivo]")
            score = item.get("score", "?")
            profiles = item.get("profiles", "?")
            reasons = item.get("reasons", "[sem razões]")
            lines.append(f"- `{file_name}` — score **{score}** — perfis: {profiles} — {reasons}")
    else:
        lines.append("- Nenhum hotspot relevante encontrado.")
    lines.append("")

    lines.append("## Maior risco de render")
    lines.append("")
    if render_risk:
        for item in render_risk:
            file_name = item.get("file", "[arquivo]")
            score = item.get("score", "?")
            profile = item.get("profile", "?")
            reasons = item.get("reasons", "[sem razões]")
            lines.append(f"- `{file_name}` — render score **{score}** — profile: {profile} — {reasons}")
    else:
        lines.append("- Nenhum risco de render relevante encontrado.")
    lines.append("")

    lines.append("## Estrutura de componentes")
    lines.append("")
    lines.append("### Roots principais")
    lines.append("")
    if roots:
        for item in roots:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum root detectado.")
    lines.append("")

    lines.append("### Componentes mais reutilizados")
    lines.append("")
    if reused_components:
        for item in reused_components:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum componente reutilizado mapeado.")
    lines.append("")

    lines.append("### Hubs de composição")
    lines.append("")
    if hub_components:
        for item in hub_components:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum hub relevante encontrado.")
    lines.append("")

    lines.append("## Dependências")
    lines.append("")
    lines.append("### Arquivos que mais importam módulos locais")
    lines.append("")
    if dep_importers:
        for item in dep_importers:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum importador relevante encontrado.")
    lines.append("")

    lines.append("### Arquivos mais importados localmente")
    lines.append("")
    if dep_imported:
        for item in dep_imported:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum arquivo importado relevante encontrado.")
    lines.append("")

    lines.append("### Aliases não resolvidos")
    lines.append("")
    if unresolved_aliases:
        for item in unresolved_aliases:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum alias não resolvido detectado.")
    lines.append("")

    lines.append("## Testes: críticos sem teste aparente")
    lines.append("")
    if test_critical:
        for item in test_critical:
            file_name = item.get("file", "[arquivo]")
            risk = item.get("risk", "?")
            file_type = item.get("file_type", "?")
            buckets = item.get("buckets", "?")
            reasons = item.get("reasons", "[sem razões]")
            lines.append(
                f"- `{file_name}` — risk **{risk}** — tipo: {file_type} — buckets: {buckets} — {reasons}"
            )
    else:
        lines.append("- Nenhum arquivo crítico sem teste aparente encontrado.")
    lines.append("")

    lines.append("## Sinais de design system")
    lines.append("")
    if design_signals:
        for item in design_signals:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum sinal forte adicional foi inferido do design-system-map.")
    lines.append("")

    lines.append("## Ordem sugerida de leitura")
    lines.append("")
    lines.append("1. Começar pelos **top hotspots**.")
    lines.append("2. Cruzar os mesmos arquivos com o **render-map**.")
    lines.append("3. Verificar se esses arquivos também aparecem em **dependências** como hubs/importados.")
    lines.append("4. Checar se estão em **críticos sem teste aparente**.")
    lines.append("5. Só depois abrir o contexto bruto ou o `source/` dos arquivos campeões.")
    lines.append("")

    lines.append("## Leitura prática para o ChatGPT")
    lines.append("")
    lines.append("- Se o objetivo for **arquitetura**, priorizar dependency-graph + component-tree.")
    lines.append("- Se o objetivo for **performance/render**, priorizar hotspots + render-map.")
    lines.append("- Se o objetivo for **qualidade/segurança de entrega**, priorizar test-map + hotspots.")
    lines.append("- Se o objetivo for **página específica**, usar este overview como triagem e depois abrir os arquivos reais do `source/`.")
    lines.append("")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"Project overview gerado em: {output_path}")


if __name__ == "__main__":
    main()