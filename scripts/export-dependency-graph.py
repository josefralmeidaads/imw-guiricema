#!/usr/bin/env python3
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Tuple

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

IMPORT_PATTERN = re.compile(
    r'^\s*import\s+(?:type\s+)?(?:.+?\s+from\s+)?["\']([^"\']+)["\']',
    re.MULTILINE,
)

SUPPORTED_INDEX_FILES = (
    "index.ts",
    "index.tsx",
    "index.js",
    "index.jsx",
)

SUPPORTED_FILE_SUFFIXES = (
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
)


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


def read_json(path: Path) -> Optional[dict]:
    if not path.exists() or not path.is_file():
        return None
    try:
        return json.loads(read_text(path))
    except Exception:
        return None


def discover_project_config(root: Path) -> Tuple[Optional[Path], Optional[dict]]:
    candidates = [
        root / "tsconfig.json",
        root / "jsconfig.json",
    ]
    for candidate in candidates:
        payload = read_json(candidate)
        if payload:
            return candidate, payload
    return None, None


def normalize_posix(path: Path) -> str:
    return path.as_posix()


def safe_relative(path: Path, root: Path) -> str:
    try:
        return path.relative_to(root).as_posix()
    except Exception:
        return path.as_posix()


def unique_preserve_order(values: List[Path]) -> List[Path]:
    seen = set()
    out = []
    for value in values:
        resolved_key = str(value)
        if resolved_key in seen:
            continue
        seen.add(resolved_key)
        out.append(value)
    return out


def candidate_paths_from_base(candidate: Path) -> List[Path]:
    return unique_preserve_order(
        [
            candidate,
            Path(str(candidate) + ".ts"),
            Path(str(candidate) + ".tsx"),
            Path(str(candidate) + ".js"),
            Path(str(candidate) + ".jsx"),
            candidate / "index.ts",
            candidate / "index.tsx",
            candidate / "index.js",
            candidate / "index.jsx",
        ]
    )


def first_existing_file(candidates: List[Path]) -> Optional[Path]:
    for candidate in candidates:
        try:
            if candidate.exists() and candidate.is_file():
                return candidate.resolve()
        except Exception:
            continue
    return None


def resolve_relative_import(base_file: Path, import_path: str) -> Optional[Path]:
    if not import_path.startswith("."):
        return None
    base_dir = base_file.parent
    candidate = (base_dir / import_path).resolve()
    return first_existing_file(candidate_paths_from_base(candidate))


def normalize_path_pattern(pattern: str) -> str:
    return pattern.strip()


def build_alias_mappings(config_path: Path, config_payload: dict) -> Tuple[Optional[Path], Dict[str, List[Path]]]:
    compiler_options = config_payload.get("compilerOptions") or {}
    base_url_raw = compiler_options.get("baseUrl")
    config_dir = config_path.parent

    if base_url_raw:
        base_dir = (config_dir / base_url_raw).resolve()
    else:
        base_dir = config_dir.resolve()

    paths = compiler_options.get("paths") or {}
    alias_map: Dict[str, List[Path]] = {}

    for alias_key, raw_targets in paths.items():
        if isinstance(raw_targets, str):
            raw_targets = [raw_targets]
        if not isinstance(raw_targets, list):
            continue

        cleaned_key = normalize_path_pattern(alias_key)
        target_dirs: List[Path] = []
        for raw_target in raw_targets:
            if not isinstance(raw_target, str):
                continue
            clean_target = normalize_path_pattern(raw_target)
            target_dirs.append((base_dir / clean_target).resolve())

        if target_dirs:
            alias_map[cleaned_key] = target_dirs

    return base_dir, alias_map


def split_alias_pattern(pattern: str) -> Tuple[str, bool]:
    if "*" in pattern:
        prefix = pattern.split("*", 1)[0]
        return prefix, True
    return pattern, False


def apply_alias_pattern(alias_key: str, alias_targets: List[Path], import_path: str) -> List[Path]:
    prefix, has_wildcard = split_alias_pattern(alias_key)
    if has_wildcard:
        if not import_path.startswith(prefix):
            return []
        suffix = import_path[len(prefix):]
        results = []
        for target in alias_targets:
            target_str = str(target)
            if "*" in target_str:
                resolved = Path(target_str.replace("*", suffix))
            else:
                resolved = target / suffix
            results.append(resolved)
        return results

    if import_path != alias_key:
        return []

    results = []
    for target in alias_targets:
        target_str = str(target)
        if "*" in target_str:
            resolved = Path(target_str.replace("*", ""))
        else:
            resolved = target
        results.append(resolved)
    return results


def resolve_alias_import(
    import_path: str,
    alias_map: Dict[str, List[Path]],
) -> Tuple[Optional[Path], Optional[str]]:
    if not alias_map:
        return None, None

    ordered_keys = sorted(alias_map.keys(), key=len, reverse=True)

    for alias_key in ordered_keys:
        raw_candidates = apply_alias_pattern(alias_key, alias_map[alias_key], import_path)
        if not raw_candidates:
            continue

        final_candidates: List[Path] = []
        for raw_candidate in raw_candidates:
            final_candidates.extend(candidate_paths_from_base(raw_candidate.resolve()))

        resolved = first_existing_file(final_candidates)
        if resolved:
            return resolved, alias_key

    return None, None


def resolve_base_url_import(import_path: str, base_dir: Optional[Path]) -> Optional[Path]:
    if not base_dir:
        return None
    if import_path.startswith("."):
        return None
    candidate = (base_dir / import_path).resolve()
    return first_existing_file(candidate_paths_from_base(candidate))


def classify_external_import(import_path: str) -> bool:
    if import_path.startswith("."):
        return False
    if import_path.startswith("/"):
        return False
    return True


def main():
    if len(sys.argv) < 3:
        print("Uso: export-dependency-graph.py <input-dir> <output-file>")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_file = Path(sys.argv[2]).resolve()

    if not input_dir.is_dir():
        print(f"Diretório inválido: {input_dir}")
        sys.exit(1)

    files = collect_files(input_dir)
    file_set = {f.resolve() for f in files}
    file_rel_map = {f.resolve(): safe_relative(f, input_dir) for f in files}

    config_path, config_payload = discover_project_config(input_dir)
    base_dir = None
    alias_map: Dict[str, List[Path]] = {}

    if config_path and config_payload:
        base_dir, alias_map = build_alias_mappings(config_path, config_payload)

    reverse_graph: Dict[str, List[str]] = defaultdict(list)
    external_imports = Counter()
    unresolved_aliases = Counter()
    unresolved_relative = Counter()
    unresolved_baseurl = Counter()
    resolved_by_kind = Counter()
    total_imports = 0
    files_with_local_deps = 0

    dependency_rows: Dict[str, List[dict]] = {}

    for file_path in files:
        text = read_text(file_path)
        imports = IMPORT_PATTERN.findall(text)
        rel_file = safe_relative(file_path, input_dir)
        rows = []

        for imp in imports:
            total_imports += 1
            item = {
                "raw": imp,
                "kind": None,
                "target_rel": None,
                "note": None,
            }

            resolved_relative = resolve_relative_import(file_path, imp)
            if resolved_relative and resolved_relative in file_set:
                rel_target = file_rel_map[resolved_relative]
                item["kind"] = "relative"
                item["target_rel"] = rel_target
                reverse_graph[rel_target].append(rel_file)
                resolved_by_kind["relative"] += 1
                rows.append(item)
                continue

            resolved_alias = None
            alias_key_used = None
            if alias_map:
                resolved_alias, alias_key_used = resolve_alias_import(imp, alias_map)

            if resolved_alias and resolved_alias in file_set:
                rel_target = file_rel_map[resolved_alias]
                item["kind"] = "alias"
                item["target_rel"] = rel_target
                item["note"] = alias_key_used
                reverse_graph[rel_target].append(rel_file)
                resolved_by_kind["alias"] += 1
                rows.append(item)
                continue

            resolved_base_url = resolve_base_url_import(imp, base_dir)
            if resolved_base_url and resolved_base_url in file_set:
                rel_target = file_rel_map[resolved_base_url]
                item["kind"] = "baseUrl"
                item["target_rel"] = rel_target
                reverse_graph[rel_target].append(rel_file)
                resolved_by_kind["baseUrl"] += 1
                rows.append(item)
                continue

            if imp.startswith("."):
                item["kind"] = "unresolved"
                item["note"] = "relative"
                unresolved_relative[imp] += 1
                rows.append(item)
                continue

            if alias_map:
                matched_alias_prefix = None
                for alias_key in sorted(alias_map.keys(), key=len, reverse=True):
                    alias_prefix, _ = split_alias_pattern(alias_key)
                    if imp == alias_key or imp.startswith(alias_prefix):
                        matched_alias_prefix = alias_key
                        break
                if matched_alias_prefix:
                    item["kind"] = "unresolved"
                    item["note"] = f"alias:{matched_alias_prefix}"
                    unresolved_aliases[imp] += 1
                    rows.append(item)
                    continue

            if base_dir and not imp.startswith("/"):
                item["kind"] = "unresolved"
                item["note"] = "baseUrl"
                unresolved_baseurl[imp] += 1
                rows.append(item)
                continue

            if classify_external_import(imp):
                item["kind"] = "external"
                external_imports[imp] += 1
                resolved_by_kind["external"] += 1
                rows.append(item)
                continue

            item["kind"] = "unresolved"
            item["note"] = "unknown"
            rows.append(item)

        local_dep_count = sum(1 for row in rows if row["kind"] in {"relative", "alias", "baseUrl"})
        if local_dep_count > 0:
            files_with_local_deps += 1

        dependency_rows[rel_file] = rows

    source_count_map = Counter()
    for target_rel, source_list in reverse_graph.items():
        for source in source_list:
            source_count_map[source] += 1

    target_count_map = Counter()
    for source_rel, rows in dependency_rows.items():
        for row in rows:
            if row["kind"] in {"relative", "alias", "baseUrl"} and row["target_rel"]:
                target_count_map[row["target_rel"]] += 1

    orphan_files = []
    for rel_file in sorted(dependency_rows.keys()):
        outgoing_local = any(
            row["kind"] in {"relative", "alias", "baseUrl"}
            for row in dependency_rows[rel_file]
        )
        incoming_local = rel_file in reverse_graph
        if not outgoing_local and not incoming_local:
            orphan_files.append(rel_file)

    lines = []
    lines.append("DEPENDENCY GRAPH")
    lines.append(f"ROOT: {input_dir}")
    lines.append(f"TOTAL_FILES: {len(files)}")
    lines.append(f"TOTAL_IMPORTS: {total_imports}")
    lines.append(f"FILES_WITH_LOCAL_DEPS: {files_with_local_deps}")
    lines.append("")

    lines.append("=== CONFIGURAÇÃO ===")
    if config_path:
        lines.append(f"CONFIG_FILE: {config_path}")
        lines.append(f"BASE_DIR: {base_dir if base_dir else '[não definido]'}")
    else:
        lines.append("CONFIG_FILE: [nenhum tsconfig/jsconfig detectado]")
        lines.append("BASE_DIR: [não definido]")
    lines.append("")

    lines.append("=== ALIASES DETECTADOS ===")
    if alias_map:
        for alias_key, targets in sorted(alias_map.items()):
            lines.append(f"ALIAS: {alias_key}")
            for target in targets:
                lines.append(f"  -> {normalize_posix(target)}")
            lines.append("")
    else:
        lines.append("[nenhum alias detectado]")
        lines.append("")

    lines.append("=== RESUMO DE RESOLUÇÃO ===")
    lines.append(f"resolved_relative: {resolved_by_kind['relative']}")
    lines.append(f"resolved_alias: {resolved_by_kind['alias']}")
    lines.append(f"resolved_baseUrl: {resolved_by_kind['baseUrl']}")
    lines.append(f"external_imports: {resolved_by_kind['external']}")
    lines.append(f"unresolved_relative: {sum(unresolved_relative.values())}")
    lines.append(f"unresolved_alias: {sum(unresolved_aliases.values())}")
    lines.append(f"unresolved_baseUrl: {sum(unresolved_baseurl.values())}")
    lines.append("")

    lines.append("=== DEPENDÊNCIAS POR ARQUIVO ===")
    for rel_file in sorted(dependency_rows.keys()):
        lines.append(f"FILE: {rel_file}")
        rows = dependency_rows[rel_file]
        if not rows:
            lines.append("  -> [sem imports detectados]")
            lines.append("")
            continue

        had_any_local = False
        for row in rows:
            kind = row["kind"]
            raw = row["raw"]
            target_rel = row["target_rel"]
            note = row["note"]

            if kind in {"relative", "alias", "baseUrl"} and target_rel:
                label = kind
                if note and kind == "alias":
                    lines.append(f"  -> [{label}] {target_rel} ({raw} | {note})")
                else:
                    lines.append(f"  -> [{label}] {target_rel} ({raw})")
                had_any_local = True
            elif kind == "external":
                lines.append(f"  -> [external] {raw}")
            elif kind == "unresolved":
                if note:
                    lines.append(f"  -> [não resolvido:{note}] {raw}")
                else:
                    lines.append(f"  -> [não resolvido] {raw}")

        if not had_any_local:
            lines.append("  -> [sem dependências locais resolvidas]")
        lines.append("")

    lines.append("=== DEPENDÊNCIAS REVERSAS ===")
    if reverse_graph:
        for target, sources in sorted(reverse_graph.items()):
            lines.append(f"TARGET: {target}")
            for source in sorted(set(sources)):
                lines.append(f"  <- {source}")
            lines.append("")
    else:
        lines.append("[nenhuma dependência reversa local detectada]")
        lines.append("")

    lines.append("=== IMPORTS EXTERNOS MAIS USADOS ===")
    if external_imports:
        for package_name, count in external_imports.most_common(50):
            lines.append(f"{count:04d}x  {package_name}")
    else:
        lines.append("[nenhum import externo detectado]")
    lines.append("")

    lines.append("=== ALIASES NÃO RESOLVIDOS ===")
    if unresolved_aliases:
        for import_name, count in unresolved_aliases.most_common(50):
            lines.append(f"{count:04d}x  {import_name}")
    else:
        lines.append("[nenhum alias não resolvido]")
    lines.append("")

    lines.append("=== IMPORTS RELATIVOS NÃO RESOLVIDOS ===")
    if unresolved_relative:
        for import_name, count in unresolved_relative.most_common(50):
            lines.append(f"{count:04d}x  {import_name}")
    else:
        lines.append("[nenhum import relativo não resolvido]")
    lines.append("")

    lines.append("=== IMPORTS BASEURL NÃO RESOLVIDOS ===")
    if unresolved_baseurl:
        for import_name, count in unresolved_baseurl.most_common(50):
            lines.append(f"{count:04d}x  {import_name}")
    else:
        lines.append("[nenhum import baseUrl não resolvido]")
    lines.append("")

    lines.append("=== ARQUIVOS ÓRFÃOS ===")
    if orphan_files:
        for rel_file in orphan_files:
            lines.append(rel_file)
    else:
        lines.append("[nenhum arquivo órfão detectado]")
    lines.append("")

    lines.append("=== TOP ARQUIVOS QUE MAIS IMPORTAM MÓDULOS LOCAIS ===")
    top_sources = sorted(
        source_count_map.items(),
        key=lambda item: (-item[1], item[0]),
    )
    if top_sources:
        for rel_file, count in top_sources[:50]:
            lines.append(f"{count:04d}x  {rel_file}")
    else:
        lines.append("[nenhum arquivo com imports locais resolvidos]")
    lines.append("")

    lines.append("=== TOP ARQUIVOS MAIS IMPORTADOS LOCALMENTE ===")
    top_targets = sorted(
        target_count_map.items(),
        key=lambda item: (-item[1], item[0]),
    )
    if top_targets:
        for rel_file, count in top_targets[:50]:
            lines.append(f"{count:04d}x  {rel_file}")
    else:
        lines.append("[nenhum arquivo importado localmente]")
    lines.append("")

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text("\n".join(lines), encoding="utf-8")
    print(f"Dependency graph gerado em: {output_file}")


if __name__ == "__main__":
    main()