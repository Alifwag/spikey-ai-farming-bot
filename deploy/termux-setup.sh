#!/bin/bash
# deploy/termux-setup.sh
# Spikey AI Bot - Termux Android Setup Script

echo "🤖 Spikey AI Farming Bot - Termux Setup"
echo "========================================"

# Update packages
echo "📦 Updating packages..."
pkg update -y && pkg upgrade -y

# Install dependencies
echo "📦 Installing dependencies..."
pkg install -y \
    nodejs \
    nodejs-lts \
    git \
    curl \
    wget \
    python \
    make \
    clang \
    binutils \
    openssl \
    openssh \
    termux-api \
    chromium \
    x11-repo \
    tesseract \
    tesseract-data-eng \
    imagemagick \
    ffmpeg \
    redis \
    postgresql \
    nginx

# Set up Node.js
echo "⚙️ Configuring Node.js..."
npm install -g npm@latest
npm install -g pm2 nodemon yarn

# Create app directory
echo "📁 Creating app directory..."
mkdir -p ~/spikey-ai-bot
cd ~/spikey-ai-bot

# Clone repository (or copy files)
echo "📥 Cloning repository..."
git clone https://github.com/spikey/ai-farming-bot.git .

# Install npm dependencies
echo "📦 Installing npm dependencies..."
npm ci --production

# Build client
echo "🏗️ Building client..."
cd client && npm install && npm run build && cd ..

# Set up environment
echo "⚙️ Setting up environment..."
if [ ! -f .env ]; then
    cp .env.example .env
    echo "⚠️ Please edit .env with your configuration"
fi

# Create data directories
echo "📁 Creating data directories..."
mkdir -p data logs screenshots browser-data brain rewards config

# Set up PostgreSQL
echo "🗄️ Setting up PostgreSQL..."
pg_ctl -D $PREFIX/var/lib/postgresql start
createuser spikey
createdb spikey_ai -O spikey

# Set up Redis
echo "🔴 Starting Redis..."
redis-server --daemonize yes

# Set up PM2
echo "🚀 Setting up PM2..."
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# Set up auto-start on Termux boot
echo "🔄 Setting up auto-start..."
mkdir -p ~/.termux/boot
cat > ~/.termux/boot/start-spikey << 'EOF'
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock
cd ~/spikey-ai-bot
pg_ctl -D $PREFIX/var/lib/postgresql start
redis-server --daemonize yes
pm2 resurrect
EOF
chmod +x ~/.termux/boot/start-spikey

echo "✅ Spikey AI Bot setup complete!"
echo "🌐 Access dashboard at: http://localhost:3000"
echo "📊 Monitor with: pm2 monit"
echo "📝 View logs with: pm2 logs spikey-ai-bot"