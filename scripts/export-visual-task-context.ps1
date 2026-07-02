param(
  [Parameter(Mandatory=$true)]
  [string]$ProjectPath,

  [Parameter(Mandatory=$true)]
  [string]$ExamplePagePath,

  [Parameter(Mandatory=$false)]
  [string]$OutputRoot = ".chatgpt-context",

  [Parameter(Mandatory=$false)]
  [string]$TaskName = "visual-clone-task"
)

$ErrorActionPreference = "Stop"

function Resolve-FullPath([string]$PathValue) {
  return [System.IO.Path]::GetFullPath((Join-Path (Get-Location) $PathValue))
}

$ProjectFullPath = Resolve-FullPath $ProjectPath
$ExampleFullPath = Resolve-FullPath $ExamplePagePath
$OutputFullPath = Resolve-FullPath $OutputRoot
$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ExportContextScript = Join-Path $ScriptRoot "export-context.ps1"

if (!(Test-Path $ProjectFullPath -PathType Container)) {
  throw "Projeto não encontrado: $ProjectFullPath"
}

if (!(Test-Path $ExampleFullPath -PathType Container)) {
  throw "Página exemplo não encontrada: $ExampleFullPath"
}

if (!(Test-Path $ExportContextScript -PathType Leaf)) {
  throw "Script export-context.ps1 não encontrado em: $ExportContextScript"
}

Write-Host "Exportando contexto do projeto..."
& $ExportContextScript project $ProjectFullPath $OutputFullPath

Write-Host "Exportando contexto da página exemplo..."
& $ExportContextScript page $ExampleFullPath $OutputFullPath

$SafeTaskName = ($TaskName -replace '[^A-Za-z0-9._-]', '-')
$TaskDir = Join-Path $OutputFullPath $SafeTaskName
New-Item -ItemType Directory -Force -Path $TaskDir | Out-Null

$ReadmePath = Join-Path $TaskDir "visual-task-readme.md"
@"
# Visual clone task context

## Objetivo
Usar este pacote como contexto para uma task visual autorizada, em que o Codex deve implementar ou adaptar uma página a partir de print/screenshot/referência visual, seguindo o padrão do projeto local.

## Projeto
$ProjectFullPath

## Página local de exemplo
$ExampleFullPath

## Contextos gerados
- contexto do projeto em: $OutputFullPath
- contexto da página exemplo em: $OutputFullPath

## Como usar com Codex
Informe ao Codex:

1. autorização explícita para alteração visual somente no escopo solicitado
2. print/screenshot da página desejada
3. rota ou pasta destino da implementação
4. página local de exemplo indicada acima
5. para usar a skill `visual-page-cloner`
6. para usar `api-contract-explorer` se a tela precisar de dados reais da API

## Restrições
- não alterar UI/UX fora do escopo autorizado
- não alterar design system compartilhado sem necessidade
- não expor tokens, cookies, secrets ou dados sensíveis
- não executar chamadas destrutivas de API sem autorização explícita
"@ | Set-Content -Encoding UTF8 $ReadmePath

Write-Host "Contexto visual gerado em: $TaskDir"
Write-Host "Arquivo de instruções: $ReadmePath"
