# AgriNova ko teen windows mein kholta hai: ML service, backend aur frontend.
#
# Istemal:  powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
#
# MySQL pehle se chal raha hona chahiye (Windows service ya XAMPP). Script usay
# start nahi karti, kyunke har machine par tareeqa alag hota hai.

$root = Split-Path -Parent $PSScriptRoot

Write-Host "AgriNova dev startup" -ForegroundColor Green

# 1. ML service (optional). Venv na ho to baqi dono phir bhi chalenge; advisor
#    rules fallback par kaam karega.
$mlDir = Join-Path $root 'ml'
$mlVenv = Join-Path $mlDir '.venv\Scripts\Activate.ps1'

if (Test-Path $mlVenv) {
  Start-Process powershell -ArgumentList @(
    '-NoExit',
    '-Command',
    "Set-Location '$mlDir'; & '$mlVenv'; uvicorn service.main:app --host 127.0.0.1 --port 8000"
  )
  Write-Host "ML service window opened (http://127.0.0.1:8000/docs)" -ForegroundColor Cyan
} else {
  Write-Host "ml\.venv nahi mila - ML window skip. Advisor rules fallback par chalega." -ForegroundColor Yellow
  Write-Host "Banane ke liye:  cd ml; python -m venv .venv; .venv\Scripts\Activate.ps1; pip install -r requirements.txt" -ForegroundColor Yellow
}

# 2. Backend API
$backendDir = Join-Path $root 'backend'
Start-Process powershell -ArgumentList @(
  '-NoExit',
  '-Command',
  "Set-Location '$backendDir'; npm run dev"
)
Write-Host "Backend window opened (http://localhost:4000/api/v1/health)" -ForegroundColor Cyan

# 3. Frontend
Start-Process powershell -ArgumentList @(
  '-NoExit',
  '-Command',
  "Set-Location '$root'; npm run dev"
)
Write-Host "Frontend window opened (http://localhost:5173)" -ForegroundColor Cyan

Write-Host ""
Write-Host "Teen windows khul gaye. Pehli baar: backend mein 'npx prisma migrate deploy' aur 'npm run db:seed' chala lein." -ForegroundColor Green
