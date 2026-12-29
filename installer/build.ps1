# Builds the setup wizard and the Store package from the released game zip. Runs on a Windows machine.
param([string]$Version = '1.4.0', [string]$Zip = 'Astral-Gate-Windows.zip')
$ErrorActionPreference = 'Stop'; $here = $PSScriptRoot; $out = "$here\out"; New-Item -Force -ItemType Directory $out, "$here\tools" | Out-Null
& 7z x $Zip "-o$here\game" -y | Out-Null
$game = "$here\game\Astral Gate"
Copy-Item "$here\main.cjs" "$game\resources\app\electron\main.cjs" -Force
if (!(Test-Path "$here\tools\inno")) { curl.exe -sSfLo "$here\tools\inno.zip" https://api.nuget.org/v3-flatcontainer/tools.innosetup/6.7.3/tools.innosetup.6.7.3.nupkg; & 7z x "$here\tools\inno.zip" "-o$here\tools\inno" -y | Out-Null }
$kit = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\makeappx.exe' | Sort-Object FullName | Select-Object -Last 1 -Expand DirectoryName

$setup = Start-Process -NoNewWindow -PassThru "$here\tools\inno\tools\ISCC.exe" -ArgumentList '/Qp', "/DVersion=$Version", "`"/DGame=$game`"", "`"/O$out`"", "`"$here\setup.iss`""; $null = $setup.Handle

$pk = "$here\pkg"; Copy-Item -Recurse $game $pk; Remove-Item "$pk\README.txt"; Copy-Item -Recurse "$here\store\Assets" "$pk\Assets"
$m = Get-Content -Raw "$here\store\AppxManifest.xml"; $id = Get-Content -Raw "$here\store\identity.json" | ConvertFrom-Json
foreach ($p in $id.PSObject.Properties) { $m = $m.Replace("@$($p.Name)@", [Security.SecurityElement]::Escape($p.Value)) }
[IO.File]::WriteAllText("$pk\AppxManifest.xml", $m.Replace('@version@', $Version))
& "$kit\makepri.exe" createconfig /cf "$here\pri.xml" /dq en-US /o | Out-Null
# index only the tile pictures, not the whole game
$tiles = "$here\tiles"; New-Item -ItemType Directory $tiles | Out-Null; Copy-Item -Recurse "$pk\Assets" $tiles; Copy-Item "$pk\AppxManifest.xml" $tiles
(Get-Content -Raw "$here\pri.xml") -replace '(?s)<packaging>.*?</packaging>', '' | Set-Content "$here\pri.xml"
& "$kit\makepri.exe" new /pr $tiles /cf "$here\pri.xml" /of "$pk\resources.pri" /mn "$tiles\AppxManifest.xml" /o; if ($LASTEXITCODE) { throw 'makepri' }
& "$kit\makeappx.exe" pack /d $pk /p "$out\Astral-Gate-Store.msix" /o | Select-Object -Last 3; if ($LASTEXITCODE) { throw 'makeappx' }
$setup.WaitForExit(); if ($setup.ExitCode) { throw 'ISCC' }
Get-ChildItem $out | Format-Table Name, Length
