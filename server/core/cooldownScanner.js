const logger = require('../utils/logger');

class CooldownScanner {
    constructor(browser) {
        this.browser = browser;
        this.cooldownPatterns = [
            // Timer text patterns
            /(\d+)\s*hours?\s*(\d+)\s*minutes?/i,
            /(\d+)\s*hrs?\s*(\d+)\s*mins?/i,
            /(\d+):(\d+):(\d+)/,
            /(\d+)h\s*(\d+)m/,
            /(\d+)m\s*(\d+)s/,
            // Next claim patterns
            /next claim.*?(\d+:\d+)/i,
            /available in.*?(\d+)\s*(hour|minute|second)/i,
            /claim in.*?(\d+)\s*(hour|minute|second)/i,
            /wait.*?(\d+)\s*(hour|minute|second)/i,
        ];
    }
    
    async checkCooldown(reward) {
        logger.info(`Checking cooldown for reward ${reward.id}`);
        
        try {
            // Navigate to reward URL if not there
            if (!this.browser.page.url().includes(reward.reward_url)) {
                await this.browser.navigate(reward.reward_url);
            }
            
            // Scan for cooldown timers
            const timerData = await this.scanTimers();
            
            if (timerData) {
                const remainingTime = this.parseTimeRemaining(timerData);
                
                return {
                    isReady: remainingTime <= 0,
                    remainingTime,
                    timerText: timerData.text,
                    nextClaimTime: new Date(Date.now() + remainingTime)
                };
            }
            
            // Check if reward is active
            const isActive = await this.checkRewardActive();
            
            return {
                isReady: isActive,
                remainingTime: isActive ? 0 : Infinity,
                timerText: null,
                nextClaimTime: null
            };
            
        } catch (error) {
            logger.error(`Error checking cooldown:`, error);
            return {
                isReady: false,
                remainingTime: Infinity,
                error: error.message
            };
        }
    }
    
    async scanTimers() {
        try {
            // Look for countdown elements
            const timerSelectors = [
                '[class*="countdown"]',
                '[class*="timer"]',
                '[class*="cooldown"]',
                '[data-countdown]',
                '[data-timer]',
                '#countdown',
                '.countdown-timer',
                '.timer-container',
                '[id*="timer"]',
                '[id*="countdown"]'
            ];
            
            for (const selector of timerSelectors) {
                const element = await this.browser.page.$(selector);
                if (element) {
                    const text = await element.textContent();
                    const parsedTime = this.parseTimerText(text);
                    
                    if (parsedTime) {
                        return {
                            text,
                            milliseconds: parsedTime,
                            selector
                        };
                    }
                }
            }
            
            // Scan whole page for timer text
            const pageText = await this.browser.page.evaluate(() => document.body.innerText);
            
            for (const pattern of this.cooldownPatterns) {
                const match = pageText.match(pattern);
                if (match) {
                    const timeMs = this.convertTimeMatchToMs(match);
                    return {
                        text: match[0],
                        milliseconds: timeMs
                    };
                }
            }
            
            return null;
        } catch (error) {
            logger.error('Error scanning timers:', error);
            return null;
        }
    }
    
    parseTimerText(text) {
        if (!text) return null;
        
        // Try different time formats
        const formats = [
            // HH:MM:SS
            { regex: /(\d+):(\d+):(\d+)/, calc: (m) => parseInt(m[1])*3600000 + parseInt(m[2])*60000 + parseInt(m[3])*1000 },
            // MM:SS
            { regex: /(\d+):(\d+)/, calc: (m) => parseInt(m[1])*60000 + parseInt(m[2])*1000 },
            // X hours Y minutes
            { regex: /(\d+)\s*hours?\s*(\d+)\s*minutes?/i, calc: (m) => parseInt(m[1])*3600000 + parseInt(m[2])*60000 },
            // Xh Ym
            { regex: /(\d+)h\s*(\d+)m/i, calc: (m) => parseInt(m[1])*3600000 + parseInt(m[2])*60000 },
            // X minutes
            { regex: /(\d+)\s*minutes?/i, calc: (m) => parseInt(m[1])*60000 },
            // X seconds
            { regex: /(\d+)\s*seconds?/i, calc: (m) => parseInt(m[1])*1000 },
        ];
        
        for (const format of formats) {
            const match = text.match(format.regex);
            if (match) {
                return format.calc(match);
            }
        }
        
        return null;
    }
    
    convertTimeMatchToMs(match) {
        // Implement conversion based on match groups
        return 0;
    }
    
    parseTimeRemaining(timerData) {
        if (timerData.milliseconds) {
            return timerData.milliseconds;
        }
        return Infinity;
    }
    
    async checkRewardActive() {
        try {
            // Check if reward button is enabled and active
            return await this.browser.page.evaluate(() => {
                const buttons = document.querySelectorAll('button, a');
                for (const button of buttons) {
                    const text = button.textContent.toLowerCase();
                    if ((text.includes('claim') || text.includes('reward') || text.includes('get')) &&
                        !button.disabled &&
                        !button.classList.contains('disabled') &&
                        button.offsetParent !== null) {
                        return true;
                    }
                }
                return false;
            });
        } catch {
            return false;
        }
    }
    
    // Real-time countdown monitoring
    startCountdownMonitor(rewardId, callback) {
        this.countdownInterval = setInterval(async () => {
            const status = await this.checkCooldown({ id: rewardId });
            callback(status);
            
            if (status.isReady) {
                clearInterval(this.countdownInterval);
            }
        }, 1000);
    }
    
    stopCountdownMonitor() {
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
        }
    }
}

module.exports = { CooldownScanner };