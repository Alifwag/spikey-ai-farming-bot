const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class Config {
    constructor() {
        this.config = {};
        this.configFile = path.join(__dirname, '../../config.json');
        this.loadConfig();
        this.loadEnvConfig();
    }

    loadConfig() {
        try {
            if (fs.existsSync(this.configFile)) {
                const data = fs.readFileSync(this.configFile, 'utf8');
                this.config = JSON.parse(data);
                logger.info('Configuration loaded from file');
            }
        } catch (error) {
            logger.warn('Failed to load config file, using defaults:', error.message);
        }
    }

    loadEnvConfig() {
        // Map environment variables to config
        const envMappings = {
            'PORT': 'server.port',
            'NODE_ENV': 'server.env',
            'HEADLESS_MODE': 'browser.headless',
            'MAX_CONCURRENT_SESSIONS': 'browser.maxSessions',
            'REWARD_CHECK_INTERVAL': 'rewards.checkInterval',
            'MAX_RETRY_ATTEMPTS': 'rewards.maxRetries',
            'AI_MODEL': 'ai.primaryModel',
            'AI_TEMPERATURE': 'ai.temperature',
            'AI_MAX_TOKENS': 'ai.maxTokens',
            'DEEPSEEK_API_KEY': 'ai.deepseekKey',
            'OLLAMA_HOST': 'ai.ollamaHost',
            'SMTP_HOST': 'email.host',
            'SMTP_PORT': 'email.port',
            'SMTP_USER': 'email.user',
            'NOTIFICATION_EMAIL': 'email.notifyEmail'
        };

        Object.entries(envMappings).forEach(([envKey, configPath]) => {
            const value = process.env[envKey];
            if (value !== undefined) {
                this.set(configPath, value);
            }
        });
    }

    get(key, defaultValue = null) {
        const keys = key.split('.');
        let value = this.config;
        
        for (const k of keys) {
            if (value == null || typeof value !== 'object') {
                return defaultValue;
            }
            value = value[k];
        }
        
        return value !== undefined ? value : defaultValue;
    }

    set(key, value) {
        const keys = key.split('.');
        let obj = this.config;
        
        for (let i = 0; i < keys.length - 1; i++) {
            if (!obj[keys[i]]) {
                obj[keys[i]] = {};
            }
            obj = obj[keys[i]];
        }
        
        obj[keys[keys.length - 1]] = value;
    }

    save() {
        try {
            const dir = path.dirname(this.configFile);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            
            fs.writeFileSync(this.configFile, JSON.stringify(this.config, null, 2));
            logger.info('Configuration saved');
            return true;
        } catch (error) {
            logger.error('Failed to save config:', error);
            return false;
        }
    }

    getAll() {
        return { ...this.config };
    }

    getRewardConfig(rewardId) {
        const rewards = this.get('rewards.configs', []);
        return rewards.find(r => r.id === rewardId) || {};
    }

    getAccountConfig(accountId) {
        const accounts = this.get('accounts.configs', []);
        return accounts.find(a => a.id === accountId) || {};
    }

    updateRewardConfig(rewardId, config) {
        const rewards = this.get('rewards.configs', []);
        const index = rewards.findIndex(r => r.id === rewardId);
        
        if (index >= 0) {
            rewards[index] = { ...rewards[index], ...config };
        } else {
            rewards.push({ id: rewardId, ...config });
        }
        
        this.set('rewards.configs', rewards);
        this.save();
    }

    updateAccountConfig(accountId, config) {
        const accounts = this.get('accounts.configs', []);
        const index = accounts.findIndex(a => a.id === accountId);
        
        if (index >= 0) {
            accounts[index] = { ...accounts[index], ...config };
        } else {
            accounts.push({ id: accountId, ...config });
        }
        
        this.set('accounts.configs', accounts);
        this.save();
    }
}

const config = new Config();

module.exports = config;