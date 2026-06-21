# Add Node.js path for current script process
$env:PATH += ";C:\Program Files\nodejs"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "                Starting PromptEasy MVP                   " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# Spawn Backend Express server
Write-Host "Launching Backend API Server (Port 5000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH += ';C:\Program Files\nodejs'; cd backend; npm start"

# Spawn Frontend Vite dev server
Write-Host "Launching Frontend React Dev Server (Port 5173)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH += ';C:\Program Files\nodejs'; cd frontend; npm run dev"

Write-Host "----------------------------------------------------------" -ForegroundColor Gray
Write-Host "PromptEasy is booting up!" -ForegroundColor Green
Write-Host "- API Backend: http://localhost:5000" -ForegroundColor Green
Write-Host "- Frontend SPA: http://localhost:5173" -ForegroundColor Green
Write-Host "----------------------------------------------------------" -ForegroundColor Gray
Write-Host "Keep the spawned PowerShell windows open while testing." -ForegroundColor Gray
Write-Host "You can sign up locally or use the simulated 'Google Login' to test authentication." -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan
