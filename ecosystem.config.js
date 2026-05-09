// ecosystem.config.js (PM2 configuration)
module.exports = {
    apps: [
        {
            name: 'spikey-ai-bot',
            script: './server/index.js',
            instances: 'max',
            exec_mode: 'cluster',
            watch: false,
            max_memory_restart: '4G',
            env: {
                NODE_ENV: 'production',
                PORT: 3000
            },
            error_file: './logs/pm2-error.log',
            out_file: './logs/pm2-out.log',
            log_file: './logs/pm2-combined.log',
            time: true,
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
            max_size: '10M',
            retain: 5,
            compress: true,
            dateFormat: 'YYYY-MM-DD',
            cron_restart: '0 3 * * *', // Restart daily at 3 AM
            restart_delay: 5000,
            max_restarts: 10,
            min_uptime: '10s',
            listen_timeout: 3000,
            kill_timeout: 5000,
            wait_ready: true,
            shutdown_with_message: true,
            instance_var: 'INSTANCE_ID',
            node_args: [
                '--max-old-space-size=4096',
                '--optimize-for-size',
                '--gc-interval=100',
                '--max-semi-space-size=64'
            ],
            env_production: {
                NODE_ENV: 'production'
            },
            env_development: {
                NODE_ENV: 'development'
            }
        },
        {
            name: 'spikey-ollama',
            script: 'ollama',
            args: 'serve',
            interpreter: 'none',
            watch: false,
            max_memory_restart: '8G',
            env: {
                OLLAMA_HOST: '0.0.0.0:11434'
            }
        }
    ],
    deploy: {
        production: {
            user: 'spikey',
            host: 'your-server-ip',
            ref: 'origin/main',
            repo: 'git@github.com:spikey/ai-farming-bot.git',
            path: '/home/spikey/spikey-ai-bot',
            'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env production',
            'pre-setup': 'apt update && apt install -y nodejs npm chromium-browser'
        }
    }
};