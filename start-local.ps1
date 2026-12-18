$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$JavaBin = "C:\Users\daggu\AppData\Local\Programs\Java\jdk-21.0.13.1+2\bin\java.exe"
$DynamoDir = Join-Path $Root "tools\dynamodb-local"
$DynamoData = Join-Path $Root "dynamodb_data"
$BackendDir = Join-Path $Root "backend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

New-Item -ItemType Directory -Force -Path $DynamoData | Out-Null

Write-Host "[1/3] Starting Amazon DynamoDB Local on port 8000..." -ForegroundColor Yellow
Start-Process -FilePath $JavaBin `
  -ArgumentList "-Djava.library.path=$DynamoDir\DynamoDBLocal_lib", "-jar", "$DynamoDir\DynamoDBLocal.jar", "-sharedDb", "-dbPath", $DynamoData, "-port", "8000" `
  -WorkingDirectory $DynamoDir `
  -WindowStyle Minimized

Start-Sleep -Seconds 3

Write-Host "[2/3] Starting Python Flask Backend (Waitress) on port 8080..." -ForegroundColor Yellow
Start-Process -FilePath $VenvPython `
  -ArgumentList "run.py" `
  -WorkingDirectory $BackendDir `
  -WindowStyle Minimized

Start-Sleep -Seconds 2

Write-Host "[3/3] Starting Static Frontend Server on port 5500..." -ForegroundColor Yellow
Start-Process -FilePath $VenvPython `
  -ArgumentList "-m", "http.server", "5500", "--directory", "frontend" `
  -WorkingDirectory $Root `
  -WindowStyle Minimized

Write-Host "MOVIE MAGIC is starting:" -ForegroundColor Green
Write-Host "  Customer Site : http://localhost:5500/index.html"
Write-Host "  Admin Console : http://localhost:5500/admin.html"
Write-Host "  Flask Health  : http://localhost:8080/api/v1/health"
Write-Host "  DynamoDB Local: http://localhost:8000"
