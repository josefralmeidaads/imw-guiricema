#!/usr/bin/env bash
set -euo pipefail

PROJECT_PATH="${1:-}"
EXAMPLE_PAGE_PATH="${2:-}"
OUTPUT_ROOT="${3:-.chatgpt-context}"
TASK_NAME="${4:-visual-clone-task}"

usage() {
  cat <<USAGE
Uso:
  ./scripts/export-visual-task-context.sh <project-path> <example-page-path> [output-root] [task-name]

Exemplo:
  ./scripts/export-visual-task-context.sh . ./src/pages/app/RelatorioValidacaoBaseId ./.chatgpt-context clone-relatorio-print
USAGE
}

if [[ -z "$PROJECT_PATH" || -z "$EXAMPLE_PAGE_PATH" ]]; then
  usage
  exit 1
fi

if [[ ! -d "$PROJECT_PATH" ]]; then
  echo "Projeto não encontrado: $PROJECT_PATH" >&2
  exit 1
fi

if [[ ! -d "$EXAMPLE_PAGE_PATH" ]]; then
  echo "Página exemplo não encontrada: $EXAMPLE_PAGE_PATH" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXPORT_CONTEXT_SCRIPT="$SCRIPT_DIR/export-context.sh"

if [[ ! -f "$EXPORT_CONTEXT_SCRIPT" ]]; then
  echo "Script export-context.sh não encontrado em: $EXPORT_CONTEXT_SCRIPT" >&2
  exit 1
fi

PROJECT_FULL_PATH="$(cd "$PROJECT_PATH" && pwd)"
EXAMPLE_FULL_PATH="$(cd "$EXAMPLE_PAGE_PATH" && pwd)"
OUTPUT_FULL_PATH="$(mkdir -p "$OUTPUT_ROOT" && cd "$OUTPUT_ROOT" && pwd)"
SAFE_TASK_NAME="$(printf '%s' "$TASK_NAME" | sed 's/[^A-Za-z0-9._-]/-/g')"
TASK_DIR="$OUTPUT_FULL_PATH/$SAFE_TASK_NAME"

mkdir -p "$TASK_DIR"

echo "Exportando contexto do projeto..."
"$EXPORT_CONTEXT_SCRIPT" project "$PROJECT_FULL_PATH" "$OUTPUT_FULL_PATH"

echo "Exportando contexto da página exemplo..."
"$EXPORT_CONTEXT_SCRIPT" page "$EXAMPLE_FULL_PATH" "$OUTPUT_FULL_PATH"

cat > "$TASK_DIR/visual-task-readme.md" <<README
# Visual clone task context

## Objetivo
Usar este pacote como contexto para uma task visual autorizada, em que o Codex deve implementar ou adaptar uma página a partir de print/screenshot/referência visual, seguindo o padrão do projeto local.

## Projeto
$PROJECT_FULL_PATH

## Página local de exemplo
$EXAMPLE_FULL_PATH

## Contextos gerados
- contexto do projeto em: $OUTPUT_FULL_PATH
- contexto da página exemplo em: $OUTPUT_FULL_PATH

## Como usar com Codex
Informe ao Codex:

1. autorização explícita para alteração visual somente no escopo solicitado
2. print/screenshot da página desejada
3. rota ou pasta destino da implementação
4. página local de exemplo indicada acima
5. para usar a skill \`visual-page-cloner\`
6. para usar \`api-contract-explorer\` se a tela precisar de dados reais da API

## Restrições
- não alterar UI/UX fora do escopo autorizado
- não alterar design system compartilhado sem necessidade
- não expor tokens, cookies, secrets ou dados sensíveis
- não executar chamadas destrutivas de API sem autorização explícita
README

echo "Contexto visual gerado em: $TASK_DIR"
echo "Arquivo de instruções: $TASK_DIR/visual-task-readme.md"
