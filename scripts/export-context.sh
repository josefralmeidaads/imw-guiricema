#!/usr/bin/env bash
set -euo pipefail

ORIGINAL_DIR="$(pwd)"
trap 'cd "$ORIGINAL_DIR"' EXIT

MODE="${1:-}"
TARGET_PATH="${2:-}"
OUTPUT_ROOT="${3:-.chatgpt-context}"

usage() {
  cat <<USAGE
Uso:
  ./scripts/export-context.sh page <target-path> [output-root]
  ./scripts/export-context.sh project <target-path> [output-root]

Exemplos:
  ./scripts/export-context.sh page ./src/pages/app/OperacaoPosAndamento ./.chatgpt-context
  ./scripts/export-context.sh project . ./.chatgpt-context
USAGE
}

if [[ -z "$MODE" || -z "$TARGET_PATH" ]]; then
  usage
  exit 1
fi

if [[ "$MODE" != "page" && "$MODE" != "project" ]]; then
  echo "Modo inválido: $MODE"
  usage
  exit 1
fi

if [[ ! -d "$TARGET_PATH" ]]; then
  echo "Diretório não encontrado: $TARGET_PATH"
  exit 1
fi

PROJECT_ROOT="$(pwd)"
ABS_TARGET="$(python3 - <<'PY' "$TARGET_PATH"
import os, sys
print(os.path.abspath(sys.argv[1]))
PY
)"
ABS_OUTPUT_ROOT="$(python3 - <<'PY' "$OUTPUT_ROOT"
import os, sys
print(os.path.abspath(sys.argv[1]))
PY
)"

TARGET_BASENAME="$(basename "$ABS_TARGET")"
SANITIZED_NAME="$(printf '%s' "$TARGET_BASENAME" | sed 's/[^A-Za-z0-9._-]/-/g')"
FINAL_OUTPUT_DIR="$ABS_OUTPUT_ROOT/$SANITIZED_NAME"
mkdir -p "$FINAL_OUTPUT_DIR"

CONTEXT_BASENAME="page-context.txt"
if [[ "$MODE" == "project" ]]; then
  CONTEXT_BASENAME="project-context.txt"
fi

CONTEXT_OUT="$FINAL_OUTPUT_DIR/$CONTEXT_BASENAME"
ZIP_OUT="$FINAL_OUTPUT_DIR/${SANITIZED_NAME}-mcp.zip"
TREE_OUT="$FINAL_OUTPUT_DIR/structure.txt"
SUMMARY_OUT="$FINAL_OUTPUT_DIR/summary.txt"
IMPORTS_OUT="$FINAL_OUTPUT_DIR/imports-map.txt"
HOOKS_OUT="$FINAL_OUTPUT_DIR/hooks-map.txt"
API_OUT="$FINAL_OUTPUT_DIR/api-map.txt"
RHF_OUT="$FINAL_OUTPUT_DIR/rhf-map.txt"
COMPONENTS_OUT="$FINAL_OUTPUT_DIR/components-usage-map.txt"
PROPS_OUT="$FINAL_OUTPUT_DIR/props-map.txt"
HOTSPOTS_OUT="$FINAL_OUTPUT_DIR/hotspots.txt"
COMPONENT_TREE_OUT="$FINAL_OUTPUT_DIR/component-tree.txt"
DEPENDENCY_GRAPH_OUT="$FINAL_OUTPUT_DIR/dependency-graph.txt"
RENDER_MAP_OUT="$FINAL_OUTPUT_DIR/render-map.txt"
DESIGN_SYSTEM_OUT="$FINAL_OUTPUT_DIR/design-system-map.txt"
TEST_READINESS_MD="$FINAL_OUTPUT_DIR/test-readiness.md"
TEST_PLAN_MD="$FINAL_OUTPUT_DIR/test-plan.md"
TEST_COMMANDS_MD="$FINAL_OUTPUT_DIR/test-commands.md"
TEST_MAP_TXT="$FINAL_OUTPUT_DIR/test-map.txt"
TEST_READINESS_JSON="$FINAL_OUTPUT_DIR/test-readiness.json"
PROJECT_OVERVIEW_OUT="$FINAL_OUTPUT_DIR/project-overview.md"
MANIFEST_OUT="$FINAL_OUTPUT_DIR/manifest.txt"
SOURCE_SNAPSHOT_DIR="$FINAL_OUTPUT_DIR/source"
SOURCE_MANIFEST_OUT="$FINAL_OUTPUT_DIR/source-manifest.txt"
CONFIG_AUDIT_MD="$FINAL_OUTPUT_DIR/config-audit.md"
CONFIG_AUDIT_JSON="$FINAL_OUTPUT_DIR/config-audit.json"

SCRIPTS_DIR="$PROJECT_ROOT/scripts"
if [[ ! -d "$SCRIPTS_DIR" ]]; then
  echo "Pasta scripts não encontrada em: $SCRIPTS_DIR"
  exit 1
fi

RELATIVE_TARGET="$ABS_TARGET"
if [[ "$ABS_TARGET" == "$PROJECT_ROOT"* ]]; then
  RELATIVE_TARGET="${ABS_TARGET#$PROJECT_ROOT/}"
fi

TARGET_FOR_FIND="$ABS_TARGET"
if [[ "$RELATIVE_TARGET" != "$ABS_TARGET" ]]; then
  TARGET_FOR_FIND="$RELATIVE_TARGET"
fi

find_export_files() {
  find "$1" \
    \( -path '*/node_modules/*' -o -path '*/dist/*' -o -path '*/build/*' -o -path '*/coverage/*' -o -path '*/.git/*' -o -path '*/.next/*' -o -path '*/.turbo/*' -o -path '*/.chatgpt-context/*' -o -path '*/.vite/*' \) -prune -o \
    -type f \
    \( -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx" -o -name "*.json" -o -name "*.md" -o -name "*.css" -o -name "*.scss" -o -name "*.sass" -o -name "*.yaml" -o -name "*.yml" \) \
    -print
}

find_source_code_files() {
  find "$1" \
    \( -path '*/node_modules/*' -o -path '*/dist/*' -o -path '*/build/*' -o -path '*/coverage/*' -o -path '*/.git/*' -o -path '*/.next/*' -o -path '*/.turbo/*' -o -path '*/.chatgpt-context/*' -o -path '*/.vite/*' \) -prune -o \
    -type f \
    \( -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx" \) \
    -print
}

copy_source_snapshot() {
  local src_root="$1"
  local dest_root="$2"
  local file rel dest_dir

  rm -rf "$dest_root"
  mkdir -p "$dest_root"

  while IFS= read -r file; do
    rel="${file#$src_root/}"
    dest_dir="$dest_root/$(dirname "$rel")"
    mkdir -p "$dest_dir"
    cp "$file" "$dest_dir/"
  done < <(find_export_files "$src_root" | sort)
}

run_python_step() {
  local label="$1"
  shift
  echo "$label"
  if ! PYTHONUNBUFFERED=1 python3 "$@"; then
    echo "Aviso: falha em etapa opcional: $label" >&2
  fi
}

echo "Limpando snapshot anterior..."
rm -rf "$SOURCE_SNAPSHOT_DIR"

echo "Gerando estrutura..."
cd "$PROJECT_ROOT"
find_export_files "$TARGET_FOR_FIND" | sort > "$TREE_OUT"

echo "Gerando contexto consolidado..."
PYTHONUNBUFFERED=1 python3 "$SCRIPTS_DIR/export-page-context.py" "$ABS_TARGET" "$CONTEXT_OUT"

echo "Copiando snapshot real do source..."
copy_source_snapshot "$ABS_TARGET" "$SOURCE_SNAPSHOT_DIR"

{
  echo "SOURCE SNAPSHOT"
  echo "Root: $ABS_TARGET"
  echo "Destino: $SOURCE_SNAPSHOT_DIR"
  echo
  find "$SOURCE_SNAPSHOT_DIR" -type f | sort | sed "s#^$SOURCE_SNAPSHOT_DIR/##"
} > "$SOURCE_MANIFEST_OUT"

echo "Gerando summary..."
{
  echo "SUMMARY"
  echo "Mode: $MODE"
  echo "Project root: $PROJECT_ROOT"
  echo "Target absolute: $ABS_TARGET"
  echo "Target relative: $RELATIVE_TARGET"
  echo "Output dir: $FINAL_OUTPUT_DIR"
  echo

  TOTAL_EXPORT_FILES="$(find_export_files "$ABS_TARGET" | wc -l | tr -d ' ')"
  TOTAL_SOURCE_FILES="$(find_source_code_files "$ABS_TARGET" | wc -l | tr -d ' ')"

  echo "=== COUNTS ==="
  echo "export_files=$TOTAL_EXPORT_FILES"
  echo "source_files=$TOTAL_SOURCE_FILES"
  echo

  echo "=== BY EXTENSION ==="
  find_export_files "$ABS_TARGET" \
    | sed -E 's#^.*(\.[A-Za-z0-9]+)$#\1#' \
    | sort \
    | uniq -c \
    | sort -nr || true
  echo

  echo "=== DIRECTORIES ==="
  find "$ABS_TARGET" \
    \( -path '*/node_modules/*' -o -path '*/dist/*' -o -path '*/build/*' -o -path '*/coverage/*' -o -path '*/.git/*' -o -path '*/.next/*' -o -path '*/.turbo/*' -o -path '*/.chatgpt-context/*' -o -path '*/.vite/*' \) -prune -o \
    -type d \
    -print \
    | sort || true
  echo

  echo "=== REACT PAGES / COMPONENT CANDIDATES ==="
  grep -RIlE 'export default function|function [A-Z][A-Za-z0-9_]*|const [A-Z][A-Za-z0-9_]*\s*[:=]' "$ABS_TARGET" \
    --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite \
    | sort || true
  echo
} > "$SUMMARY_OUT"

echo "Gerando mapa de imports..."
{
  echo "IMPORTS MAP"
  echo "Root: $ABS_TARGET"
  echo
  grep -RInE '^\s*import\s|require\s*\(' "$ABS_TARGET" \
    --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite || true
} > "$IMPORTS_OUT"

echo "Gerando mapa de hooks..."
{
  echo "HOOKS MAP"
  echo "Root: $ABS_TARGET"
  echo
  grep -RInE '\buse[A-Z][A-Za-z0-9_]+\b' "$ABS_TARGET" \
    --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite || true
} > "$HOOKS_OUT"

echo "Gerando mapa de APIs..."
{
  echo "API MAP"
  echo "Root: $ABS_TARGET"
  echo
  echo "=== Chamadas HTTP / clients ==="
  grep -RInE '\b(fetch|axios|authApi|api)\b|https?://|\.get\(|\.post\(|\.put\(|\.patch\(|\.delete\(' "$ABS_TARGET" \
    --include="*.ts" --include="*.tsx" --include="*.js" --include="*.jsx" \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite || true
  echo
  echo "=== Paths tipo /api/... ou /alguma-rota ==="
  grep -RInoE "[\"']/[A-Za-z0-9._~:/?#\[\]@!$&()*+,;=%-]+" "$ABS_TARGET" \
    --include="*.ts" --include="*.tsx" --include="*.js" --include="*.jsx" \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite \
    | sort -u || true
  echo
} > "$API_OUT"

echo "Gerando mapa de RHF..."
{
  echo "RHF MAP"
  echo "Root: $ABS_TARGET"
  echo
  grep -RInE '\buseForm\b|\bFormProvider\b|\buseFormContext\b|\bController\b|\buseFieldArray\b|\buseWatch\b|\bwatch\s*\(|\breset\s*\(|\bsetValue\s*\(|\bgetValues\s*\(|\btrigger\s*\(' "$ABS_TARGET" \
    --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite || true
} > "$RHF_OUT"

echo "Gerando mapa de componentes..."
PYTHONUNBUFFERED=1 python3 "$SCRIPTS_DIR/export-component-usage.py" "$ABS_TARGET" "$COMPONENTS_OUT"

echo "Gerando mapa de props..."
{
  echo "PROPS MAP"
  echo "Root: $ABS_TARGET"
  echo
  echo "=== Interfaces/types de props ==="
  grep -RInE 'interface .*Props|type .*Props\s*=|type Props\s*=|interface Props' "$ABS_TARGET" \
    --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite || true
  echo
  echo "=== Componentes com props tipadas ==="
  grep -RInE 'React\.FC<|FC<|function [A-Z][A-Za-z0-9_]*\s*\([^)]*:\s*.*Props|const [A-Z][A-Za-z0-9_]*\s*[:=].*\bProps\b' "$ABS_TARGET" \
    --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
    --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build --exclude-dir=coverage --exclude-dir=.git --exclude-dir=.next --exclude-dir=.turbo --exclude-dir=.chatgpt-context --exclude-dir=.vite || true
} > "$PROPS_OUT"

run_python_step "Gerando hotspots." "$SCRIPTS_DIR/export-hotspots.py" "$ABS_TARGET" "$HOTSPOTS_OUT"
run_python_step "Gerando árvore de componentes." "$SCRIPTS_DIR/export-component-tree.py" "$ABS_TARGET" "$COMPONENT_TREE_OUT" "$MODE"
run_python_step "Gerando grafo de dependências." "$SCRIPTS_DIR/export-dependency-graph.py" "$ABS_TARGET" "$DEPENDENCY_GRAPH_OUT"
run_python_step "Gerando render map." "$SCRIPTS_DIR/export-render-map.py" "$ABS_TARGET" "$RENDER_MAP_OUT"
run_python_step "Gerando design system map." "$SCRIPTS_DIR/export-design-system.py" "$ABS_TARGET" "$DESIGN_SYSTEM_OUT"
run_python_step "Gerando prontidão de testes." "$SCRIPTS_DIR/export-test-readiness.py" \
  "$ABS_TARGET" \
  "$TEST_READINESS_MD" \
  "$TEST_PLAN_MD" \
  "$TEST_COMMANDS_MD" \
  "$TEST_MAP_TXT" \
  "$TEST_READINESS_JSON"
run_python_step "Gerando config audit." "$SCRIPTS_DIR/export-config-audit.py" \
  "$ABS_TARGET" \
  "$CONFIG_AUDIT_MD" \
  "$CONFIG_AUDIT_JSON"
run_python_step "Gerando project overview." "$SCRIPTS_DIR/export-project-overview.py" \
  "$SUMMARY_OUT" \
  "$HOTSPOTS_OUT" \
  "$RENDER_MAP_OUT" \
  "$COMPONENT_TREE_OUT" \
  "$DEPENDENCY_GRAPH_OUT" \
  "$TEST_MAP_TXT" \
  "$DESIGN_SYSTEM_OUT" \
  "$PROJECT_OVERVIEW_OUT"

{
  echo "MCP MANIFEST"
  echo "=============================="
  echo "mode=$MODE"
  echo "target=$ABS_TARGET"
  echo "output=$FINAL_OUTPUT_DIR"
  echo
  echo "Arquivos de 1º nível:"
  find "$FINAL_OUTPUT_DIR" -maxdepth 1 -type f | sort | sed 's#^# - #'
  echo
  echo "Conteúdo do snapshot source/:"
  find "$SOURCE_SNAPSHOT_DIR" -type f | sort | sed "s#^$FINAL_OUTPUT_DIR/# - #"
} > "$MANIFEST_OUT"

echo "Gerando zip final..."
rm -f "$ZIP_OUT"
cd "$FINAL_OUTPUT_DIR"
zip -rq "$ZIP_OUT" . -x "*.zip" >/dev/null

echo "Concluído: $ZIP_OUT"