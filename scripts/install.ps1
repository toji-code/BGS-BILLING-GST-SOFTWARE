# BGS Billing Software — Windows 1-Line Quick Installer
# Usage:
#   irm https://raw.githubusercontent.com/toji-code/free-gst-billing-pos-drive-backup-multi-device-sync/main/scripts/install.ps1 | iex

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = 'toji-code/free-gst-billing-pos-drive-backup-multi-device-sync'
$ReleasesPage = "https://github.com/$Repo/releases"
$ApiUrl = "https://api.github.com/repos/$Repo/releases/latest"

Write-Host ""
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  BGS Billing & GST Software — Windows Installer" -ForegroundColor White
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "Checking latest release on GitHub ($Repo)..." -ForegroundColor Gray

$release = $null
try {
    $release = Invoke-RestMethod -Uri $ApiUrl -Headers @{ 'User-Agent' = 'BGS-Billing-Installer' }
} catch {
    Write-Host ""
    Write-Host "No published release found yet or GitHub API temporarily unavailable." -ForegroundColor Yellow
    Write-Host "Download manually from: $ReleasesPage" -ForegroundColor Cyan
    return
}

if (-not $release -or -not $release.assets) {
    Write-Host ""
    Write-Host "No downloadable Windows installer assets found on the latest release." -ForegroundColor Yellow
    Write-Host "Visit the Releases page: $ReleasesPage" -ForegroundColor Cyan
    return
}

# Prefer NSIS Setup .exe installer, then non-portable .exe, then any .exe asset
$exeAsset = $release.assets | Where-Object { $_.name -match '(?i)setup.*\.exe$' } | Select-Object -First 1
if (-not $exeAsset) {
    $exeAsset = $release.assets | Where-Object { $_.name -match '\.exe$' -and $_.name -notmatch '(?i)portable' } | Select-Object -First 1
}
if (-not $exeAsset) {
    $exeAsset = $release.assets | Where-Object { $_.name -match '\.exe$' } | Select-Object -First 1
}

if (-not $exeAsset) {
    Write-Host ""
    Write-Host "No Windows (.exe) installer was attached to release $($release.tag_name)." -ForegroundColor Yellow
    Write-Host "Please download from: $ReleasesPage" -ForegroundColor Cyan
    return
}

$destPath = Join-Path $env:TEMP 'BGS-BILLING-GST-SOFTWARE-Setup.exe'
Write-Host "Found release $($release.tag_name): $($exeAsset.name)" -ForegroundColor Green
Write-Host "Downloading installer to $destPath ..." -ForegroundColor Gray

Invoke-WebRequest -Uri $exeAsset.browser_download_url -OutFile $destPath -UseBasicParsing

if (-not (Test-Path $destPath)) {
    Write-Host "Download failed. Please grab the installer manually from: $ReleasesPage" -ForegroundColor Red
    return
}

Write-Host "Download complete! Launching setup wizard..." -ForegroundColor Green
Start-Process -FilePath $destPath
Write-Host ""
Write-Host "Setup launched. Follow the prompts to finish installing BGS-BILLING-GST-SOFTWARE." -ForegroundColor Cyan
Write-Host ""
