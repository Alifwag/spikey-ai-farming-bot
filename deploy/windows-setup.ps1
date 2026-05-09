# deploy/windows-setup.ps1
# Spikey AI Bot - Windows Setup Script
# Run as Administrator

Write-Host "🤖 Spikey AI Farming Bot - Windows Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Check if running as Administrator
if (-NOT ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")) {
    Write-Host "Please run as Administrator" -ForegroundColor Red
    exit 1
}

# Install Chocolatey if not installed
if (!(Get-Command choco -ErrorAction SilentlyContinue)) {
    Write-Host "📦 Installing Chocolatey..." -ForegroundColor Yellow
    Set-ExecutionPolicy Bypass -Scope Process -Force
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
    iex ((New-Object System.Net.WebClient).DownloadString('https://chocolatey.org/install.ps1'))
}

# Install dependencies
Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
choco install -y `
    nodejs-lts `
    git `
    python3 `
    googlechrome `
    visualstudio2022buildtools `
    visualstudio2022-workload-vctools `
    postgresql `
    redis `
    nginx

# Refresh environment variables
refreshenv

# Install global npm packages
Write-Host "📦 Installing global npm packages..." -ForegroundColor Yellow
npm install -g pm2 nodemon yarn windows-build-tools

# Create app directory
Write-Host "📁 Creating app directory..." -ForegroundColor Yellow
$appDir = "C:\SpikeyAI"
New-Item -ItemType Directory -Force -Path $appDir
Set-Location $appDir

# Clone repository
Write-Host "📥 Cloning repository..." -ForegroundColor Yellow
git clone https://github.com/spikey/ai-farming-bot.git .

# Install npm dependencies
Write-Host "📦 Installing npm dependencies..." -ForegroundColor Yellow
npm ci --production

# Build client
Write-Host "🏗️ Building client..." -ForegroundColor Yellow
Set-Location client
npm install
npm run build
Set-Location ..

# Set up environment
Write-Host "⚙️ Setting up environment..." -ForegroundColor Yellow
if (!(Test-Path .env)) {
    Copy-Item .env.example .env
    Write-Host "⚠️ Please edit .env with your configuration" -ForegroundColor Red
}

# Create directories
Write-Host "📁 Creating directories..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path "data", "logs", "screenshots", "browser-data", "brain", "rewards", "config"

# Set up PostgreSQL
Write-Host "🗄️ Setting up PostgreSQL..." -ForegroundColor Yellow
$env:PGPASSWORD = "postgres"
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "CREATE USER spikey WITH PASSWORD 'spikey_secure_password';"
& "C:\Program Files\PostgreSQL\16\bin\createdb.exe" -U postgres -O spikey spikey_ai

# Set up Redis
Write-Host "🔴 Setting up Redis..." -ForegroundColor Yellow
redis-server --service-install
redis-server --service-start

# Set up Nginx
Write-Host "🌐 Setting up Nginx..." -ForegroundColor Yellow
Copy-Item nginx.conf "C:\nginx\conf\nginx.conf"
Start-Service nginx

# Set up PM2
Write-Host "🚀 Setting up PM2..." -ForegroundColor Yellow
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# Create Windows Service for auto-start
Write-Host "🔄 Creating Windows Service..." -ForegroundColor Yellow
$serviceName = "SpikeyAIBot"
$serviceDisplayName = "Spikey AI Farming Bot"
$serviceDescription = "Autonomous AI Farming Bot Service"

New-Service -Name $serviceName `
    -DisplayName $serviceDisplayName `
    -Description $serviceDescription `
    -BinaryPathName "C:\Program Files\nodejs\node.exe C:\SpikeyAI\server\index.js" `
    -StartupType Automatic

Start-Service $serviceName

# Create backup script
Write-Host "📊 Creating backup script..." -ForegroundColor Yellow
$backupScript = @'
$backupDir = "C:\Backups\SpikeyAI"
$date = Get-Date -Format "yyyyMMdd"
New-Item -ItemType Directory -Force -Path $backupDir
Compress-Archive -Path @(
    "C:\SpikeyAI\data",
    "C:\SpikeyAI\brain",
    "C:\SpikeyAI\rewards",
    "C:\SpikeyAI\.env"
) -DestinationPath "$backupDir\spikey-backup-$date.zip"
# Keep only last 7 backups
Get-ChildItem $backupDir -Filter "*.zip" | 
    Sort-Object LastWriteTime -Descending | 
    Select-Object -Skip 7 | 
    Remove-Item
'@
Set-Content -Path "C:\SpikeyAI\backup.ps1" -Value $backupScript

# Schedule backup task
$taskAction = New-ScheduledTaskAction -Execute "PowerShell.exe" -Argument "-File C:\SpikeyAI\backup.ps1"
$taskTrigger = New-ScheduledTaskTrigger -Daily -At 2am
Register-ScheduledTask -TaskName "SpikeyAI Backup" -Action $taskAction -Trigger $taskTrigger -Description "Daily backup of Spikey AI data"

# Set up firewall rules
Write-Host "🛡️ Configuring firewall..." -ForegroundColor Yellow
New-NetFirewallRule -DisplayName "Spikey AI Bot" -Direction Inbound -Port 3000 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "Spikey AI WebSocket" -Direction Inbound -Port 3001 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "Spikey AI Nginx" -Direction Inbound -Port 80 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "Spikey AI Nginx SSL" -Direction Inbound -Port 443 -Protocol TCP -Action Allow

Write-Host "✅ Spikey AI Bot installation complete!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Post-installation steps:" -ForegroundColor Yellow
Write-Host "1. Edit configuration: notepad C:\SpikeyAI\.env"
Write-Host "2. Check status: pm2 status"
Write-Host "3. View logs: pm2 logs spikey-ai-bot"
Write-Host "4. Access dashboard: http://localhost:3000"
Write-Host ""
Write-Host "🔧 Useful commands:" -ForegroundColor Yellow
Write-Host "- Restart: pm2 restart spikey-ai-bot"
Write-Host "- Stop: pm2 stop spikey-ai-bot"
Write-Host "- Monitor: pm2 monit"
Write-Host "- Service status: Get-Service SpikeyAIBot"