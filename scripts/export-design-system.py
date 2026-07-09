#!/usr/bin/env python3
import html
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Set

ALLOWED_EXTENSIONS = {
    ".ts", ".tsx", ".js", ".jsx", ".json", ".css", ".scss", ".sass", ".md"
}
IGNORED_DIRS = {
    "node_modules", "dist", "build", "coverage", ".git", ".next", ".turbo", ".chatgpt-context",
}

DESIGN_COMPONENT_HINTS = {
    "Button", "Input", "Textarea", "Select", "Checkbox", "RadioGroup", "Switch", "Label",
    "Card", "Badge", "Dialog", "Drawer", "Popover", "Tooltip", "Tabs", "Accordion", "Avatar",
    "Sheet", "Alert", "AlertDialog", "Table", "Skeleton", "Separator", "Form", "Command",
    "Combobox", "Calendar", "DropdownMenu", "Menubar", "NavigationMenu", "ScrollArea", "Sonner",
    "Carousel", "Breadcrumb", "Pagination",
}

TAILWIND_TOKEN_PREFIXES = (
    "bg-", "text-", "border-", "ring-", "fill-", "stroke-", "shadow-", "rounded-",
    "p-", "px-", "py-", "pt-", "pr-", "pb-", "pl-", "m-", "mx-", "my-", "mt-", "mr-", "mb-", "ml-",
    "gap-", "space-x-", "space-y-", "w-", "h-", "min-w-", "min-h-", "max-w-", "max-h-",
    "font-", "leading-", "tracking-", "grid-", "col-", "row-", "flex", "items-", "justify-",
    "place-", "content-", "self-", "z-", "top-", "right-", "bottom-", "left-", "inset-",
    "overflow-", "object-", "aspect-", "opacity-", "cursor-", "transition", "duration-", "ease-",
    "animate-", "backdrop-", "from-", "via-", "to-"
)
BASE_UTILITY_TOKENS = {
    "flex", "grid", "hidden", "block", "inline-flex", "inline-block", "inline", "container",
    "relative", "absolute", "fixed", "sticky", "sr-only", "truncate", "uppercase", "lowercase",
    "capitalize", "antialiased", "underline", "italic", "select-none", "pointer-events-none"
}
VARIANT_KEYS = {"variant", "size", "intent", "tone", "color", "appearance", "state", "mode"}
STATE_PREFIXES = (
    "hover:", "focus:", "focus-visible:", "active:", "disabled:", "data-[state=", "aria-", "open:",
    "dark:", "group-hover:", "peer-focus:", "sm:", "md:", "lg:", "xl:", "2xl:"
)

CLASSNAME_ATTR_RE = re.compile(r'(?:className|class)\s*=\s*(?:"([^"]+)"|\'([^\']+)\'|\{`([^`]+)`\})', re.MULTILINE)
CN_CALL_RE = re.compile(r'\b(?:cn|clsx|classnames)\s*\((.*?)\)', re.DOTALL)
CVA_RE = re.compile(r'\bcva\s*\((.*?)\)', re.DOTALL)
CSS_VAR_RE = re.compile(r'(--[A-Za-z0-9_-]+)\s*:\s*([^;}{]+)')
CLASS_TOKEN_RE = re.compile(r'(?<![\w-])([a-z0-9_:\-\[\]/%.]+)')
COMPONENT_DEF_RE = re.compile(
    r'export\s+default\s+function\s+([A-Z][A-Za-z0-9_]*)|'
    r'export\s+function\s+([A-Z][A-Za-z0-9_]*)|'
    r'function\s+([A-Z][A-Za-z0-9_]*)\s*\(|'
    r'export\s+const\s+([A-Z][A-Za-z0-9_]*)\s*=|'
    r'const\s+([A-Z][A-Za-z0-9_]*)\s*[:=]'
)
IMPORT_RE = re.compile(r'^\s*import\s+(.+?)\s+from\s+["\']([^"\']+)["\']', re.MULTILINE)
PROP_KEY_RE = re.compile(r'\b([a-zA-Z_][A-Za-z0-9_]*)\s*=\s*(?:"[^"]*"|\'[^\']*\'|\{[^}]*\})')
TAILWIND_CONTENT_RE = re.compile(r'content\s*:\s*\[(.*?)\]', re.DOTALL)
TAILWIND_PLUGIN_RE = re.compile(r'plugins\s*:\s*\[(.*?)\]', re.DOTALL)
DARK_MODE_CONFIG_RE = re.compile(r'darkMode\s*:\s*(\[[^\]]*\]|["\'][^"\']*["\'])')
CSS_VAR_REF_RE = re.compile(r'var\(--')
COLOR_VALUE_ENTRY_RE = re.compile(r'([A-Za-z0-9_-]+)\s*:\s*(\'[^\']*\'|"[^"]*")')
# Classe Tailwind com cor neutra literal (paleta padrão), sem prefixo dark: —
# candidata a "não reage ao tema" se não houver par dark:{mesma-propriedade}-
# no mesmo agrupamento de classes. É o padrão de bug encontrado em
# apps/admin (tokens hex fixos em vez de CSS variables ligadas a `.dark`).
HARDCODED_NEUTRAL_RE = re.compile(
    r'(?<!dark:)\b(bg|text|border|ring|fill|stroke|divide|from|via|to|placeholder|accent|outline|decoration)-'
    r'(white|black|gray-\d{2,3}|zinc-\d{2,3}|neutral-\d{2,3}|slate-\d{2,3}|stone-\d{2,3})\b'
)
CVA_VARIANTS_RE = re.compile(r'variants\s*:\s*\{(.*?)\}\s*(?:,\s*defaultVariants|\))', re.DOTALL)
CVA_DEFAULTS_RE = re.compile(r'defaultVariants\s*:\s*\{(.*?)\}', re.DOTALL)
OBJECT_KEY_RE = re.compile(r'([A-Za-z0-9_-]+)\s*:')
UI_IMPORT_COMPONENT_RE = re.compile(r'\b([A-Z][A-Za-z0-9_]*)\b')
JSX_TAG_RE = re.compile(r'<([A-Z][A-Za-z0-9_.]*)\b')
DATA_VARIANT_ATTR_RE = re.compile(r'data-[a-zA-Z0-9_-]+\s*=')
TAILWIND_THEME_SECTION_RE = re.compile(r'(colors|spacing|borderRadius|fontFamily|boxShadow|screens|fontSize|keyframes|animation)\s*:\s*\{', re.DOTALL)
COMPONENT_VARIANT_DECL_RE = re.compile(r'\b(?:const|let|var)\s+([A-Z][A-Za-z0-9_]*)\w*Variants?\s*=')
JSX_COMPONENT_OPEN_RE = re.compile(r'<([A-Z][A-Za-z0-9_.]*)\b([^>]*)>', re.DOTALL)
TAILWIND_SIMPLE_OBJECT_RE = re.compile(r'(colors|spacing|borderRadius|fontFamily|boxShadow|screens|fontSize|animation)\s*:\s*\{(.*?)\n\s*\}', re.DOTALL)


def should_include(path: Path) -> bool:
    if any(part in IGNORED_DIRS for part in path.parts):
        return False
    return path.suffix in ALLOWED_EXTENSIONS


def collect_files(root: Path):
    return sorted([p for p in root.rglob('*') if p.is_file() and should_include(p)], key=lambda p: str(p))


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding='utf-8')
    except UnicodeDecodeError:
        return path.read_text(encoding='latin-1', errors='replace')
    except Exception:
        return ''


def normalize_ws(text: str) -> str:
    return re.sub(r'\s+', ' ', text).strip()


def is_tailwind_token(token: str) -> bool:
    return token.startswith(TAILWIND_TOKEN_PREFIXES) or token in BASE_UTILITY_TOKENS


def extract_class_chunks(text: str):
    chunks = []
    for groups in CLASSNAME_ATTR_RE.findall(text):
        chunk = next((g for g in groups if g), '')
        if chunk:
            chunks.append(chunk)
    for match in CN_CALL_RE.findall(text):
        chunks.append(match)
    for match in CVA_RE.findall(text):
        chunks.append(match)
    return chunks


def extract_tailwind_tokens(text: str):
    tokens = []
    for chunk in extract_class_chunks(text):
        for token in CLASS_TOKEN_RE.findall(chunk):
            token = token.strip("'`{}$,)")
            if not token or token in {"true", "false", "undefined", "null"}:
                continue
            if is_tailwind_token(token):
                tokens.append(token)
    return tokens


def classify_token(token: str) -> str:
    if token.startswith(("bg-", "from-", "via-", "to-", "fill-", "stroke-", "backdrop-")):
        return "colors/background"
    if token.startswith(("text-", "font-", "leading-", "tracking-")) or token in {"uppercase", "lowercase", "capitalize", "italic", "underline"}:
        return "typography"
    if token.startswith(("border-", "ring-")):
        return "borders/rings"
    if token.startswith(("rounded-",)):
        return "radius"
    if token.startswith(("shadow-",)):
        return "shadows"
    if token.startswith(("p-", "px-", "py-", "pt-", "pr-", "pb-", "pl-", "m-", "mx-", "my-", "mt-", "mr-", "mb-", "ml-", "gap-", "space-x-", "space-y-")):
        return "spacing"
    if token.startswith(("w-", "h-", "min-w-", "min-h-", "max-w-", "max-h-", "aspect-")):
        return "sizing"
    if token.startswith(("grid-", "col-", "row-", "items-", "justify-", "place-", "content-", "self-", "z-", "top-", "right-", "bottom-", "left-", "inset-", "overflow-", "object-")) or token in BASE_UTILITY_TOKENS:
        return "layout"
    if token.startswith(("transition", "duration-", "ease-", "animate-", "opacity-", "cursor-")):
        return "motion/interaction"
    return "other"


def extract_css_vars(text: str):
    return CSS_VAR_RE.findall(text)


def discover_components(text: str):
    names = set()
    for match in COMPONENT_DEF_RE.finditer(text):
        for group in match.groups():
            if group:
                names.add(group)
    return sorted(names)


def extract_variant_prop_usage(text: str):
    counter = Counter()
    for key in PROP_KEY_RE.findall(text):
        if key in VARIANT_KEYS:
            counter[key] += 1
    return counter


def extract_imports(text: str):
    return IMPORT_RE.findall(text)


def parse_ui_import_components(import_clause: str) -> List[str]:
    named = re.search(r'\{(.*?)\}', import_clause, re.DOTALL)
    if not named:
        return []
    body = named.group(1)
    out = []
    for part in body.split(','):
        clean = part.strip()
        if not clean:
            continue
        clean = clean.split(' as ')[0].strip()
        if UI_IMPORT_COMPONENT_RE.fullmatch(clean):
            out.append(clean)
    return out


def parse_cva_details(text: str) -> List[Dict[str, object]]:
    details = []
    for match in CVA_RE.finditer(text):
        block = match.group(1)
        variants_match = CVA_VARIANTS_RE.search(block)
        defaults_match = CVA_DEFAULTS_RE.search(block)
        variant_groups = []
        default_variants = []
        if variants_match:
            variant_groups = sorted(set(OBJECT_KEY_RE.findall(variants_match.group(1))))
        if defaults_match:
            default_variants = sorted(set(OBJECT_KEY_RE.findall(defaults_match.group(1))))
        details.append({
            "variant_groups": variant_groups,
            "default_variants": default_variants,
            "preview": normalize_ws(block)[:240],
        })
    return details


def extract_balanced_block(text: str, open_brace_index: int) -> str:
    """Retorna o conteúdo entre a `{` em open_brace_index e sua `}` correspondente,
    contando profundidade em vez de parar na primeira `}` encontrada (regex ingênua
    corta cedo demais quando há objetos aninhados, ex.: `extend: { colors: {...}, keyframes: {...} }`)."""
    depth = 0
    start_content = None
    i = open_brace_index
    while i < len(text):
        ch = text[i]
        if ch == '{':
            depth += 1
            if depth == 1:
                start_content = i + 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                return text[start_content:i]
        i += 1
    return text[start_content:] if start_content is not None else ""


def extract_block_after_key(text: str, key_pattern: str) -> Optional[str]:
    match = re.search(key_pattern, text)
    if not match:
        return None
    brace_pos = text.find('{', match.end())
    if brace_pos == -1:
        return None
    return extract_balanced_block(text, brace_pos)


def analyze_tailwind_config(path: Path, text: str):
    info = {
        "file": path.as_posix(),
        "extend_detected": False,
        "extend_preview": None,
        "content_preview": None,
        "plugins_preview": None,
        "theme_sections_detected": sorted(set(TAILWIND_THEME_SECTION_RE.findall(text))),
        "dark_mode_strategy": None,
        "css_var_driven_colors": 0,
        "css_var_driven_color_entries": [],
        "hardcoded_literal_colors": [],
    }
    dm = DARK_MODE_CONFIG_RE.search(text)
    if dm:
        info["dark_mode_strategy"] = dm.group(1).strip("'\"")
    extend_block = extract_block_after_key(text, r'extend\s*:\s*')
    if extend_block is not None:
        info["extend_detected"] = True
        info["extend_preview"] = normalize_ws(extend_block)[:700]
        colors_block = extract_block_after_key(extend_block, r'colors\s*:\s*')
        if colors_block:
            for key, raw_value in COLOR_VALUE_ENTRY_RE.findall(colors_block):
                clean_value = raw_value.strip("'\"")
                var_match = re.search(r'var\((--[A-Za-z0-9_-]+)', clean_value)
                if var_match:
                    info["css_var_driven_colors"] += 1
                    info["css_var_driven_color_entries"].append({"key": key, "var_name": var_match.group(1)})
                else:
                    info["hardcoded_literal_colors"].append({"key": key, "value": clean_value})
    m2 = TAILWIND_CONTENT_RE.search(text)
    if m2:
        info["content_preview"] = normalize_ws(m2.group(1))[:400]
    m3 = TAILWIND_PLUGIN_RE.search(text)
    if m3:
        info["plugins_preview"] = normalize_ws(m3.group(1))[:400]
    return info


def find_unpaired_hardcoded_neutrals(chunk: str) -> List[str]:
    tokens = chunk.split()
    flags = []
    for tok in tokens:
        match = HARDCODED_NEUTRAL_RE.search(tok)
        if not match:
            continue
        prop = match.group(1)
        has_dark_pair = any(t.startswith(f'dark:{prop}-') for t in tokens)
        if not has_dark_pair:
            flags.append(tok.strip("'`{},"))
    return flags


def analyze_components_json(path: Path, text: str):
    info = {"file": path.as_posix()}
    try:
        data = json.loads(text)
        for key in ["style", "rsc", "tsx", "tailwind", "aliases", "iconLibrary"]:
            if key in data:
                info[key] = data[key]
    except Exception as exc:
        info["parse_error"] = str(exc)
    return info


def extract_jsx_component_usage(text: str) -> Counter:
    counter = Counter()
    for tag in JSX_TAG_RE.findall(text):
        base = tag.split('.')[0]
        if base and base[0].isupper():
            counter[base] += 1
    return counter


def detect_composition_patterns(text: str, jsx_usage: Counter, ui_imported: Set[str]) -> List[str]:
    patterns = []
    jsx_names = set(jsx_usage)
    if {"Card", "CardHeader", "CardContent"}.issubset(jsx_names) or {"Card", "CardContent"}.issubset(jsx_names):
        patterns.append("card-composition")
    if "Dialog" in jsx_names and ({"DialogContent", "DialogHeader"} & jsx_names):
        patterns.append("dialog-composition")
    if "Tabs" in jsx_names and ({"TabsList", "TabsTrigger", "TabsContent"} & jsx_names):
        patterns.append("tabs-composition")
    if "Accordion" in jsx_names and ({"AccordionItem", "AccordionTrigger", "AccordionContent"} & jsx_names):
        patterns.append("accordion-composition")
    if "Table" in jsx_names and ({"TableHeader", "TableBody", "TableRow"} & jsx_names):
        patterns.append("table-composition")
    if "Form" in jsx_names and ({"FormField", "FormItem", "FormLabel", "FormMessage"} & jsx_names):
        patterns.append("form-composition")
    if "Button" in jsx_names and ("variant" in text or "size" in text):
        patterns.append("button-variants")
    if DATA_VARIANT_ATTR_RE.search(text):
        patterns.append("data-attribute-styling")
    if "cva(" in text and ui_imported:
        patterns.append("cva-driven-ui")
    return sorted(set(patterns))


def extract_component_level_semantics(text: str, discovered_components: List[str], cva_details: List[Dict[str, object]]):
    component_map: Dict[str, dict] = {}
    for name in discovered_components:
        component_map[name] = {
            "semantic_prop_usage": Counter(),
            "jsx_semantic_prop_usage": Counter(),
            "variant_values": defaultdict(Counter),
            "declared_variant_groups": sorted({vg for detail in cva_details for vg in detail.get("variant_groups", [])}),
            "declared_default_variants": sorted({dv for detail in cva_details for dv in detail.get("default_variants", [])}),
            "uses_cva": bool(cva_details),
        }

    if not component_map:
        return {}

    # whole-file props mention as a heuristic for locally declared components
    for key in PROP_KEY_RE.findall(text):
        if key in VARIANT_KEYS:
            for payload in component_map.values():
                payload["semantic_prop_usage"][key] += 1

    for tag, attrs in JSX_COMPONENT_OPEN_RE.findall(text):
        base = tag.split('.')[0]
        if base not in component_map:
            continue
        for key in VARIANT_KEYS:
            for m in re.finditer(rf'\b{key}\s*=\s*(?:"([^"]+)"|\'([^\']+)\'|\{{([^}}]+)\}})', attrs):
                raw = next((g for g in m.groups() if g is not None), '').strip()
                if not raw:
                    continue
                component_map[base]["jsx_semantic_prop_usage"][key] += 1
                if len(raw) <= 80:
                    component_map[base]["variant_values"][key][raw] += 1

    normalized = {}
    for name, payload in component_map.items():
        normalized[name] = {
            "uses_cva": payload["uses_cva"],
            "semantic_prop_usage": dict(payload["semantic_prop_usage"]),
            "jsx_semantic_prop_usage": dict(payload["jsx_semantic_prop_usage"]),
            "declared_variant_groups": payload["declared_variant_groups"],
            "declared_default_variants": payload["declared_default_variants"],
            "variant_values": {k: v.most_common() for k, v in payload["variant_values"].items()},
        }
    return normalized


def extract_tailwind_design_tokens(theme_files: List[dict], css_variables: List[dict]) -> dict:
    tokens = {
        "css_variables": css_variables[:500],
        "theme_sections": [],
        "theme_token_keys": defaultdict(list),
        "components_json": [],
    }

    for item in theme_files:
        file = item.get("file")
        if any(k in item for k in ["style", "tailwind", "aliases", "iconLibrary"]):
            tokens["components_json"].append(item)
        sections = item.get("theme_sections_detected") or []
        if sections:
            tokens["theme_sections"].append({"file": file, "sections": sections})
        for key in ["extend_preview", "content_preview", "plugins_preview"]:
            if item.get(key):
                preview = item[key]
                for section, body in TAILWIND_SIMPLE_OBJECT_RE.findall(preview):
                    keys = sorted(set(OBJECT_KEY_RE.findall(body)))[:120]
                    if keys:
                        tokens["theme_token_keys"][section].extend([{"file": file, "keys": keys}])

    # fallback from css variable names when no tailwind keys were extracted
    if not tokens["theme_token_keys"] and css_variables:
        names = sorted({c["name"] if isinstance(c, dict) else c[0] for c in css_variables if (isinstance(c, dict) and c.get("name")) or (isinstance(c, (list, tuple)) and c)})
        if names:
            tokens["theme_token_keys"]["css_variables"] = [{"file": "[aggregated]", "keys": names[:200]}]

    tokens["theme_token_keys"] = dict(tokens["theme_token_keys"])
    return tokens


def write_foundation_markdown(path: Path, inventory: dict):
    lines = ["# UI Foundation Report", ""]
    summary = inventory["summary"]
    lines.append("## Snapshot")
    lines.append("")
    lines.append(f"- Files scanned: **{summary['files_scanned']}**")
    lines.append(f"- Cataloged components: **{summary['cataloged_components']}**")
    lines.append(f"- Unique utility tokens: **{summary['unique_tailwind_tokens']}**")
    lines.append(f"- CSS variables: **{summary['css_variables_detected']}**")
    lines.append("")

    lines.append("## Real design tokens")
    lines.append("")
    dtk = inventory.get("design_tokens", {})
    if dtk.get("theme_sections"):
        for item in dtk["theme_sections"]:
            lines.append(f"- `{item['file']}` → sections: {', '.join(item['sections'])}")
    else:
        lines.append("- Nenhuma seção de tema detectada")
    if dtk.get("theme_token_keys"):
        lines.append("")
        for section, entries in dtk["theme_token_keys"].items():
            lines.append(f"### {section}")
            for entry in entries[:8]:
                lines.append(f"- `{entry['file']}` → {', '.join(entry['keys'][:24])}")
            lines.append("")
    if dtk.get("components_json"):
        lines.append("## components.json / shadcn")
        lines.append("")
        for item in dtk["components_json"]:
            parts = []
            for key in ["style", "tailwind", "aliases", "iconLibrary"]:
                if key in item:
                    parts.append(f"{key}={json.dumps(item[key], ensure_ascii=False)}")
            lines.append(f"- `{item['file']}` → {'; '.join(parts)}")
        lines.append("")

    lines.append("## Semantic variants by component")
    lines.append("")
    comp_sem = inventory.get("component_semantics", [])
    if comp_sem:
        for item in comp_sem[:80]:
            lines.append(f"- `{item['component']}` in `{item['file']}`")
            lines.append(f"  - uses_cva: {item['uses_cva']}")
            if item.get("declared_variant_groups"):
                lines.append(f"  - declared groups: {', '.join(item['declared_variant_groups'])}")
            if item.get("declared_default_variants"):
                lines.append(f"  - defaults: {', '.join(item['declared_default_variants'])}")
            if item.get("jsx_semantic_prop_usage"):
                lines.append(f"  - jsx props: {json.dumps(item['jsx_semantic_prop_usage'], ensure_ascii=False)}")
            if item.get("variant_values"):
                compact = {k: [name for name, _ in vals[:10]] for k, vals in item['variant_values'].items()}
                lines.append(f"  - values: {json.dumps(compact, ensure_ascii=False)}")
    else:
        lines.append("- Nenhum mapeamento de variantes por componente detectado")
    lines.append("")

    lines.append("## Suggested standardization targets")
    lines.append("")
    health = inventory.get("health_report", {})
    for item in health.get("warnings", [])[:12]:
        lines.append(f"- {item}")
    if not health.get("warnings"):
        lines.append("- Nenhum alvo crítico detectado")
    lines.append("")
    path.write_text("\n".join(lines), encoding='utf-8')

def build_health_report(inventory: dict) -> dict:
    summary = inventory["summary"]
    warnings = []
    strengths = []
    metrics = {}

    if summary["files_importing_shadcn_ui"] > 0:
        strengths.append("Base shadcn/ui detectada no escopo analisado.")
    else:
        warnings.append("Nenhum import de components/ui foi detectado; pode haver UI sem base compartilhada visível neste recorte.")

    if summary["files_with_cva"] > 0:
        strengths.append("Há uso de cva, indicando variantes reutilizáveis.")
    else:
        warnings.append("Nenhum uso de cva detectado; variantes podem estar dispersas em className manuais.")

    if summary["css_variables_detected"] > 0:
        strengths.append("CSS variables/tokens foram detectados.")
    else:
        warnings.append("Nenhuma CSS variable detectada; tokens globais podem estar ausentes ou fora do recorte.")

    visual_hotspots = inventory.get("visual_hotspots", [])
    if visual_hotspots:
        top1 = visual_hotspots[0]
        top3_total = sum(item["total_tokens"] for item in visual_hotspots[:3])
        all_total = max(1, summary["tailwind_tokens_detected"])
        concentration = round(top3_total / all_total, 4)
        metrics["top3_visual_hotspots_share"] = concentration
        if concentration >= 0.4:
            warnings.append("Os 3 arquivos mais visuais concentram uma fatia alta dos tokens; pode haver acoplamento visual localizado.")
        else:
            strengths.append("Os tokens visuais parecem relativamente distribuídos pelo recorte.")
        metrics["largest_visual_hotspot"] = {"file": top1["file"], "total_tokens": top1["total_tokens"]}

    shadcn_usage = inventory.get("shadcn_component_usage", [])
    if len(shadcn_usage) >= 8:
        strengths.append("Há variedade razoável de componentes base compartilhados.")
    elif shadcn_usage:
        warnings.append("Poucos componentes base compartilhados apareceram; o design system pode estar subutilizado neste recorte.")

    local_catalog = inventory.get("components_catalog", [])
    manual_styled = [c for c in local_catalog if c.get("tailwind_token_count", 0) >= 12 and not c.get("uses_cva")]
    if manual_styled:
        warnings.append("Existem componentes com styling relevante sem cva; vale revisar para variantes semânticas.")
        metrics["manual_styled_components_without_cva"] = len(manual_styled)
    else:
        strengths.append("Não apareceram componentes com styling pesado fora de cva em volume relevante.")

    duplicated_names = [item for item in inventory.get("component_name_collisions", []) if item["count"] > 1]
    if duplicated_names:
        warnings.append("Há nomes de componentes repetidos em múltiplos arquivos; isso pode indicar duplicidade ou abstrações concorrentes.")
        metrics["component_name_collisions"] = len(duplicated_names)
    else:
        strengths.append("Não foram detectadas colisões de nomes de componentes neste recorte.")

    theme_coverage = inventory.get("theme_coverage", {})
    dark_strategy = theme_coverage.get("dark_mode_strategy")
    hardcoded_config_colors = theme_coverage.get("hardcoded_literal_colors_in_config") or []
    if dark_strategy and hardcoded_config_colors:
        warnings.append(
            "Tailwind config tem darkMode configurado, mas cores em extend.colors são valores "
            f"hex/rgb fixos (não CSS variables): {', '.join(hardcoded_config_colors[:12])}. "
            "Telas sem `dark:` manual não vão reagir à troca de tema — causa raiz típica de bug "
            "de tema incompleto (converter para `rgb(var(--x) / <alpha-value>)` resolve na raiz)."
        )
    elif dark_strategy and theme_coverage.get("css_var_driven_colors_in_config"):
        strengths.append("Cores do tema resolvem via CSS variables ligadas a darkMode — troca de tema deve propagar automaticamente.")

    risk_files = theme_coverage.get("files_with_unpaired_hardcoded_neutrals", 0)
    if risk_files:
        warnings.append(
            f"{risk_files} arquivo(s) usam classes de cor neutra literal (bg-white/bg-zinc-900/etc.) "
            "sem par `dark:` equivalente na mesma classe — candidatos a não escurecer/clarear com o tema."
        )
        metrics["files_with_unpaired_hardcoded_neutrals"] = risk_files

    return {
        "strengths": strengths,
        "warnings": warnings,
        "metrics": metrics,
        "scorecard": {
            "tokenization": "ok" if summary["unique_tailwind_tokens"] > 0 else "low",
            "semantic_variants": "ok" if summary["files_with_cva"] > 0 else "low",
            "shared_base_ui": "ok" if summary["files_importing_shadcn_ui"] > 0 else "low",
            "theme_visibility": "ok" if inventory.get("theme_files") else "medium",
            "dark_mode_token_coverage": (
                "low" if (dark_strategy and hardcoded_config_colors) else
                "ok" if dark_strategy else "n/a"
            ),
        }
    }


def guess_css_color(value: str) -> str:
    """Converte um valor de token capturado (hex, canais RGB soltos, canais HSL soltos ou
    função CSS já pronta) numa cor que o navegador consegue renderizar num swatch. Best-effort:
    formatos não reconhecidos são devolvidos como estão (o navegador ignora silenciosamente)."""
    v = value.strip()
    if re.fullmatch(r'#[0-9a-fA-F]{3,8}', v):
        return v
    if re.fullmatch(r'\d{1,3}\s+\d{1,3}\s+\d{1,3}', v):
        r, g, b = v.split()
        return f"rgb({r}, {g}, {b})"
    if re.fullmatch(r'[\d.]+\s+\d{1,3}%\s+\d{1,3}%', v):
        h, s, l = v.split()
        return f"hsl({h}, {s}, {l})"
    return v


def write_palette_preview_html(path: Path, inventory: dict):
    """Preview visual (HTML autocontido) dos tokens de cor reais do projeto — a parte de
    'geração de ideias visuais' do export: em vez de só listar hex em texto, mostra swatches
    reais para tokens Tailwind ligados a CSS variables, tokens hardcoded e as CSS variables cruas."""
    css_vars_by_name: Dict[str, List[dict]] = defaultdict(list)
    for item in inventory.get("css_variables", []):
        css_vars_by_name[item["name"]].append(item)

    theme_coverage = inventory.get("theme_coverage", {})
    var_driven_entries = theme_coverage.get("css_var_driven_color_entries", [])
    hardcoded_entries = theme_coverage.get("hardcoded_literal_color_entries", [])

    def swatch_html(color_css: str, label: str) -> str:
        safe_color = html.escape(color_css, quote=True)
        return (
            f'<div class="swatch"><div class="swatch-box" style="background:{safe_color}"></div>'
            f'<div class="swatch-label">{html.escape(label)}</div></div>'
        )

    rows_tokens = []
    for entry in sorted(var_driven_entries, key=lambda e: e["key"]):
        occurrences = css_vars_by_name.get(entry["var_name"], [])
        swatches = "".join(
            swatch_html(guess_css_color(occ["value"]), occ["value"]) for occ in occurrences
        ) or '<span class="muted">[valor não encontrado no CSS escaneado]</span>'
        rows_tokens.append(
            f'<tr><td><code>{html.escape(entry["key"])}</code></td>'
            f'<td><code>{html.escape(entry["var_name"])}</code></td>'
            f'<td>{swatches}</td>'
            f'<td class="muted">{html.escape(entry.get("file") or "")}</td></tr>'
        )

    rows_hardcoded = []
    for entry in sorted(hardcoded_entries, key=lambda e: e["key"]):
        swatches = swatch_html(guess_css_color(entry["value"]), entry["value"])
        rows_hardcoded.append(
            f'<tr><td><code>{html.escape(entry["key"])}</code></td>'
            f'<td>{swatches}</td>'
            f'<td class="muted">{html.escape(entry.get("file") or "")}</td></tr>'
        )

    rows_raw_vars = []
    for name in sorted(css_vars_by_name.keys()):
        occurrences = css_vars_by_name[name]
        swatches = "".join(
            swatch_html(guess_css_color(occ["value"]), occ["value"]) for occ in occurrences
        )
        first_file = occurrences[0]["file"] if occurrences else ""
        rows_raw_vars.append(
            f'<tr><td><code>{html.escape(name)}</code></td><td>{swatches}</td>'
            f'<td class="muted">{html.escape(first_file)}</td></tr>'
        )

    doc = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Palette preview</title>
<style>
  body {{ font-family: system-ui, sans-serif; background:#0b0b0c; color:#e4e4e7; padding:24px; }}
  h1, h2 {{ font-weight: 600; }}
  table {{ border-collapse: collapse; width: 100%; margin-bottom: 32px; }}
  th, td {{ text-align: left; padding: 8px 12px; border-bottom: 1px solid #27272a; vertical-align: top; }}
  th {{ color: #a1a1aa; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }}
  code {{ font-family: ui-monospace, monospace; font-size: 13px; }}
  .swatch {{ display: inline-flex; flex-direction: column; align-items: center; margin: 0 8px 8px 0; }}
  .swatch-box {{ width: 48px; height: 32px; border-radius: 6px; border: 1px solid rgba(255,255,255,.15); }}
  .swatch-label {{ font-size: 10px; color: #71717a; margin-top: 4px; }}
  .muted {{ color: #71717a; font-size: 12px; }}
  .hint {{ color: #a1a1aa; font-size: 13px; margin-bottom: 16px; }}
</style>
</head>
<body>
<h1>Palette preview</h1>
<p class="hint">Gerado automaticamente por scripts/export-design-system.py — swatches na ordem de
aparição no arquivo (geralmente :root/light primeiro, .dark depois). Heurística, não verdade
absoluta — confira o arquivo fonte se a ordem parecer errada.</p>

<h2>Tokens Tailwind ligados a CSS variables</h2>
<table>
<tr><th>Token</th><th>CSS var</th><th>Valores</th><th>Arquivo</th></tr>
{"".join(rows_tokens) or '<tr><td colspan="4" class="muted">Nenhum token ligado a CSS variable detectado</td></tr>'}
</table>

<h2>Tokens Tailwind hardcoded (hex/rgb fixo)</h2>
<table>
<tr><th>Token</th><th>Valor</th><th>Arquivo</th></tr>
{"".join(rows_hardcoded) or '<tr><td colspan="3" class="muted">Nenhum token hardcoded detectado</td></tr>'}
</table>

<h2>CSS variables (raw)</h2>
<table>
<tr><th>Variável</th><th>Valores</th><th>Arquivo</th></tr>
{"".join(rows_raw_vars) or '<tr><td colspan="3" class="muted">Nenhuma CSS variable detectada</td></tr>'}
</table>
</body>
</html>
"""
    path.write_text(doc, encoding='utf-8')


def write_json(path: Path, data: dict):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


def write_markdown(path: Path, inventory: dict):
    lines = []
    lines.append("# Design System Summary")
    lines.append("")
    lines.append(f"- Root: `{inventory['root']}`")
    lines.append(f"- Files scanned: **{inventory['summary']['files_scanned']}**")
    lines.append(f"- Unique utility tokens: **{inventory['summary']['unique_tailwind_tokens']}**")
    lines.append(f"- CSS variables: **{inventory['summary']['css_variables_detected']}**")
    lines.append(f"- Files with CVA: **{inventory['summary']['files_with_cva']}**")
    lines.append(f"- Files importing shadcn/ui: **{inventory['summary']['files_importing_shadcn_ui']}**")
    lines.append("")

    lines.append("## Top utility tokens")
    lines.append("")
    for token, count in inventory["top_tokens"][:40]:
        lines.append(f"- `{token}` — {count}")
    if not inventory["top_tokens"]:
        lines.append("- Nenhum token detectado")
    lines.append("")

    lines.append("## Base shadcn/ui")
    lines.append("")
    if inventory["shadcn_ui_files"]:
        for item in inventory["shadcn_ui_files"][:40]:
            comps = ", ".join(item.get("components", [])[:12]) or "[sem named imports]"
            lines.append(f"- `{item['file']}` → {comps}")
    else:
        lines.append("- Nenhum import `components/ui/*` detectado")
    lines.append("")

    lines.append("## Semantic props")
    lines.append("")
    if inventory["semantic_props"]:
        for key, count in inventory["semantic_props"]:
            lines.append(f"- `{key}` — {count}")
    else:
        lines.append("- Nenhuma prop semântica detectada")
    lines.append("")

    lines.append("## CVA / variants")
    lines.append("")
    if inventory["cva_files"]:
        for item in inventory["cva_files"][:30]:
            group_preview = "; ".join(
                f"groups=[{', '.join(detail['variant_groups'][:8])}] defaults=[{', '.join(detail['default_variants'][:8])}]"
                for detail in item["details"][:2]
            ) or "[sem groups parseados]"
            lines.append(f"- `{item['file']}` → {group_preview}")
    else:
        lines.append("- Nenhum uso de `cva` detectado")
    lines.append("")

    lines.append("## Composition patterns")
    lines.append("")
    if inventory["composition_patterns"]:
        for name, count in inventory["composition_patterns"][:20]:
            lines.append(f"- `{name}` — {count}")
    else:
        lines.append("- Nenhum padrão claro de composição detectado")
    lines.append("")

    lines.append("## Theme files")
    lines.append("")
    if inventory["theme_files"]:
        for item in inventory["theme_files"]:
            lines.append(f"- `{item['file']}`")
    else:
        lines.append("- Nenhum arquivo especial de tema detectado")
    lines.append("")

    lines.append("## Theme coverage (dark mode)")
    lines.append("")
    tc = inventory.get("theme_coverage", {})
    lines.append(f"- **dark_mode_strategy**: `{tc.get('dark_mode_strategy')}`")
    lines.append(f"- **css_var_driven_colors_in_config**: {tc.get('css_var_driven_colors_in_config', 0)}")
    hardcoded = tc.get("hardcoded_literal_colors_in_config") or []
    lines.append(f"- **hardcoded_literal_colors_in_config**: {', '.join(hardcoded) if hardcoded else 'nenhuma'}")
    lines.append(f"- **files_with_unpaired_hardcoded_neutrals**: {tc.get('files_with_unpaired_hardcoded_neutrals', 0)}")
    if tc.get("top_risk_files"):
        lines.append("")
        lines.append("Arquivos com classes de cor neutra literal (`bg-white`, `bg-zinc-900`, etc.) sem par `dark:` no mesmo agrupamento:")
        for item in tc["top_risk_files"][:20]:
            lines.append(f"- `{item['file']}` — {item['unpaired_count']}x — {', '.join(item['classes'][:8])}")
    lines.append("")

    lines.append("## Visual hotspots")
    lines.append("")
    if inventory["visual_hotspots"]:
        for item in inventory["visual_hotspots"][:30]:
            lines.append(
                f"- `{item['file']}` — total: {item['total_tokens']}, únicos: {item['unique_tokens']}"
            )
    else:
        lines.append("- Nenhum hotspot visual detectado")
    lines.append("")

    lines.append("## Design system health")
    lines.append("")
    for item in inventory["health_report"].get("strengths", []):
        lines.append(f"- ✅ {item}")
    for item in inventory["health_report"].get("warnings", []):
        lines.append(f"- ⚠️ {item}")
    if not inventory["health_report"].get("strengths") and not inventory["health_report"].get("warnings"):
        lines.append("- Sem sinais relevantes detectados")
    lines.append("")

    path.write_text("\n".join(lines), encoding='utf-8')


def write_health_markdown(path: Path, inventory: dict):
    health = inventory["health_report"]
    lines = ["# Design System Health", ""]
    lines.append("## Scorecard")
    lines.append("")
    for key, value in health.get("scorecard", {}).items():
        lines.append(f"- **{key}**: `{value}`")
    lines.append("")
    lines.append("## Strengths")
    lines.append("")
    if health.get("strengths"):
        for item in health["strengths"]:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhuma força clara detectada")
    lines.append("")
    lines.append("## Warnings")
    lines.append("")
    if health.get("warnings"):
        for item in health["warnings"]:
            lines.append(f"- {item}")
    else:
        lines.append("- Nenhum alerta relevante")
    lines.append("")
    lines.append("## Metrics")
    lines.append("")
    if health.get("metrics"):
        for key, value in health["metrics"].items():
            lines.append(f"- **{key}**: `{json.dumps(value, ensure_ascii=False) if isinstance(value, (dict, list)) else value}`")
    else:
        lines.append("- Nenhuma métrica calculada")
    lines.append("")
    path.write_text("\n".join(lines), encoding='utf-8')


def main():
    if len(sys.argv) < 3:
        print("Uso: export-design-system.py <input-dir> <output-file>")
        sys.exit(1)

    input_dir = Path(sys.argv[1]).resolve()
    output_file = Path(sys.argv[2]).resolve()
    output_dir = output_file.parent
    json_out = output_dir / 'design-system-inventory.json'
    md_out = output_dir / 'design-system-summary.md'
    catalog_out = output_dir / 'components-catalog.json'
    health_out = output_dir / 'design-system-health.md'
    design_tokens_out = output_dir / 'design-tokens.json'
    foundation_out = output_dir / 'ui-foundation-report.md'
    palette_preview_out = output_dir / 'palette-preview.html'

    files = collect_files(input_dir)
    class_counter = Counter()
    class_by_category = defaultdict(Counter)
    css_vars = []
    file_to_classes = {}
    semantic_props_counter = Counter()
    shadcn_ui_files = []
    shadcn_component_usage = Counter()
    local_component_inventory = []
    cva_files = []
    theme_files = []
    state_counts = Counter()
    composition_patterns_counter = Counter()
    component_name_to_files = defaultdict(set)
    components_catalog = []
    component_semantics = []
    theme_coverage_risks_by_file = {}

    for file_path in files:
        text = read_text(file_path)
        rel = file_path.relative_to(input_dir).as_posix()

        unpaired_neutrals = []
        for chunk in extract_class_chunks(text):
            unpaired_neutrals.extend(find_unpaired_hardcoded_neutrals(chunk))
        if unpaired_neutrals:
            theme_coverage_risks_by_file[rel] = Counter(unpaired_neutrals)

        tokens = extract_tailwind_tokens(text)
        if tokens:
            file_to_classes[rel] = Counter(tokens)
        class_counter.update(tokens)
        for token in tokens:
            class_by_category[classify_token(token)][token] += 1
            for prefix in STATE_PREFIXES:
                if token.startswith(prefix):
                    state_counts[prefix] += 1

        for var_name, value in extract_css_vars(text):
            css_vars.append({"file": rel, "name": var_name, "value": normalize_ws(value)})

        semantic_props_in_file = extract_variant_prop_usage(text)
        semantic_props_counter.update(semantic_props_in_file)

        imports = extract_imports(text)
        named_ui_components = []
        for import_clause, imp in imports:
            if 'components/ui/' in imp or 'shadcn' in imp:
                comps = parse_ui_import_components(import_clause)
                named_ui_components.extend(comps)
        ui_imported_set = set(named_ui_components)
        if named_ui_components:
            shadcn_ui_files.append({"file": rel, "components": sorted(ui_imported_set)})
            shadcn_component_usage.update(named_ui_components)

        discovered = discover_components(text)
        jsx_usage = extract_jsx_component_usage(text)
        patterns = detect_composition_patterns(text, jsx_usage, ui_imported_set)
        composition_patterns_counter.update(patterns)

        if discovered:
            semantic_hits = [name for name in discovered if name in DESIGN_COMPONENT_HINTS]
            if semantic_hits or tokens:
                local_component_inventory.append({
                    "file": rel,
                    "components": discovered,
                    "design_component_hints": semantic_hits,
                    "tailwind_token_count": len(tokens),
                    "semantic_prop_usage": dict(semantic_props_in_file),
                })
            for name in discovered:
                component_name_to_files[name].add(rel)
                components_catalog.append({
                    "component": name,
                    "file": rel,
                    "tailwind_token_count": len(tokens),
                    "semantic_prop_usage": dict(semantic_props_in_file),
                    "jsx_children_usage": jsx_usage.most_common(20),
                    "imports_shadcn_components": sorted(ui_imported_set),
                    "composition_patterns": patterns,
                    "uses_cva": 'cva(' in text,
                    "has_css_variables": bool(extract_css_vars(text)),
                    "stateful_style_tokens": sorted({token for token in tokens if any(token.startswith(prefix) for prefix in STATE_PREFIXES)})[:50],
                })

        cva_details = parse_cva_details(text)
        if cva_details:
            cva_files.append({"file": rel, "details": cva_details})

        lower_name = file_path.name.lower()
        if lower_name.startswith('tailwind.config'):
            theme_files.append(analyze_tailwind_config(file_path.relative_to(input_dir), text))
        elif lower_name == 'components.json':
            theme_files.append(analyze_components_json(file_path.relative_to(input_dir), text))
        elif lower_name in {'theme.css', 'globals.css', 'global.css', 'app.css', 'index.css'}:
            theme_files.append({
                "file": rel,
                "css_variables": len(extract_css_vars(text)),
                "utility_tokens": len(tokens),
            })

    visual_hotspots = sorted(
        [
            {
                "file": rel,
                "total_tokens": sum(counter.values()),
                "unique_tokens": len(counter),
                "top_tokens": [token for token, _ in counter.most_common(25)],
            }
            for rel, counter in file_to_classes.items()
        ],
        key=lambda item: (-item["total_tokens"], item["file"])
    )

    components_catalog_sorted = sorted(
        components_catalog,
        key=lambda item: (-item["tailwind_token_count"], item["component"], item["file"])
    )
    component_name_collisions = sorted(
        [
            {"component": name, "count": len(files_set), "files": sorted(files_set)}
            for name, files_set in component_name_to_files.items()
            if len(files_set) > 1
        ],
        key=lambda item: (-item["count"], item["component"])
    )

    theme_coverage_files = sorted(
        [
            {
                "file": rel,
                "unpaired_count": sum(counter.values()),
                "classes": [f"{cls} x{qty}" for cls, qty in counter.most_common(15)],
            }
            for rel, counter in theme_coverage_risks_by_file.items()
        ],
        key=lambda item: (-item["unpaired_count"], item["file"])
    )
    dark_mode_strategies = sorted({
        item["dark_mode_strategy"] for item in theme_files
        if isinstance(item, dict) and item.get("dark_mode_strategy")
    })
    hardcoded_config_color_entries = [
        {"file": item.get("file"), **entry}
        for item in theme_files if isinstance(item, dict)
        for entry in (item.get("hardcoded_literal_colors") or [])
    ]
    css_var_driven_color_entries = [
        {"file": item.get("file"), **entry}
        for item in theme_files if isinstance(item, dict)
        for entry in (item.get("css_var_driven_color_entries") or [])
    ]
    hardcoded_config_colors = sorted({entry["key"] for entry in hardcoded_config_color_entries})
    css_var_driven_color_count = sum(
        item.get("css_var_driven_colors", 0) for item in theme_files if isinstance(item, dict)
    )
    theme_coverage = {
        "dark_mode_strategy": dark_mode_strategies[0] if len(dark_mode_strategies) == 1 else (dark_mode_strategies or None),
        "css_var_driven_colors_in_config": css_var_driven_color_count,
        "css_var_driven_color_entries": css_var_driven_color_entries,
        "hardcoded_literal_colors_in_config": hardcoded_config_colors,
        "hardcoded_literal_color_entries": hardcoded_config_color_entries,
        "files_with_unpaired_hardcoded_neutrals": len(theme_coverage_files),
        "total_unpaired_hardcoded_neutrals": sum(item["unpaired_count"] for item in theme_coverage_files),
        "top_risk_files": theme_coverage_files[:40],
    }

    inventory = {
        "root": str(input_dir),
        "summary": {
            "files_scanned": len(files),
            "tailwind_tokens_detected": sum(class_counter.values()),
            "unique_tailwind_tokens": len(class_counter),
            "css_variables_detected": len(css_vars),
            "files_with_cva": len(cva_files),
            "files_importing_shadcn_ui": len(shadcn_ui_files),
            "cataloged_components": len(components_catalog_sorted),
        },
        "top_tokens": class_counter.most_common(160),
        "tokens_by_category": {
            category: counter.most_common(80)
            for category, counter in sorted(class_by_category.items())
        },
        "css_variables": css_vars[:500],
        "semantic_props": semantic_props_counter.most_common(),
        "state_prefixes": state_counts.most_common(),
        "shadcn_ui_files": shadcn_ui_files,
        "shadcn_component_usage": shadcn_component_usage.most_common(),
        "local_component_inventory": local_component_inventory,
        "cva_files": cva_files,
        "theme_files": theme_files,
        "visual_hotspots": visual_hotspots[:100],
        "composition_patterns": composition_patterns_counter.most_common(),
        "components_catalog": components_catalog_sorted,
        "component_name_collisions": component_name_collisions,
        "component_semantics": sorted(component_semantics, key=lambda item: (item["component"], item["file"])),
        "theme_coverage": theme_coverage,
    }
    inventory["design_tokens"] = extract_tailwind_design_tokens(theme_files, css_vars)
    inventory["health_report"] = build_health_report(inventory)

    lines = []
    lines.append("DESIGN SYSTEM MAP")
    lines.append(f"ROOT: {input_dir}")
    lines.append("")
    lines.append("=== RESUMO ===")
    for key, value in inventory["summary"].items():
        lines.append(f"{key}: {value}")
    lines.append("")

    lines.append("=== TOKENS MAIS FREQUENTES ===")
    for token, count in inventory["top_tokens"][:120]:
        lines.append(f"{token}: {count}")
    if not inventory["top_tokens"]:
        lines.append("[nenhum token tailwind detectado]")
    lines.append("")

    lines.append("=== TOKENS POR CATEGORIA ===")
    if inventory["tokens_by_category"]:
        for category, items in inventory["tokens_by_category"].items():
            lines.append(f"CATEGORY: {category}")
            for token, count in items[:40]:
                lines.append(f"  - {token}: {count}")
            lines.append("")
    else:
        lines.append("[nenhuma categoria encontrada]")
        lines.append("")

    lines.append("=== CSS VARIABLES / DESIGN TOKENS ===")
    if inventory["css_variables"]:
        for item in inventory["css_variables"]:
            lines.append(f"{item['file']}: {item['name']} = {item['value']}")
    else:
        lines.append("[nenhuma CSS variable encontrada]")
    lines.append("")

    lines.append("=== SEMANTIC PROPS ===")
    if inventory["semantic_props"]:
        for key, count in inventory["semantic_props"]:
            lines.append(f"{key}: {count}")
    else:
        lines.append("[nenhuma prop semântica detectada]")
    lines.append("")

    lines.append("=== SHADCN / UI BASE ===")
    if inventory["shadcn_ui_files"]:
        for item in inventory["shadcn_ui_files"]:
            comps = ", ".join(item["components"]) if item["components"] else "[sem named imports]"
            lines.append(f"{item['file']}: {comps}")
    else:
        lines.append("[nenhum import shadcn/ui detectado]")
    lines.append("")

    lines.append("=== SHADCN COMPONENT USAGE ===")
    if inventory["shadcn_component_usage"]:
        for name, count in inventory["shadcn_component_usage"]:
            lines.append(f"{name}: {count}")
    else:
        lines.append("[nenhum componente shadcn importado foi detectado]")
    lines.append("")

    lines.append("=== CVA / VARIANTES ===")
    if inventory["cva_files"]:
        for item in inventory["cva_files"]:
            lines.append(f"FILE: {item['file']}")
            for detail in item["details"][:5]:
                lines.append(f"  variant_groups: {', '.join(detail['variant_groups']) or '[nenhum]'}")
                lines.append(f"  default_variants: {', '.join(detail['default_variants']) or '[nenhum]'}")
                lines.append(f"  preview: {detail['preview']}")
            lines.append("")
    else:
        lines.append("[nenhum uso de cva detectado]")
        lines.append("")

    lines.append("=== COMPOSITION PATTERNS ===")
    if inventory["composition_patterns"]:
        for name, count in inventory["composition_patterns"]:
            lines.append(f"{name}: {count}")
    else:
        lines.append("[nenhum padrão de composição detectado]")
    lines.append("")

    lines.append("=== THEME FILES ===")
    if inventory["theme_files"]:
        for item in inventory["theme_files"]:
            lines.append(json.dumps(item, ensure_ascii=False))
    else:
        lines.append("[nenhum arquivo especial de tema encontrado no escopo]")
    lines.append("")

    lines.append("=== LOCAL COMPONENT INVENTORY ===")
    if inventory["local_component_inventory"]:
        for item in inventory["local_component_inventory"][:160]:
            lines.append(f"FILE: {item['file']}")
            lines.append(f"  components: {', '.join(item['components'][:20]) or '[nenhum]'}")
            lines.append(f"  design_component_hints: {', '.join(item['design_component_hints'][:20]) or '[nenhum]'}")
            lines.append(f"  tailwind_token_count: {item['tailwind_token_count']}")
            lines.append(f"  semantic_prop_usage: {json.dumps(item['semantic_prop_usage'], ensure_ascii=False)}")
            lines.append("")
    else:
        lines.append("[nenhum inventário local detectado]")
        lines.append("")

    lines.append("=== COMPONENT NAME COLLISIONS ===")
    if inventory["component_name_collisions"]:
        for item in inventory["component_name_collisions"]:
            lines.append(f"{item['component']}: {item['count']} -> {', '.join(item['files'])}")
    else:
        lines.append("[nenhuma colisão detectada]")
    lines.append("")

    lines.append("=== VISUAL HOTSPOTS ===")
    if inventory["visual_hotspots"]:
        for item in inventory["visual_hotspots"]:
            lines.append(f"FILE: {item['file']}")
            lines.append(f"  total_tokens: {item['total_tokens']}")
            lines.append(f"  unique_tokens: {item['unique_tokens']}")
            lines.append(f"  top_tokens: {', '.join(item['top_tokens'])}")
            lines.append("")
    else:
        lines.append("[nenhum hotspot visual detectado]")
        lines.append("")

    lines.append("=== ESTADOS VISUAIS DETECTADOS ===")
    if inventory["state_prefixes"]:
        for prefix, count in inventory["state_prefixes"]:
            lines.append(f"{prefix}: {count}")
    else:
        lines.append("[nenhum estado visual detectado]")
    lines.append("")

    lines.append("=== THEME COVERAGE (dark mode) ===")
    tc = inventory.get("theme_coverage", {})
    lines.append(f"dark_mode_strategy: {tc.get('dark_mode_strategy')}")
    lines.append(f"css_var_driven_colors_in_config: {tc.get('css_var_driven_colors_in_config', 0)}")
    hardcoded = tc.get("hardcoded_literal_colors_in_config") or []
    lines.append(f"hardcoded_literal_colors_in_config: {', '.join(hardcoded) if hardcoded else '[nenhuma]'}")
    lines.append(f"files_with_unpaired_hardcoded_neutrals: {tc.get('files_with_unpaired_hardcoded_neutrals', 0)}")
    lines.append(f"total_unpaired_hardcoded_neutrals: {tc.get('total_unpaired_hardcoded_neutrals', 0)}")
    if tc.get("top_risk_files"):
        lines.append("top_risk_files:")
        for item in tc["top_risk_files"][:20]:
            lines.append(f"  - {item['file']}: {item['unpaired_count']}x — {', '.join(item['classes'][:8])}")
    else:
        lines.append("top_risk_files: [nenhum]")
    lines.append("")

    lines.append("=== HEALTH REPORT ===")
    for key, value in inventory["health_report"].get("scorecard", {}).items():
        lines.append(f"{key}: {value}")
    if inventory["health_report"].get("strengths"):
        lines.append("strengths:")
        for item in inventory["health_report"]["strengths"]:
            lines.append(f"  - {item}")
    if inventory["health_report"].get("warnings"):
        lines.append("warnings:")
        for item in inventory["health_report"]["warnings"]:
            lines.append(f"  - {item}")
    lines.append("")

    output_file.parent.mkdir(parents=True, exist_ok=True)
    output_file.write_text("\n".join(lines), encoding='utf-8')
    write_json(json_out, inventory)
    write_json(catalog_out, {"root": str(input_dir), "components_catalog": components_catalog_sorted})
    write_json(design_tokens_out, inventory["design_tokens"])
    write_markdown(md_out, inventory)
    write_health_markdown(health_out, inventory)
    write_foundation_markdown(foundation_out, inventory)
    write_palette_preview_html(palette_preview_out, inventory)
    print(f"Design system map gerado em: {output_file}")
    print(f"Inventário JSON gerado em: {json_out}")
    print(f"Catálogo de componentes gerado em: {catalog_out}")
    print(f"Resumo Markdown gerado em: {md_out}")
    print(f"Health Markdown gerado em: {health_out}")
    print(f"Design tokens JSON gerado em: {design_tokens_out}")
    print(f"UI Foundation report gerado em: {foundation_out}")
    print(f"Palette preview HTML gerado em: {palette_preview_out}")

if __name__ == '__main__':
    main()
