# 零依赖静态服务器（PowerShell 兜底方案）。
# 玩家机器上没有 Python / Node 时用它，Windows 10/11 自带 PowerShell 即可运行。
param([int]$Port = 17321)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$types = @{
  '.html' = 'text/html; charset=utf-8'
  '.htm'  = 'text/html; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.mjs'  = 'text/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.gif'  = 'image/gif'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
  '.txt'  = 'text/plain; charset=utf-8'
  '.woff' = 'font/woff'
  '.woff2' = 'font/woff2'
}

function Write-Response($stream, [int]$code, [string]$reason, [string]$type, [byte[]]$body) {
  $enc = [System.Text.Encoding]::ASCII
  $head = "HTTP/1.1 $code $reason`r`n" +
          "Content-Type: $type`r`n" +
          "Content-Length: $($body.Length)`r`n" +
          "Cache-Control: no-store, no-cache, must-revalidate, max-age=0`r`n" +
          "Pragma: no-cache`r`n" +
          "Connection: close`r`n`r`n"
  $hb = $enc.GetBytes($head)
  $stream.Write($hb, 0, $hb.Length)
  if ($body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
  $stream.Flush()
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
try {
  $listener.Start(64)
} catch {
  Write-Host ""
  Write-Host "[错误] 端口 $Port 无法监听，可能已被占用。" -ForegroundColor Red
  Write-Host "请关闭占用该端口的程序，或改用：开始游戏.bat"
  Start-Sleep -Seconds 6
  exit 1
}

Write-Host ""
Write-Host "  迪迦 - 光之继承者" -ForegroundColor Yellow
Write-Host "  本地地址: http://127.0.0.1:$Port"
Write-Host "  关闭本窗口即可停止服务器"
Write-Host ""

$mimeFallback = 'application/octet-stream'
$textBody = [System.Text.Encoding]::UTF8

while ($true) {
  $client = $null
  try {
    $client = $listener.AcceptTcpClient()
    $stream = $client.GetStream()
    $stream.ReadTimeout = 5000

    # 只读到空行为止：我们只需要请求行里的路径
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII)
    $requestLine = $reader.ReadLine()
    if ([string]::IsNullOrWhiteSpace($requestLine)) { $client.Close(); continue }
    while ($true) {
      $line = $reader.ReadLine()
      if ($null -eq $line -or $line -eq '') { break }
    }

    $parts = $requestLine -split ' '
    $method = $parts[0]
    $rawPath = if ($parts.Length -ge 2) { $parts[1] } else { '/' }

    if ($method -ne 'GET' -and $method -ne 'HEAD') {
      Write-Response $stream 405 'Method Not Allowed' 'text/plain; charset=utf-8' $textBody.GetBytes('405')
      $client.Close(); continue
    }

    $urlPath = $rawPath.Split('?')[0]
    $urlPath = [System.Uri]::UnescapeDataString($urlPath)
    if ($urlPath -eq '/' -or $urlPath -eq '') { $urlPath = '/index.html' }

    $candidate = Join-Path $root ($urlPath -replace '/', '\').TrimStart('\')
    $full = [System.IO.Path]::GetFullPath($candidate)

    if (-not $full.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
      Write-Response $stream 403 'Forbidden' 'text/plain; charset=utf-8' $textBody.GetBytes('403')
      $client.Close(); continue
    }

    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
      $body = $textBody.GetBytes("404 Not Found: $urlPath")
      Write-Response $stream 404 'Not Found' 'text/plain; charset=utf-8' $body
      $client.Close(); continue
    }

    $ext = ([System.IO.Path]::GetExtension($full)).ToLowerInvariant()
    $type = if ($types.ContainsKey($ext)) { $types[$ext] } else { $mimeFallback }
    $bytes = [System.IO.File]::ReadAllBytes($full)
    Write-Response $stream 200 'OK' $type $bytes
    $client.Close()
  } catch {
    # 浏览器取消连接、超时等，忽略即可，继续服务下一个请求
    if ($client) { try { $client.Close() } catch {} }
  }
}
