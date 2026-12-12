param([Parameter(Mandatory=$true)][string]$Version)
$base = 'C:\Users\ahmed\Documents\Default Project\Premiere Auto Bins'
$config = Join-Path $base 'com.ahmed.autofolders.panel\js\config.js'
$ver = Join-Path $base 'release\version.json'
(Get-Content $config -Raw) -replace 'version: "[^"]+"', ('version: "' + $Version + '"') | Set-Content $config
(Get-Content $ver -Raw) -replace '"version": "[^"]+"', ('"version": "' + $Version + '"') | Set-Content $ver
Write-Output ('Version set to ' + $Version)
