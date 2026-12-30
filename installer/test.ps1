# Installs, opens, updates and removes both versions on a real Windows machine, checking the save each time.
param([string]$Part)
$ErrorActionPreference = 'Stop'; $here = $PSScriptRoot; $out = "$here\out"; $res = "$here\results"; New-Item -Force -ItemType Directory $res | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$script:fail = 0; $log = "$res\report-$Part.txt"
function Say($t) { Write-Host $t; Add-Content $log $t }
function Check($n, $ok) { Say "$(if ($ok) {'PASS'} else {$script:fail++; 'FAIL'})  $n" }
function Shot($n) { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$res\$n.png") }
function Game($target, $shot, $write) { $a = @("$here\test.mjs", $target, "$res\$shot.png"); if ($write) { $a += 'write', $write }; $o = & node @a 2>&1 | Out-String; Say "      $($o.Trim())"; try { ($o -split "`n" | Where-Object { $_ -like '{*' } | Select-Object -Last 1) | ConvertFrom-Json } catch { $null } }
$save = "$env:APPDATA\Astral Gate"; $zipExe = "$here\game\Astral Gate\Astral Gate.exe"; $app = "$env:LOCALAPPDATA\Programs\Astral Gate"; $exe = "$app\Astral Gate.exe"
$desk = [Environment]::GetFolderPath('Desktop') + '\Astral Gate.lnk'; $menu = [Environment]::GetFolderPath('Programs') + '\Astral Gate.lnk'
Say "Windows $([Environment]::OSVersion.Version)"

if ($Part -eq 'setup') {
Say "`n== the zip version, played before =="
$r = Game $zipExe '10-zip' 'from-zip'; Check 'zip version opens and saves' ($r.mark -eq 'from-zip'); Check 'save is in AppData\Roaming\Astral Gate' ($r.userData -eq $save)

Say "`n== setup wizard, clicked through =="
$p = Start-Process "$out\Astral-Gate-Setup.exe" -PassThru; Start-Sleep 12; Shot '01-welcome'
$ws = New-Object -ComObject WScript.Shell; function Key($k) { $w = Get-Process | Where-Object { $_.MainWindowTitle -like 'Setup*Astral*' -or $_.MainWindowTitle -like '*Astral Gate*Setup*' } | Select-Object -First 1; if ($w) { $null = $ws.AppActivate($w.Id) }; Start-Sleep -Milliseconds 500; [Windows.Forms.SendKeys]::SendWait($k) }
Key '{ENTER}'; Start-Sleep 2; Shot '02-folder'; Key '{ENTER}'; Start-Sleep 5; Shot '03-installing'
$t = Get-Date; while (!(Test-Path $menu) -and ((Get-Date) - $t).TotalSeconds -lt 240) { Start-Sleep 1 }; Start-Sleep 6; Shot '04-finished'; Say "      installed in about $([int]((Get-Date) - $t).TotalSeconds) s"
Key '{ENTER}'; Start-Sleep 25; Shot '05-started'
$run = @(Get-Process 'Astral Gate' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }); Check 'Finish starts the installed game' ($run.Count -gt 0); $run | Stop-Process -Force; Start-Sleep 3
Check 'files installed' (Test-Path $exe); Check 'Start menu shortcut' (Test-Path $menu); Check 'desktop shortcut' (Test-Path $desk)
$u = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' | Where-Object DisplayName -eq 'Astral Gate'; Check 'listed under Installed apps' ($null -ne $u)
$r = Game $exe '11-installed' 'from-setup'
$r = Game $exe '12-installed'; Check 'installed version opens and uses the same save folder' ($r.userData -eq $save -and $r.mark -eq 'from-setup')
$r = Game $zipExe '13-zip'; Check 'zip and installed version share one save' ($r.mark -eq 'from-setup')

Say "`n== update over the top, while the game is open =="
Remove-Item $desk; Set-Content "$app\resources\app\old-file.txt" 'x'; Start-Process $exe; Start-Sleep 12
$p = Start-Process "$out\Astral-Gate-Setup.exe" "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /LOG=`"$res\update.log`"" -PassThru; $p.WaitForExit(); Check "update finishes ($($p.ExitCode))" ($p.ExitCode -eq 0)
Check 'old game files are cleared' (!(Test-Path "$app\resources\app\old-file.txt")); Check 'removed desktop shortcut stays removed' (!(Test-Path $desk))
Get-Process 'Astral Gate' -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2
$r = Game $exe '14-updated'; Check 'save survives an update' ($r.mark -eq 'from-setup')

Say "`n== uninstall =="
$p = Start-Process "$app\unins000.exe" -PassThru; Start-Sleep 4; Shot '07-uninstall'; $null = $ws.AppActivate('Astral Gate Uninstall'); Start-Sleep 1; [Windows.Forms.SendKeys]::SendWait('%y'); Start-Sleep 8; Shot '08-keep-save'; [Windows.Forms.SendKeys]::SendWait('{ENTER}'); Start-Sleep 3; Shot '09-removed'; [Windows.Forms.SendKeys]::SendWait('{ENTER}'); Start-Sleep 3
Check 'game files removed' (!(Test-Path $exe)); Check 'Start menu shortcut removed' (!(Test-Path $menu)); Check 'save kept' (Test-Path "$save\Local Storage\leveldb")
$r = Game $zipExe '19-zip'; Check 'save still readable after uninstall' ($r.mark -eq 'from-setup')

} elseif ($Part -eq 'clock') {
Say "`n== a save from the version before, an edited save and wrong clocks =="
function Look($target, $shot, $verb) { $o = & node "$here\test.mjs" $target "$res\$shot.png" $verb 2>&1 | Out-String; Say "      $($o.Trim())"; try { ($o -split "`n" | Where-Object { $_ -like '{*' } | Select-Object -Last 1) | ConvertFrom-Json } catch { $null } }
$p = Start-Process "$out\Astral-Gate-Setup.exe" '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -PassThru; $p.WaitForExit(); Check 'quiet install' (Test-Path $exe)
$null = Look "$here\before\Astral Gate\Astral Gate.exe" '17-dated' 'dated'
$r = Look $exe '18-refused' 'look'; Check 'a save from before 1.4 is refused, and the game says so' ($r.jade -eq 3200 -and $r.note -like '*before 1.4*')
$r = Look $exe '19-quiet' 'gone'; Check 'the new game goes on quietly' ($r.jade -eq 3200 -and !$r.note -and !$r.door); Check 'the account can be deleted' $r.gone
Remove-Item -Recurse -Force $save
$null = Look "$here\before\Astral Gate\Astral Gate.exe" '20-plain' 'seed'
$r = Look "$here\before\Astral Gate\Astral Gate.exe" '20-before' 'look'; Check 'the version before opens the 1.4 save' ($r.jade -eq 4321)
$r = Look $exe '21-carried' 'edit'; Check 'the save of the version before comes along into an account' ($r.jade -eq 4321 -and !$r.note -and $r.door -like '*rank 20*' -and !$r.doorSays); Check 'a second copy is kept in a file' (Test-Path "$save\save.agv")
Check 'the real date comes from the website' ($r.date -like '*real date*' -and $r.web -and [Math]::Abs(([DateTime]$r.web - [DateTime]$r.pc).TotalMinutes) -lt 15)
$r = Look $exe '22-back' 'look'; Check 'an edited save changes nothing' ($r.jade -eq 4321 -and !$r.door)
# the machine must not put its own clock right in the middle of a check, so everything that does that is stopped, and each check says what the clock was
Stop-Service w32time, vmictimesync -Force -ErrorAction SilentlyContinue; $start = Get-Date; $since = [Diagnostics.Stopwatch]::StartNew(); $day = $start.Date
function Clock($days) { Set-Date ($start + $since.Elapsed).AddDays($days) | Out-Null }
function Stayed($days) { $o = ((Get-Date) - ($start + $since.Elapsed)).TotalDays; Check "      (the test machine's clock stayed $days days off)" ([Math]::Abs($o - $days) -lt 0.1) }
Clock 400; $r = Look $exe '23-ahead' 'look'; Stayed 400; Check 'online, clock 400 days ahead: the real date is used' ($r.date -like '*real date*' -and ([DateTime]$r.web) -lt $day.AddDays(3) -and $r.toast -like '*400 days ahead*')
Clock -20; $r = Look $exe '24-behind' 'look'; Stayed -20; Check 'online, clock 20 days behind: the real date is used' ($r.date -like '*real date*' -and $r.toast -like '*20 days behind*')
New-NetFirewallRule -DisplayName ag -Direction Outbound -Program $exe -Action Block | Out-Null
Clock -20; $r = Look $exe '25-offline' 'look'; Stayed -20; Check 'offline, clock 20 days behind: it plays, and the calendar does not go back' ($r.date -like 'No connection*' -and !$r.web -and $r.jade -eq 4321 -and $r.toast -like '*20 days behind*last visit*')
Remove-NetFirewallRule -DisplayName ag; Clock 0
$r = Look $exe '26-right' 'gone'; Check 'online and right: nothing to say' ($r.date -like '*real date*' -and !$r.toast -and !$r.note); Check 'the account is deleted again' $r.gone

} elseif ($Part -eq 'launcher') {
function Gate($target, $shot, $verb) { $o = & node "$here\gate.mjs" $target "$res\$shot" $verb "$out\Astral-Gate-Setup.exe" 2>&1 | Out-String; Say "      $($o.Trim())"; try { ($o -split "`n" | Where-Object { $_ -like '{*' } | Select-Object -Last 1) | ConvertFrom-Json } catch { $null } }
function Ver($dir) { (Get-Content -Raw "$dir\resources\app\package.json" | ConvertFrom-Json).version }
function Old($dir) { $f = "$dir\resources\app\package.json"; [IO.File]::WriteAllText($f, ((Get-Content -Raw $f) -replace '"version":"[^"]+"', '"version":"1.4.0"')); Set-Content "$dir\resources\app\old-file.txt" 'x' }
function Back($dir, $shot) { $t = Get-Date; Start-Sleep 6; Shot "$shot-installing"; while (((Ver $dir) -ne $now -or !(Get-Process 'Astral Gate' -ErrorAction SilentlyContinue)) -and ((Get-Date) - $t).TotalSeconds -lt 240) { Start-Sleep 1 }; Say "      back after about $([int]((Get-Date) - $t).TotalSeconds) s"; Start-Sleep 12; Shot "$shot-back"; $r = @(Get-Process 'Astral Gate' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq "$dir\Astral Gate.exe" }); Check 'the new version is there' ((Ver $dir) -eq $now); Check 'old game files are cleared' (!(Test-Path "$dir\resources\app\old-file.txt")); Check 'the launcher came back by itself' ($r.Count -gt 0); $r | Stop-Process -Force; Start-Sleep 3 }
$zip = Split-Path $zipExe; $now = Ver $zip
Say "`n== a copy from the zip ($now), told that it is 1.4.0 =="
$r = Game $zipExe '30-zip' 'mine'; Check 'the launcher opens the game' ($r.mark -eq 'mine')
Old $zip
$r = Gate $zipExe '31-real' 'real'; Check "it finds the real release on GitHub ($($r.title)) and starts to download it" ($r.must -and !$r.play -and !$r.forced -and $r.mb -gt 2)
$r = Gate $zipExe '32-zip' 'update'; Check 'the update was downloaded and started' ($r.closed -and $r.must -and !$r.play); Back $zip '33-zip'
Check 'it is still a loose folder: no uninstaller, no shortcuts' (!(Test-Path "$zip\unins000.exe") -and !(Test-Path $menu) -and !(Test-Path $desk)); $u = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object DisplayName -eq 'Astral Gate'; Check 'nothing under Installed apps' ($null -eq $u)
$r = Game $zipExe '34-zip'; Check 'the save is still there' ($r.mark -eq 'mine')
Say "`n== the installed version =="
$p = Start-Process "$out\Astral-Gate-Setup.exe" '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -PassThru; $p.WaitForExit(); Check 'quiet install' (Test-Path $exe); Remove-Item $desk -ErrorAction SilentlyContinue; Old $app
$r = Gate $exe '35-installed' 'update'; Check 'the update was downloaded and started' ($r.closed -and $r.must -and !$r.play); Back $app '36-installed'
Check 'still installed, with its Start menu entry' ((Test-Path "$app\unins000.exe") -and (Test-Path $menu)); Check 'a removed desktop shortcut stays removed' (!(Test-Path $desk))
$r = Game $exe '37-installed'; Check 'the save is still there' ($r.mark -eq 'mine')
New-NetFirewallRule -DisplayName ag -Direction Outbound -Program $exe -Action Block | Out-Null; $r = Gate $exe '38-offline' 'look'; Remove-NetFirewallRule -DisplayName ag; Check 'no internet: the game can be started, and it says why' ($r.play -and !$r.must -and $r.text -like '*still play*')

} else {
$p = Start-Process "$out\Astral-Gate-Setup.exe" '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -PassThru; $p.WaitForExit(); Check 'quiet install' (Test-Path $exe)
$r = Game $exe '11-website' 'from-setup'
Say "`n== Store package =="
$id = Get-Content -Raw "$here\store\identity.json" | ConvertFrom-Json
$kit = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\signtool.exe' | Sort-Object FullName | Select-Object -Last 1 -Expand FullName
$c = New-SelfSignedCertificate -Type Custom -Subject $id.publisher -KeyUsage DigitalSignature -CertStoreLocation Cert:\CurrentUser\My -TextExtension '2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}'
Export-Certificate -Cert $c -FilePath "$here\t.cer" | Out-Null; Import-Certificate "$here\t.cer" -CertStoreLocation Cert:\LocalMachine\TrustedPeople | Out-Null
Copy-Item "$out\Astral-Gate-Store.msix" "$here\signed.msix"; & $kit sign /fd SHA256 /sha1 $c.Thumbprint "$here\signed.msix" | Out-Null; Check 'test signing' ($LASTEXITCODE -eq 0)
try {
  Add-AppxPackage "$here\signed.msix"; $pkg = Get-AppxPackage $id.name; Check 'Store package installs' ($null -ne $pkg); $fam = $pkg.PackageFamilyName
  $own = "$env:LOCALAPPDATA\Packages\$fam\LocalCache\Roaming\Astral Gate Store"
  Start-Process "shell:AppsFolder\$fam!AstralGate"; Start-Sleep 25; Shot '06-store-app'
  $run = @(Get-Process 'Astral Gate' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*WindowsApps*' }); Check 'Store version starts from the Start menu entry' ($run.Count -gt 0); $run | Stop-Process -Force; Start-Sleep 3
  Check 'Store version has its own save folder' (Test-Path "$own\Local Storage\leveldb"); Check 'no half-copied save left' (!(Test-Path "$own\Local Storage.part"))
  Invoke-CommandInDesktopPackage -PackageFamilyName $fam -AppId AstralGate -Command "$($pkg.InstallLocation)\Astral Gate.exe" -Args '--remote-debugging-port=9333'
  $r = Game 'port:9333' '15-store' 'from-store'; Check 'Store version starts with the old save' ($r.before -eq 'from-setup'); Start-Sleep 4; Get-Process 'Astral Gate' -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2
  Invoke-CommandInDesktopPackage -PackageFamilyName $fam -AppId AstralGate -Command "$($pkg.InstallLocation)\Astral Gate.exe" -Args '--remote-debugging-port=9334'
  $r = Game 'port:9334' '16-store'; Get-Process 'Astral Gate' -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2; Check 'Store version keeps its own save' ($r.mark -eq 'from-store')
  $r = Game $exe '17-installed'; Check 'website version is not touched by the Store version' ($r.mark -eq 'from-setup')
  Get-AppxPackage $id.name | Remove-AppxPackage; Start-Sleep 2
  $r = Game $exe '18-installed'; Check 'website save survives removing the Store version' ($r.mark -eq 'from-setup')
} catch { Check "Store package: $_" $false }

try { $k = 'C:\Program Files (x86)\Windows Kits\10\App Certification Kit\appcert.exe'; if (Test-Path $k) { & $k reset | Out-Null; $j = Start-Process $k "test -appxpackagepath `"$here\signed.msix`" -reportoutputpath `"$res\wack.xml`"" -PassThru -NoNewWindow; if (!$j.WaitForExit(600000)) { $j.Kill(); Say 'WACK timed out' } elseif (Test-Path "$res\wack.xml") { [xml]$x = Get-Content "$res\wack.xml"; Say "`n== Microsoft's own certification kit: $($x.REPORT.OVERALL_RESULT) =="; $x.SelectNodes('//TEST') | ForEach-Object { Say "$($_.RESULT.InnerText)  $($_.NAME)$(if ($_.OPTIONAL -eq 'TRUE') {' (optional)'})" } } } else { Say 'WACK not on this machine' } } catch { Say "WACK: $_" }
}
Say "`n$script:fail failed"; exit $script:fail
