#!/usr/bin/env python3
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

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

COMPONENT_DEF_PATTERNS = [
    re.compile(r"export\s+default\s+function\s+([A-Z][A-Za-z0-9_]*)"),
    re.compile(r"export\s+function\s+([A-Z][A-Za-z0-9_]*)"),
    re.compile(r"function\s+([A-Z][A-Za-z0-9_]*)\s*\("),
    re.compile(r"export\s+const\s+([A-Z][A-Za-z0-9_]*)\s*="),
    re.compile(r"const\s+([A-Z][A-Za-z0-9_]*)\s*[:=]"),
]

DEFAULT_EXPORT_PATTERNS = [
    re.compile(r"export\s+default\s+function\s+([A-Z][A-Za-z0-9_]*)"),
    re.compile(r"export\s+default\s+([A-Z][A-Za-z0-9_]*)"),
]

JSX_USAGE_PATTERN = re.compile(r"<([A-Z][A-Za-z0-9_.]*)\b")

PAGE_MAX_CHILDREN_PER_NODE = 80
PAGE_MAX_DEPTH = 12
PAGE_MAX_ROOTS_TO_RENDER = 400
PAGE_MAX_COMPONENTS_FOR_TREE = 2500

PROJECT_MAX_CHILDREN_PER_NODE = 25
PROJECT_MAX_DEPTH = 6
PROJECT_MAX_ROOTS_TO_RENDER = 120
PROJECT_MAX_COMPONENTS_FOR_TREE = 900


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


def normalize_jsx_tag(tag: str) -> str:
    return tag.split(".")[0].strip()


def extract_component_definitions(text: str) -> List[str]:
    names = set()
    for pattern in COMPONENT_DEF_PATTERNS:
        for match in pattern.finditer(text):
            name = match.group(1)
            if name:
                names.add(name)
    return sorted(names)


def extract_default_export_name(text: str) -> Optional[str]:
    for pattern in DEFAULT_EXPORT_PATTERNS:
        match = pattern.search(text)
        if match:
            return match.group(1)
    return None


def extract_jsx_tags(text: str) -> List[str]:
    found = []
    for raw in JSX_USAGE_PATTERN.findall(text):
        normalized = normalize_jsx_tag(raw)
        if normalized:
            found.append(normalized)
    return found


def discover_components(files: List[Path]) -> Tuple[Dict[Path, List[str]], Set[str], Dict[Path, Optional[str]]]:
    components_by_file: Dict[Path, List[str]] = {}
    all_component_names: Set[str] = set()
    primary_component_by_file: Dict[Path, Optional[str]] = {}

    for file_path in files:
        text = read_text(file_path)
        names = extract_component_definitions(text)
        default_export = extract_default_export_name(text)

        if names:
            components_by_file[file_path] = names
            all_component_names.update(names)

            if default_export and default_export in names:
                primary_component_by_file[file_path] = default_export
            else:
                primary_component_by_file[file_path] = names[0]
        else:
            primary_component_by_file[file_path] = None

    return components_by_file, all_component_names, primary_component_by_file


def analyze_file_usage(
    files: List[Path],
    all_component_names: Set[str],
) -> Tuple[Dict[Path, Counter], Dict[Path, Set[str]]]:
    usage_counter_by_file: Dict[Path, Counter] = {}
    used_local_components_by_file: Dict[Path, Set[str]] = {}

    for file_path in files:
        text = read_text(file_path)
        tags = [normalize_jsx_tag(tag) for tag in JSX_USAGE_PATTERN.findall(text)]
        filtered = [tag for tag in tags if tag in all_component_names]
        usage_counter = Counter(filtered)
        usage_counter_by_file[file_path] = usage_counter
        used_local_components_by_file[file_path] = set(filtered)

    return usage_counter_by_file, used_local_components_by_file


def build_tree(
    files: List[Path],
    components_by_file: Dict[Path, List[str]],
    all_component_names: Set[str],
    primary_component_by_file: Dict[Path, Optional[str]],
    max_children_per_node: int,
) -> Tuple[Dict[str, Set[str]], Counter, Counter]:
    tree: Dict[str, Set[str]] = defaultdict(set)
    inbound_counter = Counter()
    outbound_counter = Counter()

    usage_counter_by_file, used_local_components_by_file = analyze_file_usage(files, all_component_names)

    for file_path, component_names in components_by_file.items():
        primary_component = primary_component_by_file.get(file_path)
        usage_counter = usage_counter_by_file.get(file_path, Counter())
        used_tags = used_local_components_by_file.get(file_path, set())

        if not used_tags:
            continue

        # Estratégia:
        # 1) O componente principal do arquivo recebe as dependências JSX do arquivo.
        # 2) Componentes secundários ficam registrados no catálogo, mas só recebem filhos
        #    se forem explicitamente utilizados localmente e houver evidência mínima.
        #
        # Isso evita o problema atual de espalhar o mesmo conjunto de filhos para
        # todos os componentes do arquivo sem critério.
        candidate_children = sorted(used_tags)[:max_children_per_node]

        if primary_component:
            for child in candidate_children:
                if child != primary_component:
                    if child not in tree[primary_component]:
                        tree[primary_component].add(child)
                        inbound_counter[child] += 1
                        outbound_counter[primary_component] += 1

        # Se o arquivo declara múltiplos componentes, criamos uma relação leve entre
        # o componente principal e os componentes secundários do próprio arquivo,
        # para indicar composição local sem exagerar na inferência.
        if primary_component and len(component_names) > 1:
            for secondary in component_names:
                if secondary == primary_component:
                    continue
                if secondary not in tree[primary_component]:
                    tree[primary_component].add(secondary)
                    inbound_counter[secondary] += 1
                    outbound_counter[primary_component] += 1

        # Se um componente secundário também aparece como tag local no mesmo arquivo,
        # consideramos esse secundário como nó ativo e replicamos apenas os filhos mais
        # frequentes do arquivo, de forma mais conservadora.
        if len(component_names) > 1:
            ranked_children = [
                name
                for name, _qty in usage_counter.most_common(max_children_per_node)
                if name in used_tags
            ]
            for secondary in component_names:
                if secondary == primary_component:
                    continue
                if secondary not in used_tags:
                    continue
                for child in ranked_children[: max(3, min(10, max_children_per_node))]:
                    if child == secondary:
                        continue
                    if child not in tree[secondary]:
                        tree[secondary].add(child)
                        inbound_counter[child] += 1
                        outbound_counter[secondary] += 1

    return tree, inbound_counter, outbound_counter


def append_tree(
    lines: List[str],
    tree: Dict[str, Set[str]],
    root_nodes: List[str],
    max_depth: int,
    max_children_per_node: int,
    max_roots_to_render: int,
):
    expanded_nodes = set()

    def walk(node: str, depth: int, trail: Set[str]):
        indent = "  " * depth
        lines.append(f"{indent}- {node}")

        if node in trail:
            lines.append(f"{indent}  [ciclo detectado]")
            return

        if depth >= max_depth:
            children_count = len(tree.get(node, []))
            if children_count:
                lines.append(f"{indent}  [... profundidade máxima atingida: {children_count} filhos possíveis]")
            return

        children = sorted(tree.get(node, []))
        if not children:
            return

        if node in expanded_nodes:
            lines.append(f"{indent}  [subárvore já expandida acima]")
            return

        expanded_nodes.add(node)
        for child in children[:max_children_per_node]:
            walk(child, depth + 1, trail | {node})

        if len(children) > max_children_per_node:
            lines.append(f"{indent}  [... {len(children) - max_children_per_node} filhos omitidos]")

    rendered_roots = 0
    for root in root_nodes:
        if rendered_roots >= max_roots_to_render:
            lines.append(f"... {len(root_nodes) - rendered_roots} raízes adicionais omitidas")
            break
        walk(root, 0, set())
        lines.append("")
        rendered_roots += 1


def get_limits(mode: str):
    if mode == "project":
        return {
            "max_children_per_node": PROJECT_MAX_CHILDREN_PER_NODE,
            "max_depth": PROJECT_MAX_DEPTH,
            "max_roots_to_render": PROJECT_MAX_ROOTS_TO_RENDER,
            "max_components_for_tree": PROJECT_MAX_COMPONENTS_FOR_TREE,
            "profile": "safe-project",
        }
    return {
        "max_children_per_node": PAGE_MAX_CHILDREN_PER_NODE,
        "max_depth": PAGE_MAX_DEPTH,
        "max_roots_to_render": PAGE_MAX_ROOTS_TO_RENDER,
        "max_components_for_tree": PAGE_MAX_COMPONENTS_FOR_TREE,
        "profile": "detailed-page",
    }


def main():
    if len(sys.argv) < 3:
        print("Uso: export-component-tree.py <input-dir> <output-file> [mode]")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_file = Path(sys.argv[2]).resolve()
    mode = sys.argv[3] if len(sys.argv) >= 4 else "page"
    if mode not in {"page", "project"}:
        mode = "page"

    if not input_dir.is_dir():
        print(f"Diretório inválido: {input_dir}")
        sys.exit(1)

    limits = get_limits(mode)
    files = collect_files(input_dir)

    components_by_file, all_component_names, primary_component_by_file = discover_components(files)
    tree, inbound_counter, outbound_counter = build_tree(
        files,
        components_by_file,
        all_component_names,
        primary_component_by_file,
        limits["max_children_per_node"],
    )

    child_nodes = set()
    for children in tree.values():
        child_nodes.update(children)

    root_nodes = sorted(all_component_names - child_nodes)
    if not root_nodes:
        root_nodes = sorted(all_component_names)

    multi_component_files = []
    for file_path, names in components_by_file.items():
        if len(names) > 1:
            multi_component_files.append((file_path.relative_to(input_dir).as_posix(), names))

    top_reused = sorted(inbound_counter.items(), key=lambda item: (-item[1], item[0]))
    top_hubs = sorted(outbound_counter.items(), key=lambda item: (-item[1], item[0]))

    lines: List[str] = []
    lines.append("COMPONENT TREE")
    lines.append(f"ROOT: {input_dir}")
    lines.append(f"MODE: {mode}")
    lines.append(f"PROFILE: {limits['profile']}")
    lines.append(f"TOTAL_FILES: {len(files)}")
    lines.append(f"TOTAL_COMPONENTS: {len(all_component_names)}")
    lines.append(f"TOTAL_ROOTS: {len(root_nodes)}")
    lines.append(f"MULTI_COMPONENT_FILES: {len(multi_component_files)}")
    lines.append("")

    lines.append("=== RESUMO ESTRUTURAL ===")
    lines.append("ROOT COMPONENTS:")
    if root_nodes:
        for name in root_nodes[:50]:
            lines.append(f"  - {name}")
        if len(root_nodes) > 50:
            lines.append(f"  ... {len(root_nodes) - 50} roots adicionais omitidos")
    else:
        lines.append("  - [nenhum root detectado]")
    lines.append("")

    lines.append("TOP COMPONENTES MAIS REUTILIZADOS (inbound):")
    if top_reused:
        for name, count in top_reused[:30]:
            lines.append(f"  - {name}: {count}")
    else:
        lines.append("  - [nenhum]")
    lines.append("")

    lines.append("TOP HUBS DE COMPOSIÇÃO (outbound):")
    if top_hubs:
        for name, count in top_hubs[:30]:
            lines.append(f"  - {name}: {count}")
    else:
        lines.append("  - [nenhum]")
    lines.append("")

    lines.append("ARQUIVOS COM MÚLTIPLOS COMPONENTES:")
    if multi_component_files:
        for rel, names in multi_component_files[:50]:
            lines.append(f"  - {rel}: {', '.join(names)}")
        if len(multi_component_files) > 50:
            lines.append(f"  ... {len(multi_component_files) - 50} arquivos adicionais omitidos")
    else:
        lines.append("  - [nenhum]")
    lines.append("")

    if len(all_component_names) > limits["max_components_for_tree"]:
        lines.append(
            "Árvore detalhada omitida: "
            f"{len(all_component_names)} componentes encontrados, acima do limite deste perfil "
            f"({limits['max_components_for_tree']})."
        )
        if mode == "project":
            lines.append("No modo project, o script prioriza estabilidade para não travar o MCP completo.")
        else:
            lines.append("No modo page, o script ainda mantém um limite alto, mas evita explosão em páginas excepcionalmente grandes.")
        lines.append("O arquivo segue com resumo estrutural e catálogo por arquivo.")
        lines.append("")
    else:
        lines.append("=== ÁRVORE ===")
        append_tree(
            lines,
            tree,
            root_nodes,
            limits["max_depth"],
            limits["max_children_per_node"],
            limits["max_roots_to_render"],
        )

    lines.append("=== COMPONENTES POR ARQUIVO ===")
    for file_path, names in sorted(components_by_file.items(), key=lambda x: str(x[0])):
        rel = file_path.relative_to(input_dir).as_posix()
        primary = primary_component_by_file.get(file_path)
        if primary:
            lines.append(f"{rel}: primary={primary} | components={', '.join(names)}")
        else:
            lines.append(f"{rel}: components={', '.join(names)}")

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text("\n".join(lines), encoding="utf-8")
    print(f"Component tree gerado em: {output_file}")


if __name__ == "__main__":
    main()