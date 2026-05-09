const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

class VoiceAlert {
    constructor() {
        this.enabled = process.env.VOICE_ENABLED === 'true';
        this.volume = parseFloat(process.env.VOICE_VOLUME || '0.8');
        this.language = process.env.VOICE_LANGUAGE || 'en-US';
        this.speed = parseFloat(process.env.VOICE_SPEED || '1.0');
        this.soundsDir = path.join(__dirname, '../../client/public/sounds');
        this.alertQueue = [];
        this.isSpeaking = false;
        this.speechSynthesizer = null;
        
        this.alertMessages = {
            reward_success: [
                'Reward claimed successfully!',
                'Great! Reward has been collected.',
                'Reward farming successful!'
            ],
            reward_failed: [
                'Reward claim failed. Retrying soon.',
                'Unable to claim reward. Checking again.',
                'Reward attempt unsuccessful.'
            ],
            challenge_success: [
                'Challenge solved successfully!',
                'Challenge completed with high confidence.',
                'AI solved the challenge!'
            ],
            challenge_failed: [
                'Challenge failed. Learning from this attempt.',
                'Unable to solve challenge. Adapting strategy.',
                'Challenge unsuccessful. Will retry with new approach.'
            ],
            cooldown_complete: [
                'Cooldown period complete. Ready to claim!',
                'Cooldown finished. Reward available now!',
                'Waiting period over. Time to claim!'
            ],
            token_warning: [
                'Warning! Token usage approaching limit.',
                'Token limit almost reached. Switching to local AI.',
                'Token conservation mode activated.'
            ],
            error_alert: [
                'Error detected. Self-healing initiated.',
                'System error. Recovery procedures activated.',
                'Alert! System anomaly detected. Taking corrective action.'
            ],
            bot_started: [
                'Spikey AI bot started successfully.',
                'Autonomous farming system online.',
                'AI farming bot is now running.'
            ],
            bot_stopped: [
                'Bot stopped. All sessions closed.',
                'Farming system shutdown complete.',
                'AI bot has been stopped.'
            ]
        };
        
        this.init();
    }

    async init() {
        if (!this.enabled) {
            logger.info('Voice alerts disabled');
            return;
        }

        try {
            // Check if sound directory exists
            if (!fs.existsSync(this.soundsDir)) {
                fs.mkdirSync(this.soundsDir, { recursive: true });
            }

            // Check available TTS engines
            const engines = await this.detectTTSEngines();
            
            if (engines.length === 0) {
                logger.warn('No TTS engines found, voice alerts disabled');
                this.enabled = false;
                return;
            }

            logger.info(`Voice alerts enabled with ${engines.length} TTS engine(s)`);
        } catch (error) {
            logger.error('Failed to initialize voice alerts:', error);
            this.enabled = false;
        }
    }

    async detectTTSEngines() {
        const engines = [];

        try {
            // Check for espeak (Linux)
            const { stdout: espeakCheck } = await execAsync('which espeak 2>/dev/null || echo ""');
            if (espeakCheck.trim()) {
                engines.push('espeak');
            }
        } catch {}

        try {
            // Check for say (macOS)
            const { stdout: sayCheck } = await execAsync('which say 2>/dev/null || echo ""');
            if (sayCheck.trim()) {
                engines.push('say');
            }
        } catch {}

        try {
            // Check for PowerShell (Windows)
            const { stdout: psCheck } = await execAsync('which powershell 2>/dev/null || echo ""');
            if (psCheck.trim()) {
                engines.push('powershell');
            }
        } catch {}

        // Node.js speech support (no external dependencies)
        engines.push('node-speech');

        return engines;
    }

    async speak(text, priority = 1) {
        if (!this.enabled) return;

        this.alertQueue.push({
            text,
            priority,
            timestamp: Date.now()
        });

        // Sort by priority (higher priority first)
        this.alertQueue.sort((a, b) => b.priority - a.priority);

        if (!this.isSpeaking) {
            await this.processQueue();
        }
    }

    async processQueue() {
        if (this.alertQueue.length === 0) {
            this.isSpeaking = false;
            return;
        }

        this.isSpeaking = true;
        const alert = this.alertQueue.shift();

        try {
            await this.synthesizeSpeech(alert.text);
        } catch (error) {
            logger.error('Speech synthesis failed:', error);
        }

        // Small delay between alerts
        await new Promise(resolve => setTimeout(resolve, 500));
        await this.processQueue();
    }

    async synthesizeSpeech(text) {
        const sanitizedText = text.replace(/[<>]/g, '').trim();
        
        try {
            // Try different TTS engines
            try {
                await execAsync(`espeak "${sanitizedText}" -s ${Math.round(this.speed * 175)} -a ${Math.round(this.volume * 200)} 2>/dev/null`);
                return;
            } catch {}

            try {
                await execAsync(`say -v ${this.language === 'en-US' ? 'Samantha' : 'Daniel'} "${sanitizedText}"`);
                return;
            } catch {}

            try {
                await execAsync(`powershell -Command "Add-Type -AssemblyName System.Speech; $speak = New-Object System.Speech.Synthesis.SpeechSynthesizer; $speak.Speak('${sanitizedText}')"`);
                return;
            } catch {}

            // Fallback: log to console
            logger.info(`[VOICE] ${sanitizedText}`);
            
        } catch (error) {
            logger.error('All TTS engines failed:', error);
        }
    }

    alertRewardSuccess(data) {
        const messages = this.alertMessages.reward_success;
        const message = messages[Math.floor(Math.random() * messages.length)];
        const amount = data.amount ? ` Amount: ${data.amount} dollars.` : '';
        
        this.speak(`${message}${amount}`, 2);
    }

    alertRewardFailed(data) {
        const messages = this.alertMessages.reward_failed;
        const message = messages[Math.floor(Math.random() * messages.length)];
        
        this.speak(message, 3);
    }

    alertChallengeSuccess(data) {
        const messages = this.alertMessages.challenge_success;
        const message = messages[Math.floor(Math.random() * messages.length)];
        const confidence = data.confidence ? ` Confidence: ${Math.round(data.confidence * 100)} percent.` : '';
        
        this.speak(`${message}${confidence}`, 2);
    }

    alertChallengeFailed(data) {
        const messages = this.alertMessages.challenge_failed;
        const message = messages[Math.floor(Math.random() * messages.length)];
        
        this.speak(message, 3);
    }

    alertCooldownComplete(data) {
        const messages = this.alertMessages.cooldown_complete;
        const message = messages[Math.floor(Math.random() * messages.length)];
        const rewardType = data.rewardType ? ` for ${data.rewardType}` : '';
        
        this.speak(`${message}${rewardType}`, 4);
    }

    alertTokenWarning(data) {
        const messages = this.alertMessages.token_warning;
        const message = messages[Math.floor(Math.random() * messages.length)];
        const usage = data.tokenUsagePercent ? ` Current usage is ${data.tokenUsagePercent} percent.` : '';
        
        this.speak(`${message}${usage}`, 5);
    }

    alertError(data) {
        const messages = this.alertMessages.error_alert;
        const message = messages[Math.floor(Math.random() * messages.length)];
        
        this.speak(message, 5);
    }

    alertBotStarted() {
        const messages = this.alertMessages.bot_started;
        const message = messages[Math.floor(Math.random() * messages.length)];
        
        this.speak(message, 1);
    }

    alertBotStopped() {
        const messages = this.alertMessages.bot_stopped;
        const message = messages[Math.floor(Math.random() * messages.length)];
        
        this.speak(message, 1);
    }

    playSound(soundName) {
        const soundFile = path.join(this.soundsDir, `${soundName}.mp3`);
        
        if (!fs.existsSync(soundFile)) {
            logger.warn(`Sound file not found: ${soundName}`);
            return;
        }

        try {
            // Try different audio players
            const players = ['ffplay', 'aplay', 'afplay', 'powershell -c (New-Object Media.SoundPlayer'];
            
            for (const player of players) {
                try {
                    exec(`${player} "${soundFile}" -nodisp -autoexit -loglevel quiet 2>/dev/null &`);
                    break;
                } catch {}
            }
        } catch (error) {
            logger.error('Failed to play sound:', error);
        }
    }

    enable() {
        this.enabled = true;
        logger.info('Voice alerts enabled');
    }

    disable() {
        this.enabled = false;
        logger.info('Voice alerts disabled');
    }

    getStatus() {
        return {
            enabled: this.enabled,
            queueLength: this.alertQueue.length,
            isSpeaking: this.isSpeaking,
            language: this.language,
            volume: this.volume,
            speed: this.speed
        };
    }

    clearQueue() {
        this.alertQueue = [];
        this.isSpeaking = false;
        logger.info('Voice alert queue cleared');
    }
}

module.exports = { VoiceAlert };