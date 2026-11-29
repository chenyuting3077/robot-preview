# Runs tests/e2e/vscode.mjs in the logged-on desktop session of Windows, from an SSH session that has no desktop for VS Code.
# Usage: powershell -File tests\remote\vscode-in-session.ps1 <file or vscode-remote:// URI> [NAME=VALUE ...]   (env for vscode.mjs, e.g. FOLDER=, EXT_DIR=, EDIT=)
param([string]$File, [Parameter(ValueFromRemainingArguments)][string[]]$Vars)
$work = Join-Path $env:TEMP 'rpv'
$udir = Join-Path $work ([guid]::NewGuid().ToString('N').Substring(0, 8))
$job, $out, $err = "$work\job.cmd", "$work\out.txt", "$work\err.txt"
New-Item -ItemType Directory -Force $work | Out-Null
$lines = @('@echo off', "cd /d `"$PSScriptRoot\..\..`"")
foreach ($v in $Vars) { $lines += "set `"$v`"" }
$lines += "npx -y -p node@22 node tests\e2e\vscode.mjs $udir `"$File`" > `"$out`" 2> `"$err`""
$lines | Set-Content $job -Encoding ascii
Remove-Item $out, $err -ErrorAction SilentlyContinue
# Windows sleeps on idle while nobody touches the desktop; this process holds it awake until it exits.
Add-Type -Name Power -Namespace Rpv -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
[Rpv.Power]::SetThreadExecutionState([uint32]2147483649) | Out-Null
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$job`""
$principal = New-ScheduledTaskPrincipal -UserId (whoami) -LogonType Interactive
Register-ScheduledTask -TaskName rpv-vscode -Action $action -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName rpv-vscode
Start-Sleep 3
while ((Get-ScheduledTask -TaskName rpv-vscode).State -eq 'Running') { Start-Sleep 2 }
Unregister-ScheduledTask -TaskName rpv-vscode -Confirm:$false
Get-Content $out -ErrorAction SilentlyContinue
Get-Content $err -ErrorAction SilentlyContinue | Select -Last 6
