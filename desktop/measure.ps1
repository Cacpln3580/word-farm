# Pass an existing WordFarmLookup process ID. Only collect numerical counters.
param([Parameter(Mandatory=$true)][int]$ProcessId,[int]$Seconds=720)
$ErrorActionPreference = "Stop"
$root = Get-Process -Id $ProcessId
if ($root.ProcessName -ne 'WordFarmLookup') { throw "Expected WordFarmLookup" }
$file = Join-Path $env:TEMP ("WordFarmLookup-{0}.csv" -f [guid]::NewGuid())
Write-Host "Metrics: $file"
$start = Get-Date
$until = $start.AddSeconds($Seconds)
while ((Get-Date) -lt $until) {
    $processes = @(Get-CimInstance Win32_Process -Filter "Name='WordFarmLookup.exe'" -Property ProcessId,ParentProcessId |
       Where-Object { $_.ProcessId -eq $ProcessId -or $_.ParentProcessId -eq $ProcessId })
    $ids = @($processes.ProcessId)
    $rows = @(Get-CimInstance Win32_PerfRawData_PerfProc_Process -Filter "Name LIKE 'WordFarmLookup%'" |
       Where-Object { $ids -contains $_.IDProcess })
    $mem = Get-CimInstance Win32_PerfRawData_PerfOS_Memory -Property AvailableBytes
    [pscustomobject]@{
        elapsedMs=[int]((Get-Date)-$start).TotalMilliseconds
        processes=$processes.Count
        sampled=$rows.Count
        privateWS=($rows | Measure-Object WorkingSetPrivate -Sum).Sum
        commit=($rows | Measure-Object PrivateBytes -Sum).Sum
        workingSet=($rows | Measure-Object WorkingSet -Sum).Sum
        cpu100ns=($rows | Measure-Object PercentProcessorTime -Sum).Sum
        available=$mem.AvailableBytes
    } | Export-Csv $file -NoTypeInformation -Append
    if (!$processes.Count) { Write-Host "No matching processes left"; break }
    Start-Sleep -Milliseconds 400
}
