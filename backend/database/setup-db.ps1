# Creates (if needed) the "printnest" database and runs all SQL scripts in order. Re-runnable (resets schema "pn").
# Usage: .\setup-db.ps1 -Password <postgres password> [-Host localhost] [-Port 5432] [-User postgres] [-DbName printnest]
param([Parameter(Mandatory)][string]$Password, [string]$DbHost = "localhost", [int]$Port = 5432, [string]$User = "postgres", [string]$DbName = "printnest", [string]$Psql = "")
if (-not $Psql) { $Psql = (Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" | Sort-Object FullName -Descending | Select-Object -First 1).FullName }
$env:PGPASSWORD = $Password; $env:PGOPTIONS = "-c client_min_messages=warning"
if (-not (& $Psql -h $DbHost -p $Port -U $User -d postgres -tAc "select 1 from pg_database where datname='$DbName'")) { & $Psql -h $DbHost -p $Port -U $User -d postgres -c "create database $DbName encoding 'UTF8'" }
Get-ChildItem $PSScriptRoot -Filter "0*.sql" | Sort-Object Name | ForEach-Object {
    Write-Host "Running $($_.Name)"
    & $Psql -h $DbHost -p $Port -U $User -d $DbName -v ON_ERROR_STOP=1 -q -f $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Failed: $($_.Name)" }
}
Write-Host "Database ready."


