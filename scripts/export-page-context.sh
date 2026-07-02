#!/usr/bin/env bash
set -euo pipefail

ORIGINAL_DIR="$(pwd)"
trap 'cd "$ORIGINAL_DIR"' EXIT

TARGET_PATH="${1:-}"
OUTPUT_DIR="${2:-.chatgpt-context}"

if [[ -z "$TARGET_PATH" ]]; then
  echo "Uso: ./scripts/export-page-context.sh <caminho-da-pagina> [output-dir]"
  exit 1
fi

PROJECT_ROOT="$(pwd)"
SCRIPT_DIR="$PROJECT_ROOT/scripts"
MAIN_SCRIPT="$SCRIPT_DIR/export-context.sh"

if [[ ! -f "$MAIN_SCRIPT" ]]; then
  echo "Script principal não encontrado em: $MAIN_SCRIPT"
  exit 1
fi

bash "$MAIN_SCRIPT" page "$TARGET_PATH" "$OUTPUT_DIR"
