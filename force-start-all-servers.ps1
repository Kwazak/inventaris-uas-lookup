# Force Start All Servers Script
# Kill existing processes and start Factory 1, Factory 2, and Frontend in separate terminals

Write-Host "=== Force Starting All Servers ===" -ForegroundColor Cyan

# Kill all existing Node.js processes
Write-Host "`nStopping all existing Node.js processes..." -ForegroundColor Yellow
Stop-Process -Name "node" -Force -ErrorAction SilentlyContinue
Write-Host "OK All Node.js processes stopped" -ForegroundColor Green
Start-Sleep -Seconds 2

Write-Host "`nStarting servers in external terminals..." -ForegroundColor Green

$rootPath = $PSScriptRoot | Split-Path -Parent

# Start Factory 1 Backend
Write-Host "1. Starting Factory 1 Backend (Port 5001)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootPath\pros\apps\factory1-backend'; Write-Host '=== FACTORY 1 BACKEND ===' -ForegroundColor Green; npm start"
Start-Sleep -Seconds 3

# Start Factory 2 Backend  
Write-Host "2. Starting Factory 2 Backend (Port 5002)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootPath\pros\apps\factory2-backend'; Write-Host '=== FACTORY 2 BACKEND ===' -ForegroundColor Green; npm start"
Start-Sleep -Seconds 3

# Start Frontend
Write-Host "3. Starting Frontend (Port 3000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootPath\pros\frontend'; Write-Host '=== FRONTEND ===' -ForegroundColor Green; npm start"

Write-Host "`nServers running in separate PowerShell windows:" -ForegroundColor Cyan
Write-Host "  - Factory 1 Backend: http://localhost:5001" -ForegroundColor Gray
Write-Host "  - Factory 2 Backend: http://localhost:5002" -ForegroundColor Gray
Write-Host "  - Frontend: http://localhost:3001" -ForegroundColor Gray
Write-Host "`nTo stop all servers:" -ForegroundColor Cyan
Write-Host "  Run: .\scripts\stop-all-servers.ps1" -ForegroundColor Gray 
Write-Host "  Or close the PowerShell windows manually" -ForegroundColor Gray
