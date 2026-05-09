const logger = require('../utils/logger');
const { getDatabase } = require('../database/connection');

class RewardDetector {
    constructor(browser) {
        this.browser = browser;
        this.detectionPatterns = {
            buttons: [
                'button[class*="claim"]',
                'button[class*="reward"]',
                'button[class*="bonus"]',
                'a[class*="claim"]',
                'a[class*="reward"]',
                '[id*="claim"]',
                '[id*="reward"]',
                '[id*="bonus"]',
                'button:has-text("Claim")',
                'button:has-text("Reward")',
                'button:has-text("Get")',
                'button:has-text("Collect")',
                '.claim-button',
                '.reward-button',
                '.bonus-button',
                '#claim-reward',
                '#claim-button',
                '[data-testid="claim"]'
            ],
            timers: [
                '[class*="countdown"]',
                '[class*="timer"]',
                '[class*="cooldown"]',
                '[data-countdown]',
                '[data-timer]',
                '#cooldown-timer',
                '.countdown-timer',
                'span:has-text("h")',
                'span:has-text("m")'
            ],
            amounts: [
                '[class*="amount"]',
                '[class*="reward-value"]',
                '[class*="prize"]',
                '.reward-amount',
                '#reward-amount'
            ]
        };
    }
    
    async detectRewardButton(reward) {
        logger.info('Detecting reward button...');
        
        try {
            // Use provided selector if available
            if (reward.selector_data) {
                const selectors = JSON.parse(reward.selector_data);
                if (selectors.reward) {
                    const exists = await this.checkElement(selectors.reward);
                    if (exists) {
                        return {
                            found: true,
                            isActive: await this.checkButtonActive(selectors.reward),
                            selector: selectors.reward
                        };
                    }
                }
            }
            
            // Auto-detect using patterns
            for (const pattern of this.detectionPatterns.buttons) {
                const exists = await this.checkElement(pattern);
                if (exists) {
                    const isActive = await this.checkButtonActive(pattern);
                    
                    if (isActive) {
                        // Save detected selector
                        await this.saveSelector(reward, pattern);
                        
                        return {
                            found: true,
                            isActive: true,
                            selector: pattern
                        };
                    }
                }
            }
            
            // Use AI to find button
            const aiDetected = await this.aiDetectButton();
            if (aiDetected) {
                return aiDetected;
            }
            
            return {
                found: false,
                isActive: false,
                selector: null
            };
            
        } catch (error) {
            logger.error('Error detecting reward button:', error);
            return {
                found: false,
                isActive: false,
                error: error.message
            };
        }
    }
    
    async checkElement(selector) {
        try {
            return await this.browser.page.evaluate((sel) => {
                const element = document.querySelector(sel);
                return element && element.offsetParent !== null;
            }, selector);
        } catch {
            return false;
        }
    }
    
    async checkButtonActive(selector) {
        try {
            return await this.browser.page.evaluate((sel) => {
                const element = document.querySelector(sel);
                if (!element) return false;
                
                // Check if disabled
                if (element.disabled || element.classList.contains('disabled')) {
                    return false;
                }
                
                // Check for cooldown indicators
                const text = element.textContent.toLowerCase();
                if (text.includes('wait') || text.includes('cooldown') || text.includes('soon')) {
                    return false;
                }
                
                return true;
            }, selector);
        } catch {
            return false;
        }
    }
    
    async clickRewardButton(reward) {
        try {
            const detection = await this.detectRewardButton(reward);
            
            if (!detection.isActive) {
                return { success: false, error: 'Button not active' };
            }
            
            await this.browser.page.click(detection.selector);
            await this.browser.page.waitForTimeout(2000);
            
            return { success: true };
        } catch (error) {
            logger.error('Error clicking reward button:', error);
            return { success: false, error: error.message };
        }
    }
    
    async detectChallenge() {
        logger.info('Checking for challenges...');
        
        const challengePatterns = [
            'input[type="text"]',
            'input[type="number"]',
            'textarea',
            'select',
            '[class*="challenge"]',
            '[class*="captcha"]',
            '[class*="puzzle"]',
            '[class*="quiz"]',
            '[class*="question"]',
            'iframe[src*="captcha"]',
            'iframe[src*="challenge"]',
            '.challenge-container',
            '#challenge',
            '[data-testid="challenge"]'
        ];
        
        for (const pattern of challengePatterns) {
            const exists = await this.checkElement(pattern);
            if (exists) {
                const challengeData = await this.extractChallengeData(pattern);
                return {
                    exists: true,
                    type: challengeData.type,
                    data: challengeData.data,
                    inputSelector: pattern
                };
            }
        }
        
        return null;
    }
    
    async extractChallengeData(selector) {
        try {
            const data = await this.browser.page.evaluate((sel) => {
                const element = document.querySelector(sel);
                if (!element) return null;
                
                // Get challenge question/image
                const parent = element.closest('div, section, form');
                const text = parent ? parent.textContent.trim() : '';
                const images = parent ? Array.from(parent.querySelectorAll('img')).map(img => img.src) : [];
                
                return {
                    text,
                    images,
                    tagName: element.tagName,
                    type: element.type || 'text',
                    placeholder: element.placeholder || '',
                    options: element.tagName === 'SELECT' ? 
                        Array.from(element.options).map(opt => opt.text) : []
                };
            }, selector);
            
            return {
                type: this.determineChallengeType(data),
                data
            };
        } catch (error) {
            logger.error('Error extracting challenge data:', error);
            return {
                type: 'unknown',
                data: null
            };
        }
    }
    
    determineChallengeType(data) {
        if (!data) return 'unknown';
        
        if (data.images.length > 0) return 'visual';
        if (data.options.length > 0) return 'select';
        if (data.type === 'number') return 'math';
        if (data.text.toLowerCase().includes('captcha')) return 'captcha';
        if (data.text.toLowerCase().includes('?')) return 'question';
        
        return 'text';
    }
    
    async clickSubmitButton() {
        const submitSelectors = [
            'button[type="submit"]',
            'input[type="submit"]',
            'button:has-text("Submit")',
            'button:has-text("Confirm")',
            'button:has-text("OK")',
            'button:has-text("Next")',
            '.submit-button',
            '#submit',
            '[class*="submit"]'
        ];
        
        for (const selector of submitSelectors) {
            const exists = await this.checkElement(selector);
            if (exists) {
                await this.browser.page.click(selector);
                return true;
            }
        }
        
        return false;
    }
    
    async detectRewardAmount() {
        for (const pattern of this.detectionPatterns.amounts) {
            const exists = await this.checkElement(pattern);
            if (exists) {
                const amount = await this.browser.page.$eval(pattern, el => el.textContent.trim());
                return this.parseAmount(amount);
            }
        }
        
        return 0;
    }
    
    parseAmount(text) {
        if (!text) return 0;
        
        // Extract number from text
        const match = text.match(/[\d,.]+/);
        if (match) {
            return parseFloat(match[0].replace(/,/g, ''));
        }
        
        return 0;
    }
    
    async aiDetectButton() {
        try {
            const html = await this.browser.page.content();
            // Use AI to find button (simplified - in production this would call the AI API)
            return null;
        } catch {
            return null;
        }
    }
    
    async saveSelector(reward, selector) {
        const db = getDatabase();
        db.prepare(`
            UPDATE rewards 
            SET selector_data = ? 
            WHERE id = ?
        `).run(JSON.stringify({ reward: selector }), reward.id);
    }
}

module.exports = { RewardDetector };