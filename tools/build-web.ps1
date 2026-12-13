# Thin wrapper. The real build script is tools/build-web.mjs (Node, no BOM/encoding issues).
& node (Join-Path $PSScriptRoot 'build-web.mjs')
exit $LASTEXITCODE
