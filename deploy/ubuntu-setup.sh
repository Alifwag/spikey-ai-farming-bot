#!/bin/bash
# deploy/ubuntu-setup.sh
# Spikey AI Bot - Ubuntu/Debian Setup Script

set -e

echo "🤖 Spikey AI Farming Bot - Ubuntu Setup"
echo "========================================"

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo "Please run as root (sudo ./ubuntu-setup.sh)"
    exit 1
fi

# Update system
echo "📦 Updating system..."
apt update -y && apt upgrade -y

# Install dependencies
echo "📦 Installing dependencies..."
apt install -y \
    curl \
    wget \
    git \
    build-essential \
    python3 \
    python3-pip \
    nodejs \
    npm \
    chromium-browser \
    chromium-codecs-ffmpeg \
    tesseract-ocr \
    tesseract-ocr-eng \
    libtesseract-dev \
    redis-server \
    postgresql \
    postgresql-contrib \
    nginx \
    certbot \
    python3-certbot-nginx \
    imagemagick \
    ffmpeg \
    libgbm1 \
    libnss3 \
    libatk-bridge2.0-0 \
    libgtk-3-0 \
    libasound2 \
    libx11-xcb1 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxi6 \
    libxtst6 \
    libxrandr2 \
    libcups2 \
    libxss1 \
    libpangocairo-1.0-0 \
    libpango-1.0-0 \
    libatk1.0-0 \
    libgdk-pixbuf2.0-0 \
    libcairo2 \
    libdbus-1-3

# Install Node.js 20.x
echo "⚙️ Installing Node.js 20.x..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Install global npm packages
echo "📦 Installing global npm packages..."
npm install -g pm2 nodemon yarn

# Create spikey user
echo "👤 Creating spikey user..."
useradd -m -s /bin/bash spikey || true
usermod -aG sudo spikey

# Create app directory
echo "📁 Creating app directory..."
mkdir -p /opt/spikey-ai-bot
cd /opt/spikey-ai-bot

# Clone repository
echo "📥 Cloning repository..."
git clone https://github.com/spikey/ai-farming-bot.git .
chown -R spikey:spikey /opt/spikey-ai-bot

# Install dependencies as spikey user
echo "📦 Installing npm dependencies..."
sudo -u spikey npm ci --production

# Build client
echo "🏗️ Building client..."
cd client
sudo -u spikey npm install
sudo -u spikey npm run build
cd ..

# Set up environment
echo "⚙️ Setting up environment..."
if [ ! -f .env ]; then
    sudo -u spikey cp .env.example .env
    echo "⚠️ Please edit .env with your configuration"
fi

# Create directories
echo "📁 Creating directories..."
sudo -u spikey mkdir -p data logs screenshots browser-data brain rewards config
chown -R spikey:spikey /opt/spikey-ai-bot

# Set up PostgreSQL
echo "🗄️ Setting up PostgreSQL..."
sudo -u postgres psql -c "CREATE USER spikey WITH PASSWORD 'spikey_secure_password';" || true
sudo -u postgres psql -c "CREATE DATABASE spikey_ai OWNER spikey;" || true
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE spikey_ai TO spikey;" || true

# Set up Redis
echo "🔴 Configuring Redis..."
sed -i 's/supervised no/supervised systemd/' /etc/redis/redis.conf
systemctl enable redis-server
systemctl start redis-server

# Set up Nginx
echo "🌐 Configuring Nginx..."
cp nginx.conf /etc/nginx/sites-available/spikey-ai
ln -sf /etc/nginx/sites-available/spikey-ai /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# Create SSL directory
mkdir -p /etc/nginx/ssl

# Test Nginx config
nginx -t

# Restart Nginx
systemctl restart nginx

# Set up PM2
echo "🚀 Setting up PM2..."
sudo -u spikey pm2 start ecosystem.config.js
sudo -u spikey pm2 save

# Set up PM2 to start on boot
env PATH=$PATH:/usr/bin pm2 startup systemd -u spikey --hp /home/spikey
systemctl enable pm2-spikey

# Set up firewall
echo "🛡️ Configuring firewall..."
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 3000/tcp
ufw --force enable

# Set up SSL certificate
echo "🔒 Setting up SSL certificate..."
certbot --nginx -d your-domain.com --non-interactive --agree-tos --email admin@spikey.ai

# Set up automatic updates
echo "🔄 Setting up automatic updates..."
apt install -y unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades

# Set up log rotation
cat > /etc/logrotate.d/spikey-ai << 'EOF'
/opt/spikey-ai-bot/logs/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 spikey spikey
    sharedscripts
    postrotate
        pm2 reloadLogs
    endscript
}
EOF

# Create backup script
cat > /opt/spikey-ai-bot/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/opt/backups/spikey-ai"
mkdir -p $BACKUP_DIR
tar -czf "$BACKUP_DIR/spikey-backup-$(date +%Y%m%d).tar.gz" \
    /opt/spikey-ai-bot/data \
    /opt/spikey-ai-bot/brain \
    /opt/spikey-ai-bot/rewards \
    /opt/spikey-ai-bot/.env
# Keep only last 7 backups
ls -t $BACKUP_DIR/spikey-backup-* | tail -n +8 | xargs -r rm
EOF
chmod +x /opt/spikey-ai-bot/backup.sh

# Add cron job for backups
echo "0 2 * * * /opt/spikey-ai-bot/backup.sh" | crontab -u spikey -

# Set up monitoring
echo "📊 Setting up monitoring..."
cat > /etc/prometheus/prometheus.yml << 'EOF'
global:
  scrape_interval: 15s
scrape_configs:
  - job_name: 'spikey-ai-bot'
    static_configs:
      - targets: ['localhost:3000']
EOF

echo "✅ Spikey AI Bot installation complete!"
echo ""
echo "📋 Post-installation steps:"
echo "1. Edit configuration: nano /opt/spikey-ai-bot/.env"
echo "2. Check status: pm2 status"
echo "3. View logs: pm2 logs spikey-ai-bot"
echo "4. Access dashboard: https://your-server-ip"
echo ""
echo "🔧 Useful commands:"
echo "- Restart: pm2 restart spikey-ai-bot"
echo "- Stop: pm2 stop spikey-ai-bot"
echo "- Monitor: pm2 monit"
echo "- Database backup: /opt/spikey-ai-bot/backup.sh"