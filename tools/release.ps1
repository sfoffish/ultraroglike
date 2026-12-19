# 一键发版：升版本号 -> 重建网页包 -> 提交打标签 -> 等 CI 出 APK -> 建 Release 上传
#
# 用法：
#   powershell -ExecutionPolicy Bypass -File tools\release.ps1 -Version 0.3.0
#   powershell -ExecutionPolicy Bypass -File tools\release.ps1 -Version 0.3.0 -Apk release\xxx.apk   # 用现成 APK，不等 CI
#   powershell -ExecutionPolicy Bypass -File tools\release.ps1 -Version 0.3.0 -DryRun               # 只检查不写入
#   ... -Notes '飞鸟四机实装;图鉴词条完善' -MinVersion 0.2.0   # 写进 version.json：更新说明、最低支持版本
#   ... -Proxy http://127.0.0.1:7897    # 需要代理才能访问 GitHub 时
#
# 前置：本地已配置 github.com 凭据（git push 能直接推），工作区干净。

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Version,
    [string]$Apk = '',
    [string]$Proxy = '',
    [string]$Notes = '',
    [string]$MinVersion = '',
    [switch]$DryRun,
    [switch]$SkipWait
)

$ErrorActionPreference = 'Stop'
function Info($m) { Write-Host $m -ForegroundColor Cyan }
function Ok($m) { Write-Host $m -ForegroundColor Green }
function Warn($m) { Write-Host $m -ForegroundColor Yellow }
function Fail($m) { Write-Host $m -ForegroundColor Red; exit 1 }

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$repo = 'sfoffish/ultraroglike'
$tag = "v$Version"
$zipName = "光之羁绊：同行-$tag.zip"
$zipPath = Join-Path $root "release\$zipName"

# ---------- 基本检查 ----------
if ($Version -notmatch '^\d+\.\d+\.\d+$') { Fail "版本号要写成 0.3.0 这种格式，收到：$Version" }

$dirty = git status --porcelain
if ($dirty) {
    Warn '工作区不干净：'
    $dirty | ForEach-Object { Write-Host "    $_" -ForegroundColor DarkGray }
    Fail '请先提交或还原改动再发版。'
}
Ok '工作区干净'

if (git tag -l $tag) { Fail "标签 $tag 已存在。换一个版本号，或先删除旧标签。" }

# ---------- 版本号：version.json 是唯一来源（Android 构建也读它） ----------
$versionPath = Join-Path $root 'version.json'
$prevVersion = $null
if (Test-Path $versionPath) {
    try { $prevVersion = Get-Content $versionPath -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $prevVersion = $null }
}
$curName = if ($prevVersion -and $prevVersion.version) { [string]$prevVersion.version } else { '0.0.0' }
$curCode = if ($prevVersion -and $prevVersion.code) { [int]$prevVersion.code } else { 0 }
Info "当前版本：$curName (versionCode $curCode)  ->  $Version (versionCode $($curCode + 1))"

# 没显式指定就沿用上次的最低支持版本，避免一次发版把所有人都强制升级
$minVer = if ($MinVersion) { $MinVersion } elseif ($prevVersion -and $prevVersion.minVersion) { $prevVersion.minVersion } else { $Version }
if ($minVer -notmatch '^\d+\.\d+\.\d+$') { Fail "MinVersion 要写成 0.2.0 这种格式，收到：$minVer" }
if ([version]$minVer -gt [version]$Version) { Fail "MinVersion（$minVer）不能高于本次版本 $Version" }

if ($DryRun) {
    Info "[DryRun] 将改写 version.json（$Version / versionCode $($curCode + 1) / 最低 $minVer）与 package.json"
    Info "[DryRun] 将重建 release\$zipName"
    Info "[DryRun] 将提交、打标签 $tag、推送、等 CI、建/补 Release"
    Ok 'DryRun 结束，未写入任何文件'
    exit 0
}

# ---------- version.json / package.json ----------
$noteList = @()
if ($Notes) { $noteList = @($Notes -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }

$verObj = [ordered]@{
    version    = $Version
    code       = $curCode + 1
    date       = (Get-Date -Format 'yyyy-MM-dd')
    minVersion = $minVer
    notes      = $noteList
    # 发布页地址：CI 构建的 APK 叫 ultraroge-<version>.apk，旧脚本叫过 -debug，统一指向 Release 页面最稳
    apk        = "https://github.com/$repo/releases/latest"
    web        = "https://github.com/$repo/releases/latest"
}
[System.IO.File]::WriteAllText($versionPath, ($verObj | ConvertTo-Json -Depth 4), (New-Object System.Text.UTF8Encoding($false)))

# package.json 的 version 以前从来没跟着升过，顺手对齐
$pkgPath = Join-Path $root 'package.json'
$pkgText = [System.IO.File]::ReadAllText($pkgPath, [System.Text.Encoding]::UTF8)
$pkgText = $pkgText -replace '"version"\s*:\s*"[^"]*"', ('"version": "{0}"' -f $Version)
[System.IO.File]::WriteAllText($pkgPath, $pkgText, (New-Object System.Text.UTF8Encoding($false)))
Ok "version.json / package.json 已写入 $Version（最低支持 $minVer，说明 $($noteList.Count) 条）"

# ---------- 重建网页包 ----------
$stage = Join-Path $env:TEMP ("ultraroge-release-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
$out = Join-Path $stage '光之羁绊：同行'
New-Item -ItemType Directory -Path $out -Force | Out-Null

Copy-Item (Join-Path $root 'index.html') -Destination $out
Copy-Item (Join-Path $root 'version.json') -Destination $out   # 客户端自查版本用，必须跟着包走
foreach ($f in @('serve.py', 'serve-node.mjs', 'serve.ps1')) { Copy-Item (Join-Path $root $f) -Destination $out }
Copy-Item (Join-Path $root 'start.bat') -Destination (Join-Path $out '开始游戏.bat')
foreach ($d in @('css', 'js', 'data')) { Copy-Item (Join-Path $root $d) -Destination $out -Recurse }
# 只收运行时资源：assets/ref、assets/raw、assets/art_hd 是本地素材（1.6 GB 级），绝不能进发布包
New-Item -ItemType Directory -Path (Join-Path $out 'assets') -Force | Out-Null
foreach ($d in @('art', 'bg')) { Copy-Item (Join-Path $root "assets\$d") -Destination (Join-Path $out "assets\$d") -Recurse }
$readme = Join-Path $root 'release\光之羁绊：同行\说明.txt'
if (Test-Path $readme) { Copy-Item $readme -Destination $out }

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
# 用项目的 mkzip（正斜杠路径、UTF-8 文件名），不要退回 .NET ZipFile / Compress-Archive
& node (Join-Path $root 'tools\mkzip.mjs') $out $zipPath
if ($LASTEXITCODE -ne 0) { Fail '网页包打包失败' }
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
Ok ("网页包已重建：release\{0}（{1:N2} MB）" -f $zipName, ((Get-Item $zipPath).Length / 1MB))

# ---------- 提交 + 打标签 + 推送 ----------
$msg = "release $tag`n`n- 版本号 $Version（versionCode $($curCode + 1)）`n- 重建网页版成品包"
$msgFile = Join-Path $env:TEMP ("ultraroge-msg-" + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.txt')
[System.IO.File]::WriteAllText($msgFile, $msg, (New-Object System.Text.UTF8Encoding($false)))

git add -A
git commit -F $msgFile | Out-Null
Remove-Item $msgFile -Force -ErrorAction SilentlyContinue
git tag $tag
Ok "已提交并打标签 $tag"

$pushArgs = @()
if ($Proxy) { $pushArgs += @('-c', "http.proxy=$Proxy") }
# Windows PowerShell 5.1 会把 git 写到 stderr 的进度当成错误；这里临时放宽，只看退出码
$pushPref = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
& git @pushArgs push origin main 2>&1 | Out-Null
$mainCode = $LASTEXITCODE
& git @pushArgs push origin $tag 2>&1 | Out-Null
$tagCode = $LASTEXITCODE
$ErrorActionPreference = $pushPref
if ($mainCode -ne 0) { Fail '推送 main 失败。' }
if ($tagCode -ne 0) { Fail "推送标签 $tag 失败。" }
Ok "已推送 main 与 $tag"

$sha = (git rev-parse HEAD).Trim()
Info "提交：$sha"

# ---------- GitHub 凭据 / 客户端 ----------
function Get-Token {
    $oldPrompt = $env:GIT_TERMINAL_PROMPT
    $env:GIT_TERMINAL_PROMPT = '0'
    try { $lines = "protocol=https`nhost=github.com`n`n" | git credential fill 2>$null } catch { $lines = @() }
    $env:GIT_TERMINAL_PROMPT = $oldPrompt
    $tok = ($lines | Where-Object { $_ -like 'password=*' }) -replace '^password=', ''
    if (-not $tok) { Fail '拿不到 GitHub 凭据，请先用 git push 登录一次。' }
    return $tok
}
$token = Get-Token
$headers = @{ Authorization = "Bearer $token"; Accept = 'application/vnd.github+json'; 'User-Agent' = 'ultraroge-release' }
$apiBase = "https://api.github.com/repos/$repo"
$irm = @{ Headers = $headers }
if ($Proxy) { $irm['Proxy'] = $Proxy }

# Windows PowerShell 5.1 默认没加载 System.Net.Http，显式引入
try { Add-Type -AssemblyName System.Net.Http -ErrorAction Stop } catch { Fail '加载 System.Net.Http 失败，请确认 .NET Framework 4.5+ 可用。' }

$httpHandler = New-Object System.Net.Http.HttpClientHandler
$httpHandler.AllowAutoRedirect = $false
if ($Proxy) {
    $httpHandler.Proxy = New-Object System.Net.WebProxy($Proxy)
    $httpHandler.UseProxy = $true
}
$http = New-Object System.Net.Http.HttpClient($httpHandler)
$http.DefaultRequestHeaders.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer', $token)
$http.DefaultRequestHeaders.Accept.Add((New-Object System.Net.Http.Headers.MediaTypeWithQualityHeaderValue('application/vnd.github+json')))
$http.DefaultRequestHeaders.UserAgent.ParseAdd('ultraroge-release')

# ---------- 等 CI 出 APK ----------
$apkPath = ''
if ($Apk) {
    if (-not (Test-Path $Apk)) { Fail "找不到 APK：$Apk" }
    $apkPath = (Resolve-Path $Apk).Path
    Ok "使用指定 APK：$apkPath"
}
elseif ($SkipWait) {
    Warn 'SkipWait：不下载 APK，Release 里将只有网页包'
}
else {
    Info '等待 GitHub Actions 构建 APK（最多 15 分钟）...'
    $artifact = $null
    $deadline = (Get-Date).AddMinutes(15)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 10
        $runs = Invoke-RestMethod @irm -Uri "$apiBase/actions/runs?head_sha=$sha" -Method Get
        $run = $runs.workflow_runs | Where-Object { $_.head_sha -eq $sha } | Select-Object -First 1
        if (-not $run) { Write-Host '.' -NoNewline; continue }
        if ($run.status -eq 'completed') {
            if ($run.conclusion -ne 'success') { Fail "CI 构建失败：$($run.html_url)" }
            $arts = Invoke-RestMethod @irm -Uri "$apiBase/actions/runs/$($run.id)/artifacts" -Method Get
            $artifact = $arts.artifacts | Where-Object { $_.name -like '*apk*' } | Select-Object -First 1
            break
        }
        Write-Host '.' -NoNewline
    }
    Write-Host ''
    if (-not $artifact) { Fail '等不到 CI 产物。可稍后手动下载 APK 再用 -Apk 重跑。' }

    Info "下载 APK：$($artifact.name)"
    $resp = $http.GetAsync("$apiBase/actions/artifacts/$($artifact.id)/zip").Result
    if (-not $resp.IsSuccessStatusCode -and [int]$resp.StatusCode -ne 302) {
        Fail "下载失败：HTTP $([int]$resp.StatusCode)"
    }
    $loc = $resp.Headers.Location.ToString()
    $wc = New-Object System.Net.WebClient
    if ($Proxy) { $wc.Proxy = New-Object System.Net.WebProxy($Proxy) }

    $tmpZip = Join-Path $env:TEMP ("ultraroge-apk-" + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.zip')
    $wc.DownloadFile($loc, $tmpZip)

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $inner = Join-Path $env:TEMP ("ultraroge-apk-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
    [System.IO.Compression.ZipFile]::ExtractToDirectory($tmpZip, $inner)
    $found = Get-ChildItem $inner -Filter '*.apk' -Recurse | Select-Object -First 1
    if (-not $found) { Fail '下载的压缩包里没有 apk' }
    $apkPath = Join-Path $root "release\ultraroge-$tag-debug.apk"
    Copy-Item $found.FullName $apkPath -Force
    Remove-Item $tmpZip, $inner -Recurse -Force -ErrorAction SilentlyContinue
    Ok ("APK 已下载：release\ultraroge-{0}-debug.apk（{1:N2} MB）" -f $tag, ((Get-Item $apkPath).Length / 1MB))
}

# ---------- Release：CI 会自动建 vX，有就复用，没有再手动建 ----------
$release = $null
try { $release = Invoke-RestMethod @irm -Uri "$apiBase/releases/tags/$tag" -Method Get } catch { $release = $null }
if (-not $release) {
    Info 'CI 尚未创建 Release，手动创建...'
    $relBody = @"
## 安卓安装包 + Windows 网页版

**Android**：``ultraroge-$Version.apk``（Android 8.0+，允许未知来源安装即可，无需联网）
**Windows / 浏览器**：``$zipName``，解压后双击 ``开始游戏.bat``
"@
    $relPayload = @{ tag_name = $tag; name = "光之羁绊：同行 $tag"; body = $relBody; draft = $false; prerelease = $false } | ConvertTo-Json
    # Windows PowerShell 5.1 会把字符串 body 按 ANSI 发送，中文会变成问号；显式用 UTF-8 字节
    $release = Invoke-RestMethod @irm -Uri "$apiBase/releases" -Method Post -Body ([System.Text.Encoding]::UTF8.GetBytes($relPayload)) -ContentType 'application/json; charset=utf-8'
    Ok "Release 已创建：$($release.html_url)"
} else {
    Ok "复用已有 Release：$($release.html_url)"
}

# ---------- 上传附件 ----------
function Upload-Asset($filePath, $assetName) {
    $bytes = [System.IO.File]::ReadAllBytes($filePath)
    $content = New-Object System.Net.Http.ByteArrayContent(,$bytes)
    $content.Headers.ContentType = New-Object System.Net.Http.Headers.MediaTypeHeaderValue('application/octet-stream')
    $url = "https://uploads.github.com/repos/$repo/releases/$($release.id)/assets?name=$assetName"
    $resp = $http.PostAsync($url, $content).Result
    if (-not $resp.IsSuccessStatusCode) {
        $text = $resp.Content.ReadAsStringAsync().Result
        Fail "上传 $assetName 失败：HTTP $([int]$resp.StatusCode) $text"
    }
    $obj = $resp.Content.ReadAsStringAsync().Result | ConvertFrom-Json
    Ok ("  上传完成：{0}（{1:N2} MB）" -f $assetName, ($obj.size / 1MB))
}
function Get-ReleaseAssets {
    return @(Invoke-RestMethod @irm -Uri "$apiBase/releases/$($release.id)/assets" -Method Get)
}
function Remove-ReleaseAsset($assetName) {
    foreach ($a in (Get-ReleaseAssets)) {
        if ($a.name -eq $assetName) {
            Invoke-RestMethod @irm -Uri "$apiBase/releases/assets/$($a.id)" -Method Delete | Out-Null
            Ok "  已移除旧附件：$assetName"
        }
    }
}

$assets = Get-ReleaseAssets
if (@($assets | Where-Object { $_.name -like '*.apk' }).Count -gt 0) {
    Ok '  Release 已有 APK（CI 产物），不重复上传'
} elseif ($apkPath) {
    Upload-Asset $apkPath "ultraroge-$Version.apk"
} else {
    Warn '  Release 里没有 APK 可上传（既没等到 CI 产物，也没传 -Apk）'
}

Remove-ReleaseAsset "ultraroge-$tag-web.zip"
Upload-Asset $zipPath "ultraroge-$tag-web.zip"
$assets = Get-ReleaseAssets
if (@($assets | Where-Object { $_.name -eq 'version.json' }).Count -eq 0) {
    # 挂在 Release 上，客户端就能从 releases/latest/download/version.json 读到最新版本
    Upload-Asset (Join-Path $root 'version.json') 'version.json'
}

Write-Host ''
Ok '发版完成'
Write-Host "  代码：$sha" -ForegroundColor DarkGray
Write-Host "  Release：$($release.html_url)" -ForegroundColor Green
Write-Host "  APK 本地副本：$(if ($apkPath) { $apkPath } else { '（无）' })" -ForegroundColor DarkGray
Write-Host "  网页包：$zipPath" -ForegroundColor DarkGray
