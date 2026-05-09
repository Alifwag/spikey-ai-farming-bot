const logger = require('../utils/logger');
const { getDatabase } = require('../database/connection');

class ErrorRecovery {
    constructor(browserEngine) {
        this.browser = browserEngine;
        this.maxRetries = 3;
        this.retryDelay = 5000;
        this.errorLog = [];
        this.recoveryStrategies = new Map();
        this.initializeStrategies();
    }

    initializeStrategies() {
        // Navigation error strategies
        this.recoveryStrategies.set('navigation_error', async (error) => {
            logger.warn('Handling navigation error...');
            await this.browser.restart();
            return true;
        });

        // Element not found strategies
        this.recoveryStrategies.set('element_not_found', async (error) => {
            logger.warn('Element not found, attempting selector refresh...');
            // Refresh page and retry
            await this.browser.page.reload({ waitUntil: 'networkidle' });
            return true;
        });

        // Timeout error strategies
        this.recoveryStrategies.set('timeout', async (error) => {
            logger.warn('Timeout detected, increasing wait time...');
            // Increase timeout for next attempt
            this.browser.page.setDefaultTimeout(60000);
            return true;
        });

        // Session expired strategies
        this.recoveryStrategies.set('session_expired', async (error) => {
            logger.warn('Session expired, attempting re-login...');
            await this.reLogin();
            return true;
        });

        // Browser crash strategies
        this.recoveryStrategies.set('browser_crash', async (error) => {
            logger.error('Browser crash detected, restarting...');
            await this.browser.close();
            await this.browser.initialize();
            return true;
        });

        // Network error strategies
        this.recoveryStrategies.set('network_error', async (error) => {
            logger.warn('Network error, waiting and retrying...');
            await new Promise(resolve => setTimeout(resolve, 10000));
            return true;
        });
    }

    async handleError(error, context = {}) {
        const errorType = this.classifyError(error);
        
        logger.error(`Error recovery handling: ${errorType}`, {
            error: error.message,
            context
        });

        // Log error
        this.errorLog.push({
            type: errorType,
            message: error.message,
            timestamp: new Date(),
            context
        });

        // Get recovery strategy
        const strategy = this.recoveryStrategies.get(errorType);
        
        if (strategy) {
            for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
                try {
                    logger.info(`Recovery attempt ${attempt}/${this.maxRetries} for ${errorType}`);
                    const recovered = await strategy(error);
                    
                    if (recovered) {
                        logger.info(`Successfully recovered from ${errorType}`);
                        return true;
                    }
                } catch (recoveryError) {
                    logger.error(`Recovery attempt ${attempt} failed:`, recoveryError);
                    
                    if (attempt < this.maxRetries) {
                        await new Promise(resolve => setTimeout(resolve, this.retryDelay * attempt));
                    }
                }
            }
        }

        logger.error(`Failed to recover from ${errorType} after ${this.maxRetries} attempts`);
        return false;
    }

    classifyError(error) {
        const message = error.message?.toLowerCase() || '';
        
        if (message.includes('navigation') || message.includes('ns_error')) {
            return 'navigation_error';
        }
        if (message.includes('selector') || message.includes('element') || message.includes('not found')) {
            return 'element_not_found';
        }
        if (message.includes('timeout') || message.includes('timed out')) {
            return 'timeout';
        }
        if (message.includes('session') || message.includes('cookie') || message.includes('auth')) {
            return 'session_expired';
        }
        if (message.includes('crash') || message.includes('closed') || message.includes('disconnected')) {
            return 'browser_crash';
        }
        if (message.includes('network') || message.includes('fetch') || message.includes('request failed')) {
            return 'network_error';
        }
        
        return 'unknown';
    }

    async handleNavigationError(url) {
        try {
            logger.warn(`Navigation failed for ${url}, attempting recovery...`);
            
            // Check if browser is still alive
            if (!this.browser.isRunning) {
                await this.browser.restart();
            }
            
            // Check internet connectivity
            const isOnline = await this.checkConnectivity();
            if (!isOnline) {
                logger.warn('No internet connection, waiting...');
                await new Promise(resolve => setTimeout(resolve, 30000));
            }
            
            // Retry navigation
            return await this.browser.page.goto(url, {
                waitUntil: 'networkidle',
                timeout: 60000
            });
        } catch (error) {
            logger.error('Navigation recovery failed:', error);
            return false;
        }
    }

    async handleRewardLoopError(error) {
        logger.error('Reward loop error:', error);
        
        // Save current state
        await this.saveErrorState(error);
        
        // Attempt recovery
        const recovered = await this.handleError(error, {
            type: 'reward_loop',
            accountId: this.browser.accountId
        });
        
        if (!recovered) {
            logger.error('Critical error in reward loop, restarting browser...');
            await this.browser.restart();
        }
    }

    async checkConnectivity() {
        try {
            await this.browser.page.evaluate(() => navigator.onLine);
            return true;
        } catch {
            return false;
        }
    }

    async saveErrorState(error) {
        const db = getDatabase();
        db.prepare(`
            INSERT INTO logs (level, message, category, account_id, metadata, created_at)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).run(
            'error',
            error.message,
            'error_recovery',
            this.browser.accountId,
            JSON.stringify({
                stack: error.stack,
                browserRunning: this.browser.isRunning,
                url: this.browser.page?.url()
            })
        );
    }

    async reLogin() {
        logger.info('Attempting re-login...');
        
        const db = getDatabase();
        const account = db.prepare('SELECT * FROM accounts WHERE id = ?').get(this.browser.accountId);
        
        if (account && account.cookies) {
            await this.browser.context.addCookies(JSON.parse(account.cookies));
            return true;
        }
        
        return false;
    }

    getErrorStats() {
        const errors = {};
        this.errorLog.forEach(e => {
            errors[e.type] = (errors[e.type] || 0) + 1;
        });
        
        return {
            totalErrors: this.errorLog.length,
            errorTypes: errors,
            lastError: this.errorLog[this.errorLog.length - 1]
        };
    }
}

module.exports = { ErrorRecovery };