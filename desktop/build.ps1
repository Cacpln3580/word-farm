$ErrorActionPreference = "Stop"
Push-Location $PSScriptRoot
try {
    if ($env:OS -ne "Windows_NT") { throw "Build this package on Windows x64" }
    $env:GOARCH = "amd64"
    $env:CGO_ENABLED = "0"
    go vet ./...
    if ($LASTEXITCODE) { throw "go vet failed" }
    go test -v -count=1 ./...
    if ($LASTEXITCODE) { throw "tests failed" }
    $dest = Join-Path "out" ([guid]::NewGuid().ToString())
    New-Item -Type Directory -Path "$dest/dict" -Force | Out-Null
    go build -trimpath -buildvcs=false -ldflags="-s -w -H windowsgui" -o "$dest/WordFarmLookup.exe" .
    if ($LASTEXITCODE) { throw "build failed" }
    0..11 | ForEach-Object { Copy-Item "../reader/dict/v1-$_.bin" "$dest/dict" }
    if ($env:GITHUB_ACTIONS -eq 'true') {
        $env:WF_TEST_EXE = (Resolve-Path "$dest/WordFarmLookup.exe").Path
        go test -v -count=1 -run '^Test(Portable|Probe)$'
        if ($LASTEXITCODE) { throw "portable integration failed" }
    }
    Copy-Item ../reader/ECDICT-LICENSE.txt, README.md, measure.ps1 $dest
    Copy-Item "$(go env GOROOT)/LICENSE" "$dest/Go-LICENSE.txt"
    Compress-Archive "$dest/*" out/WordFarmLookup.zip -Force
    Get-FileHash out/WordFarmLookup.zip
} finally { Pop-Location }
