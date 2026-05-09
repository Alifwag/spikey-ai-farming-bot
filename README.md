# 🤖 Spikey Autonomous AI Farming Bot

Advanced multi-account AI-powered reward automation system with real-time monitoring, self-learning capabilities, and production-grade architecture.

## 🚀 Features

### Core Capabilities
- **Autonomous Reward Farming**: Fully automated reward claiming system
- **AI-Powered Challenge Solving**: DeepSeek, Ollama, and local AI models
- **Multi-Account Support**: Run multiple bot instances simultaneously
- **Real-Time Monitoring**: Live dashboard with WebSocket updates
- **Self-Learning**: Memory-based AI that improves over time
- **Self-Healing**: Automatic error recovery and browser management
- **Human Behavior Simulation**: Natural mouse movements and typing patterns
- **Anti-Detection**: Stealth mode with fingerprint randomization

### AI System
- Hybrid cloud/local AI routing
- Challenge pattern recognition
- OCR and Vision AI support
- Automatic learning from failures
- Memory system for solutions
- Token usage optimization

### Dashboard
- Live browser streaming
- Real-time reward monitoring
- Cooldown tracking
- Analytics and charts
- AI thinking panel
- Mobile-responsive design
- Cyberpunk-themed UI

### Deployment
- Docker support
- PM2 process management
- Nginx reverse proxy
- VPS ready
- Termux Android support
- Cross-platform (Linux/Windows/Mac)

## 📋 Requirements

- Node.js 18+
- Python 3.8+
- Chromium/Chrome
- Tesseract OCR (optional)
- PostgreSQL or SQLite
- Redis (optional, for scaling)

## 🔧 Installation

### Docker (Recommended)
```bash
# Clone repository
git clone https://github.com/spikey/ai-farming-bot.gitcd spikey-ai-farming-bot

# Copy environment file
cp .env.example .env

# Edit configuration
nano .env

# Start with Docker Compose
docker-compose up -d
```

Manual Installation

Ubuntu/Debian

```bash
# Run setup script
sudo bash deploy/ubuntu-setup.sh
```

Termux Android

```bash
# Run setup script
bash deploy/termux-setup.sh
```

Windows

```powershell
# Run setup script (as Administrator)
.\deploy\windows-setup.ps1
```

⚙️ Configuration

Edit .env file with your settings:

```env
# AI Configuration
DEEPSEEK_API_KEY=your_api_key
OLLAMA_HOST=http://localhost:11434

# Email Notifications
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

# Browser
HEADLESS_MODE=false
MAX_CONCURRENT_SESSIONS=5
```

🎮 Usage

Start the bot

```bash
# Using PM2
pm2 start ecosystem.config.js

# Using Docker
docker-compose up -d

# Direct
node server/index.js
```

Access Dashboard

· Open http://localhost:3000
· Login with your credentials
· Add accounts and rewards
· Monitor real-time activity

PM2 Commands

```bash
pm2 start ecosystem.config.js    # Start
pm2 stop spikey-ai-bot           # Stop
pm2 restart spikey-ai-bot        # Restart
pm2 logs spikey-ai-bot           # View logs
pm2 monit                        # Monitor
```

📁 Project Structure

```
spikey-ai-farming-bot/
├── server/                 # Backend server
│   ├── ai/                # AI system
│   ├── core/              # Core functionality
│   ├── brain/             # AI memory storage
│   ├── analytics/         # Analytics engine
│   ├── monitoring/        # Health checks
│   ├── notifications/     # Email/voice alerts
│   └── plugins/           # Plugin system
├── client/                # Frontend dashboard
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── hooks/         # Custom hooks
│   │   └── utils/         # Utilities
│   └── public/            # Static assets
├── deploy/                # Deployment scripts
├── docker-compose.yml     # Docker configuration
├── Dockerfile            # Container build
└── ecosystem.config.js   # PM2 configuration
```

🔌 API Endpoints

Method Endpoint Description
GET /api/rewards List rewards
POST /api/rewards/claim Claim reward
GET /api/accounts List accounts
POST /api/bots/start Start bot
GET /api/analytics Get analytics
GET /api/health Health check

🧠 AI Models

Model Type Use Case
DeepSeek V3 Cloud Primary solver
Ollama Mistral Local Fallback
Llama.cpp Local Offline mode
Tesseract OCR Text extraction

📊 Dashboard Panels

1. Dashboard: Overview and stats
2. Rewards: Reward management
3. Challenges: Challenge monitoring
4. Cooldowns: Timer tracking
5. Live Stream: Browser preview
6. AI Thinking: AI process view
7. Analytics: Performance charts
8. Accounts: Account management
9. Bot Control: Start/stop control
10. Logs: System logs
11. Mobile: Mobile controls

🛡️ Security

· Session encryption
· API rate limiting
· Helmet.js security headers
· CORS protection
· Environment variables for secrets
· Docker security best practices

🔄 Self-Healing

The bot automatically recovers from:

· Browser crashes
· Network failures
· Session expirations
· Memory leaks
· Database errors
· AI model failures

📧 Notifications

Email notifications for:

· Reward claims (success/fail)
· Challenge results
· System errors
· Token warnings
· Bot status changes

🎨 Theme

Cyberpunk-inspired dark theme with:

· Neon accents
· Glass morphism
· Animated elements
· Terminal-style panels
· Responsive design

🤝 Contributing

1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Open pull request

📄 License

MIT License - see LICENSE file

⚠️ Disclaimer

This software is for educational purposes only. Users are responsible for complying with website terms of service and applicable laws.

📞 Support

· GitHub Issues: Report bugs
· Documentation: Wiki
· Email: support@spikey.ai

---

Spikey AI Farming Bot v1.0.0 - Built with ❤️ for the community