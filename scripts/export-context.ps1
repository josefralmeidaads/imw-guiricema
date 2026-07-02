[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet("page", "project")]
    [string]$Mode,

    [Parameter(Mandatory = $true, Position = 1)]
    [string]$TargetPath,

    [Parameter(Position = 2)]
    [string]$OutputRoot = ".chatgpt-context"
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

function Write-Utf8File {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Path,

        [Parameter()]
        [AllowEmptyCollection()]
        [AllowEmptyString()]
        [string[]]$Lines = @()
    )

    $dir = Split-Path -Parent $Path
    if ($dir -and -not (Test-Path $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }

    if ($null -eq $Lines) {
        $Lines = @()
    }

    $normalizedLines = @()
    foreach ($line in $Lines) {
        if ($null -eq $line) {
            $normalizedLines += ""
        }
        else {
            $normalizedLines += [string]$line
        }
    }

    $content = [string]::Join([Environment]::NewLine, $normalizedLines)
    [System.IO.File]::WriteAllText($Path, $content, [System.Text.UTF8Encoding]::new($false))
}

function Resolve-FullPath {
    param([Parameter(Mandatory = $true)][string]$PathValue)

    if ([System.IO.Path]::IsPathRooted($PathValue)) {
        return [System.IO.Path]::GetFullPath($PathValue)
    }

    return [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path $PathValue))
}

function Get-RelativePathSafe {
    param(
        [Parameter(Mandatory = $true)][string]$BasePath,
        [Parameter(Mandatory = $true)][string]$TargetPath
    )

    try {
        $baseUri = [System.Uri]((Resolve-FullPath $BasePath).TrimEnd('\') + '\')
        $targetUri = [System.Uri](Resolve-FullPath $TargetPath)
        $relativeUri = $baseUri.MakeRelativeUri($targetUri)
        return [System.Uri]::UnescapeDataString($relativeUri.ToString()).Replace('/', '\')
    }
    catch {
        return $TargetPath
    }
}

function Test-IgnoredPath {
    param([Parameter(Mandatory = $true)][string]$FullName)

    $ignored = @(
        "\node_modules\",
        "\dist\",
        "\build\",
        "\coverage\",
        "\.git\",
        "\.next\",
        "\.turbo\",
        "\.chatgpt-context\",
        "\.vite\"
    )

    foreach ($item in $ignored) {
        if ($FullName -like "*$item*") {
            return $true
        }
    }

    return $false
}

function Get-ExportFiles {
    param([Parameter(Mandatory = $true)][string]$Root)

    $allowed = @(".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".css", ".scss", ".sass", ".yaml", ".yml")

    Get-ChildItem -Path $Root -Recurse -File -Force |
        Where-Object {
            -not (Test-IgnoredPath $_.FullName) -and $allowed -contains $_.Extension.ToLowerInvariant()
        } |
        Sort-Object FullName
}

function Get-SourceCodeFiles {
    param([Parameter(Mandatory = $true)][string]$Root)

    $allowed = @(".ts", ".tsx", ".js", ".jsx")

    Get-ChildItem -Path $Root -Recurse -File -Force |
        Where-Object {
            -not (Test-IgnoredPath $_.FullName) -and $allowed -contains $_.Extension.ToLowerInvariant()
        } |
        Sort-Object FullName
}

function Copy-SourceSnapshot {
    param(
        [Parameter(Mandatory = $true)][string]$SourceRoot,
        [Parameter(Mandatory = $true)][string]$DestinationRoot
    )

    if (Test-Path $DestinationRoot) {
        Remove-Item -Recurse -Force $DestinationRoot
    }

    New-Item -ItemType Directory -Force -Path $DestinationRoot | Out-Null

    $files = Get-ExportFiles -Root $SourceRoot
    foreach ($file in $files) {
        $relative = Get-RelativePathSafe -BasePath $SourceRoot -TargetPath $file.FullName
        $targetFile = Join-Path $DestinationRoot $relative
        $targetDir = Split-Path -Parent $targetFile

        if (-not (Test-Path $targetDir)) {
            New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
        }

        Copy-Item -Force -Path $file.FullName -Destination $targetFile
    }
}

function Get-PythonCommand {
    if (Get-Command py -ErrorAction SilentlyContinue) {
        return @("py", "-3")
    }

    throw "Python 3 não encontrado via 'py'."
}

function Invoke-PythonScript {
    param(
        [Parameter(Mandatory = $true)][string]$ScriptPath,
        [Parameter()][string[]]$Arguments = @(),
        [switch]$Optional
    )

    if (-not (Test-Path $ScriptPath)) {
        if ($Optional) {
            Write-Warning "Script opcional não encontrado: $ScriptPath"
            return $false
        }

        throw "Script obrigatório não encontrado: $ScriptPath"
    }

    $pythonCmd = Get-PythonCommand
    $exe = $pythonCmd[0]
    $baseArgs = @()

    if ($pythonCmd.Count -gt 1) {
        $baseArgs = $pythonCmd[1..($pythonCmd.Count - 1)]
    }

    & $exe @baseArgs $ScriptPath @Arguments

    if ($LASTEXITCODE -ne 0) {
        if ($Optional) {
            Write-Warning "Falha em etapa opcional: $ScriptPath"
            return $false
        }

        throw "Falha ao executar: $ScriptPath"
    }

    return $true
}

function Select-Matches {
    param(
        [Parameter(Mandatory = $true)][System.IO.FileInfo[]]$Files,
        [Parameter(Mandatory = $true)][string]$Pattern
    )

    $result = New-Object System.Collections.Generic.List[string]

    foreach ($file in $Files) {
        try {
            $matches = Select-String -Path $file.FullName -Pattern $Pattern -AllMatches -Encoding UTF8 -ErrorAction Stop
            foreach ($match in $matches) {
                $result.Add(("{0}:{1}: {2}" -f $file.FullName, $match.LineNumber, $match.Line.TrimEnd()))
            }
        }
        catch {
        }
    }

    return $result
}

function Get-ComponentCandidates {
    param([Parameter(Mandatory = $true)][System.IO.FileInfo[]]$Files)

    $pattern = 'export default function|function [A-Z][A-Za-z0-9_]*|const [A-Z][A-Za-z0-9_]*\s*[:=]'
    $found = New-Object System.Collections.Generic.HashSet[string]

    foreach ($file in $Files) {
        try {
            $match = Select-String -Path $file.FullName -Pattern $pattern -Encoding UTF8 -Quiet -ErrorAction Stop
            if ($match) {
                [void]$found.Add($file.FullName)
            }
        }
        catch {
        }
    }

    return $found | Sort-Object
}

$ProjectRoot = (Get-Location).Path
$AbsTarget = Resolve-FullPath $TargetPath
$AbsOutputRoot = Resolve-FullPath $OutputRoot

if (-not (Test-Path $AbsTarget -PathType Container)) {
    throw "Diretório não encontrado: $AbsTarget"
}

$TargetBaseName = Split-Path -Leaf $AbsTarget
$SanitizedName = [regex]::Replace($TargetBaseName, '[^A-Za-z0-9._-]', '-')
$FinalOutputDir = Join-Path $AbsOutputRoot $SanitizedName

New-Item -ItemType Directory -Force -Path $FinalOutputDir | Out-Null

$ContextBaseName = if ($Mode -eq "project") { "project-context.txt" } else { "page-context.txt" }

$ContextOut = Join-Path $FinalOutputDir $ContextBaseName
$ZipOut = Join-Path $FinalOutputDir "$SanitizedName-mcp.zip"
$TreeOut = Join-Path $FinalOutputDir "structure.txt"
$SummaryOut = Join-Path $FinalOutputDir "summary.txt"
$ImportsOut = Join-Path $FinalOutputDir "imports-map.txt"
$HooksOut = Join-Path $FinalOutputDir "hooks-map.txt"
$ApiOut = Join-Path $FinalOutputDir "api-map.txt"
$RhfOut = Join-Path $FinalOutputDir "rhf-map.txt"
$ComponentsOut = Join-Path $FinalOutputDir "components-usage-map.txt"
$PropsOut = Join-Path $FinalOutputDir "props-map.txt"
$HotspotsOut = Join-Path $FinalOutputDir "hotspots.txt"
$ComponentTreeOut = Join-Path $FinalOutputDir "component-tree.txt"
$DependencyGraphOut = Join-Path $FinalOutputDir "dependency-graph.txt"
$RenderMapOut = Join-Path $FinalOutputDir "render-map.txt"
$DesignSystemOut = Join-Path $FinalOutputDir "design-system-map.txt"
$TestReadinessMd = Join-Path $FinalOutputDir "test-readiness.md"
$TestPlanMd = Join-Path $FinalOutputDir "test-plan.md"
$TestCommandsMd = Join-Path $FinalOutputDir "test-commands.md"
$TestMapTxt = Join-Path $FinalOutputDir "test-map.txt"
$TestReadinessJson = Join-Path $FinalOutputDir "test-readiness.json"
$ProjectOverviewOut = Join-Path $FinalOutputDir "project-overview.md"
$ManifestOut = Join-Path $FinalOutputDir "manifest.txt"
$SourceSnapshotDir = Join-Path $FinalOutputDir "source"
$SourceManifestOut = Join-Path $FinalOutputDir "source-manifest.txt"
$ConfigAuditMd = Join-Path $FinalOutputDir "config-audit.md"
$ConfigAuditJson = Join-Path $FinalOutputDir "config-audit.json"

$ScriptsDir = Join-Path $ProjectRoot "scripts"
if (-not (Test-Path $ScriptsDir -PathType Container)) {
    throw "Pasta scripts não encontrada em: $ScriptsDir"
}

$ExportFiles = @(Get-ExportFiles -Root $AbsTarget)
$SourceFiles = @(Get-SourceCodeFiles -Root $AbsTarget)

Write-Host "Limpando snapshot anterior..."
if (Test-Path $SourceSnapshotDir) {
    Remove-Item -Recurse -Force $SourceSnapshotDir
}

Write-Host "Gerando estrutura..."
$treeLines = $ExportFiles | ForEach-Object { $_.FullName }
Write-Utf8File -Path $TreeOut -Lines $treeLines

Write-Host "Gerando contexto consolidado..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-page-context.py") -Arguments @($AbsTarget, $ContextOut) | Out-Null

Write-Host "Copiando snapshot real do source..."
Copy-SourceSnapshot -SourceRoot $AbsTarget -DestinationRoot $SourceSnapshotDir

$sourceManifestLines = New-Object System.Collections.Generic.List[string]
$sourceManifestLines.Add("SOURCE SNAPSHOT")
$sourceManifestLines.Add("Root: $AbsTarget")
$sourceManifestLines.Add("Destino: $SourceSnapshotDir")
$sourceManifestLines.Add("")

Get-ChildItem -Path $SourceSnapshotDir -Recurse -File | Sort-Object FullName | ForEach-Object {
    $sourceManifestLines.Add((Get-RelativePathSafe -BasePath $SourceSnapshotDir -TargetPath $_.FullName))
}

Write-Utf8File -Path $SourceManifestOut -Lines @($sourceManifestLines.ToArray())

Write-Host "Gerando summary..."
$summaryLines = New-Object System.Collections.Generic.List[string]
$summaryLines.Add("SUMMARY")
$summaryLines.Add("Mode: $Mode")
$summaryLines.Add("Project root: $ProjectRoot")
$summaryLines.Add("Target absolute: $AbsTarget")
$summaryLines.Add("Target relative: $(Get-RelativePathSafe -BasePath $ProjectRoot -TargetPath $AbsTarget)")
$summaryLines.Add("Output dir: $FinalOutputDir")
$summaryLines.Add("")
$summaryLines.Add("=== COUNTS ===")
$summaryLines.Add("export_files=$($ExportFiles.Count)")
$summaryLines.Add("source_files=$($SourceFiles.Count)")
$summaryLines.Add("")
$summaryLines.Add("=== BY EXTENSION ===")

$extGroups = $ExportFiles |
    Group-Object { $_.Extension.ToLowerInvariant() } |
    Sort-Object @{ Expression = "Count"; Descending = $true }, @{ Expression = "Name"; Descending = $false }

foreach ($group in $extGroups) {
    $summaryLines.Add(("{0,5} {1}" -f $group.Count, $group.Name))
}

$summaryLines.Add("")
$summaryLines.Add("=== DIRECTORIES ===")

Get-ChildItem -Path $AbsTarget -Recurse -Directory -Force |
    Where-Object { -not (Test-IgnoredPath $_.FullName) } |
    Sort-Object FullName |
    ForEach-Object {
        $summaryLines.Add($_.FullName)
    }

$summaryLines.Add("")
$summaryLines.Add("=== REACT PAGES / COMPONENT CANDIDATES ===")

foreach ($item in Get-ComponentCandidates -Files $SourceFiles) {
    $summaryLines.Add($item)
}

$summaryLines.Add("")
Write-Utf8File -Path $SummaryOut -Lines @($summaryLines.ToArray())

Write-Host "Gerando mapa de imports..."
$importsLines = @("IMPORTS MAP", "Root: $AbsTarget", "") + (Select-Matches -Files $SourceFiles -Pattern '^\s*import\s|require\s*\(')
Write-Utf8File -Path $ImportsOut -Lines $importsLines

Write-Host "Gerando mapa de hooks..."
$hooksLines = @("HOOKS MAP", "Root: $AbsTarget", "") + (Select-Matches -Files $SourceFiles -Pattern '\buse[A-Z][A-Za-z0-9_]+\b')
Write-Utf8File -Path $HooksOut -Lines $hooksLines

Write-Host "Gerando mapa de APIs..."
$apiLines = New-Object System.Collections.Generic.List[string]
$apiLines.Add("API MAP")
$apiLines.Add("Root: $AbsTarget")
$apiLines.Add("")
$apiLines.Add("=== Chamadas HTTP / clients ===")
$apiMatches = Select-Matches -Files $SourceFiles -Pattern '\b(fetch|axios|authApi|api)\b|https?://|\.get\(|\.post\(|\.put\(|\.patch\(|\.delete\('
foreach ($line in $apiMatches) {
    $apiLines.Add($line)
}
$apiLines.Add("")
$apiLines.Add("=== Paths tipo /api/... ou /alguma-rota ===")
$routeMatches = Select-Matches -Files $SourceFiles -Pattern '["'']/[A-Za-z0-9._~:/?#\[\]@!$&()*+,;=%-]+'
foreach ($line in $routeMatches | Sort-Object -Unique) {
    $apiLines.Add($line)
}
$apiLines.Add("")
Write-Utf8File -Path $ApiOut -Lines @($apiLines.ToArray())

Write-Host "Gerando mapa de RHF..."
$rhfPattern = '\buseForm\b|\bFormProvider\b|\buseFormContext\b|\bController\b|\buseFieldArray\b|\buseWatch\b|\bwatch\s*\(|\breset\s*\(|\bsetValue\s*\(|\bgetValues\s*\(|\btrigger\s*\('
$rhfLines = @("RHF MAP", "Root: $AbsTarget", "") + (Select-Matches -Files $SourceFiles -Pattern $rhfPattern)
Write-Utf8File -Path $RhfOut -Lines $rhfLines

Write-Host "Gerando mapa de componentes..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-component-usage.py") -Arguments @($AbsTarget, $ComponentsOut) | Out-Null

Write-Host "Gerando mapa de props..."
$propsLines = New-Object System.Collections.Generic.List[string]
$propsLines.Add("PROPS MAP")
$propsLines.Add("Root: $AbsTarget")
$propsLines.Add("")
$propsLines.Add("=== Interfaces/types de props ===")
$propsTypeMatches = Select-Matches -Files $SourceFiles -Pattern 'interface .*Props|type .*Props\s*=|type Props\s*=|interface Props'
foreach ($line in $propsTypeMatches) {
    $propsLines.Add($line)
}
$propsLines.Add("")
$propsLines.Add("=== Componentes com props tipadas ===")
$typedPropsMatches = Select-Matches -Files $SourceFiles -Pattern 'React\.FC<|FC<|function [A-Z][A-Za-z0-9_]*\s*\([^)]*:\s*.*Props|const [A-Z][A-Za-z0-9_]*\s*[:=].*\bProps\b'
foreach ($line in $typedPropsMatches) {
    $propsLines.Add($line)
}
Write-Utf8File -Path $PropsOut -Lines @($propsLines.ToArray())

Write-Host "Gerando hotspots..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-hotspots.py") -Arguments @($AbsTarget, $HotspotsOut) | Out-Null

Write-Host "Gerando árvore de componentes..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-component-tree.py") -Arguments @($AbsTarget, $ComponentTreeOut, $Mode) | Out-Null

Write-Host "Gerando grafo de dependências..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-dependency-graph.py") -Arguments @($AbsTarget, $DependencyGraphOut) | Out-Null

Write-Host "Gerando render map..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-render-map.py") -Arguments @($AbsTarget, $RenderMapOut) | Out-Null

Write-Host "Gerando design system map..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-design-system.py") -Arguments @($AbsTarget, $DesignSystemOut) | Out-Null

Write-Host "Gerando prontidão de testes..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-test-readiness.py") -Arguments @(
    $AbsTarget,
    $TestReadinessMd,
    $TestPlanMd,
    $TestCommandsMd,
    $TestMapTxt,
    $TestReadinessJson
) | Out-Null

Write-Host "Gerando config audit..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-config-audit.py") -Arguments @(
    $AbsTarget,
    $ConfigAuditMd,
    $ConfigAuditJson
) | Out-Null

Write-Host "Gerando project overview..."
Invoke-PythonScript -ScriptPath (Join-Path $ScriptsDir "export-project-overview.py") -Arguments @(
    $SummaryOut,
    $HotspotsOut,
    $RenderMapOut,
    $ComponentTreeOut,
    $DependencyGraphOut,
    $TestMapTxt,
    $DesignSystemOut,
    $ProjectOverviewOut
) | Out-Null

$manifestLines = New-Object System.Collections.Generic.List[string]
$manifestLines.Add("MCP MANIFEST")
$manifestLines.Add("==============================")
$manifestLines.Add("mode=$Mode")
$manifestLines.Add("target=$AbsTarget")
$manifestLines.Add("output=$FinalOutputDir")
$manifestLines.Add("")
$manifestLines.Add("Arquivos de 1º nível:")

Get-ChildItem -Path $FinalOutputDir -File | Sort-Object FullName | ForEach-Object {
    $manifestLines.Add(" - $($_.FullName)")
}

$manifestLines.Add("")
$manifestLines.Add("Conteúdo do snapshot source/:")

Get-ChildItem -Path $SourceSnapshotDir -Recurse -File | Sort-Object FullName | ForEach-Object {
    $manifestLines.Add(" - $(Get-RelativePathSafe -BasePath $FinalOutputDir -TargetPath $_.FullName)")
}

Write-Utf8File -Path $ManifestOut -Lines @($manifestLines.ToArray())

Write-Host "Gerando zip final..."
if (Test-Path $ZipOut) {
    Remove-Item -Force $ZipOut
}

$itemsToZip = Get-ChildItem -Path $FinalOutputDir -Force | Where-Object { $_.FullName -ne $ZipOut }
if ($itemsToZip.Count -gt 0) {
    Compress-Archive -Path $itemsToZip.FullName -DestinationPath $ZipOut -Force
}

Write-Host "Concluído: $ZipOut"