[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$TargetPath,

    [Parameter(Position = 1)]
    [string]$OutputDir = ".chatgpt-context"
)

$ErrorActionPreference = "Stop"

$ProjectRoot = (Get-Location).Path
$ScriptsDir = Join-Path $ProjectRoot "scripts"
$MainScript = Join-Path $ScriptsDir "export-context.ps1"

if (-not (Test-Path $MainScript)) {
    throw "Script principal não encontrado em: $MainScript"
}

& $MainScript "page" $TargetPath $OutputDir
if ($LASTEXITCODE -ne 0) {
    throw "Falha ao executar $MainScript"
}