# 把游戏文件同步进 Android 的 assets/www（本地构建前跑一次）
# 用法：powershell -ExecutionPolicy Bypass -File android\sync-assets.ps1
$ErrorActionPreference = 'Stop'

$androidDir = $PSScriptRoot
$repoRoot = Split-Path -Parent $androidDir
$dest = Join-Path $androidDir 'app\src\main\assets\www'

if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
New-Item -ItemType Directory -Path $dest -Force | Out-Null

$items = @('index.html', 'css', 'js', 'data', 'assets')
foreach ($item in $items) {
    $src = Join-Path $repoRoot $item
    if (-not (Test-Path $src)) { throw "缺少 $item" }
    Copy-Item $src -Destination $dest -Recurse -Force
}

$count = (Get-ChildItem $dest -Recurse -File).Count
Write-Host "已同步 $count 个文件 -> $dest" -ForegroundColor Green
