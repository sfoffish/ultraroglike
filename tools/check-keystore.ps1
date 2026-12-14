<#
.SYNOPSIS
    校验本地 APK 签名私钥是不是「官方那一把」。

.DESCRIPTION
    换钥之后最容易犯的错，是把旧钥（或旧钥的备份）又摆回了 android/keystore/。
    build.gradle 只检查文件存不存在、密码对不对，不检查「是哪把钥」——所以拿错钥匙
    会一路顺利构建，产出装不上的 APK。这个脚本在构建前把关，比对
    android/keystore/README.md 里记录的官方指纹。

.PARAMETER Keystore
    keystore 文件路径，默认 android/keystore/ultraroge.jks（相对仓库根）。

.PARAMETER PropertiesFile
    keystore.properties 路径，默认 android/keystore/keystore.properties。
    存在则从中读 storePassword / keyAlias，省得手输。

.PARAMETER StorePassword
    直接给密码，优先于 properties 文件。

.PARAMETER Alias
    直接给别名，优先于 properties 文件。

.PARAMETER KeytoolPath
    指定 keytool.exe，默认自动找 PATH / JAVA_HOME / Program Files\Java。

.PARAMETER EmitBase64
    校验通过后，顺带输出 ANDROID_KEYSTORE_BASE64 的值（更新 Actions Secrets 用）。

.EXAMPLE
    pwsh tools/check-keystore.ps1

.EXAMPLE
    pwsh tools/check-keystore.ps1 -EmitBase64
#>
[CmdletBinding()]
param(
    [string]$Keystore = 'android/keystore/ultraroge.jks',
    [string]$PropertiesFile = 'android/keystore/keystore.properties',
    [string]$StorePassword,
    [string]$Alias,
    [string]$KeytoolPath,
    [switch]$EmitBase64
)

$ErrorActionPreference = 'Stop'

# 官方新钥指纹，与 android/keystore/README.md 的密钥轮换记录保持一致
$ExpectedSha256 = '17:55:CC:6B:2A:89:6C:42:09:D4:94:28:15:5C:1C:46:AB:64:8E:58:30:11:05:2E:80:E0:92:7C:B5:41:FB:97'

$RepoRoot = Split-Path $PSScriptRoot -Parent
function Resolve-RepoPath([string]$p) {
    if ([IO.Path]::IsPathRooted($p)) { return $p }
    return (Join-Path $RepoRoot $p)
}
function Normalize-Fingerprint([string]$fp) {
    return (($fp -replace ':', '') -replace '\s', '').ToLowerInvariant()
}

$keystorePath = Resolve-RepoPath $Keystore
$propsPath = Resolve-RepoPath $PropertiesFile

if (-not (Test-Path -LiteralPath $keystorePath)) {
    Write-Host "找不到签名私钥：$keystorePath" -ForegroundColor Yellow
    Write-Host ''
    Write-Host '从做密钥轮换的那台机器拷两个文件过来（都在 .gitignore 里，不会入库）：'
    Write-Host "  $keystorePath"
    Write-Host "  $propsPath"
    Write-Host ''
    Write-Host '拷贝后重跑本脚本确认是官方那把钥，再构建。'
    exit 2
}

# 密码 / 别名：命令行参数 > keystore.properties
if (Test-Path -LiteralPath $propsPath) {
    foreach ($line in Get-Content -LiteralPath $propsPath) {
        if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
        $k, $v = $line -split '=', 2
        $k = $k.Trim(); $v = $v.Trim()
        if ($k -eq 'storePassword' -and -not $StorePassword) { $StorePassword = $v }
        if ($k -eq 'keyAlias' -and -not $Alias) { $Alias = $v }
    }
}

# 找 keytool
if (-not $KeytoolPath) {
    $cmd = Get-Command keytool -ErrorAction SilentlyContinue
    if ($cmd) { $KeytoolPath = $cmd.Source }
}
if (-not $KeytoolPath -and $env:JAVA_HOME) {
    $candidate = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
    if (Test-Path -LiteralPath $candidate) { $KeytoolPath = $candidate }
}
if (-not $KeytoolPath) {
    foreach ($root in 'C:\Program Files\Java', 'C:\Program Files\Eclipse Adoptium', 'C:\Program Files\Android\Android Studio') {
        if (-not (Test-Path $root)) { continue }
        $hit = Get-ChildItem -Path $root -Recurse -Filter keytool.exe -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($hit) { $KeytoolPath = $hit.FullName; break }
    }
}
if (-not $KeytoolPath) {
    Write-Host '找不到 keytool.exe：装个 JDK，或用 -KeytoolPath 指定路径。' -ForegroundColor Yellow
    exit 2
}

# keytool 的指纹块标题随语言变（"证书指纹:" / "Certificate fingerprints:"），只认 SHA256 那一行
$keytoolArgs = @('-list', '-v', '-keystore', $keystorePath)
if ($StorePassword) { $keytoolArgs += @('-storepass', $StorePassword) }
if ($Alias) { $keytoolArgs += @('-alias', $Alias) }

$out = & $KeytoolPath @keytoolArgs 2>&1 | Out-String
if ($LASTEXITCODE -ne 0) {
    Write-Host "keytool 失败（多半是密码不对）：`n$out" -ForegroundColor Red
    exit 2
}

$fpMatches = [regex]::Matches($out, '(?:[0-9A-Fa-f]{2}:){31}[0-9A-Fa-f]{2}')
$fingerprints = @($fpMatches | ForEach-Object { $_.Value } | Select-Object -Unique)
if ($fingerprints.Count -eq 0) {
    Write-Host "从 keytool 输出里没解析出 SHA256 指纹：`n$out" -ForegroundColor Red
    exit 2
}
if ($fingerprints.Count -gt 1 -and -not $Alias) {
    Write-Host "这个 keystore 里有 $($fingerprints.Count) 个条目，取第一个；用 -Alias 可指定。" -ForegroundColor Yellow
}

$actual = $fingerprints[0]
$ok = (Normalize-Fingerprint $actual) -eq (Normalize-Fingerprint $ExpectedSha256)

Write-Host "keystore : $keystorePath"
Write-Host "实际指纹 : $actual"
Write-Host "官方指纹 : $ExpectedSha256"
Write-Host ''

if (-not $ok) {
    Write-Host '指纹不匹配——这不是官方那把钥。' -ForegroundColor Red
    Write-Host '若这是转 public 之前的旧钥：它已按泄露处理并作废，别用它构建，装出来的包覆盖不了现有版本。' -ForegroundColor Red
    exit 1
}

Write-Host '指纹校验通过：这就是官方新钥。' -ForegroundColor Green

if ($EmitBase64) {
    Write-Host ''
    $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($keystorePath))
    Write-Host 'ANDROID_KEYSTORE_BASE64 ='
    Write-Host $b64
}

exit 0
