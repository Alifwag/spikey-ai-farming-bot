const logger = require('../utils/logger');
const { getDatabase } = require('../database/connection');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

class SelfHealing {
    constructor(browserEngine) {
        this.browser = browserEngine;
        this.healthChecks = new Map();
        this.healingActions = new Map();
        this.initializeHealingActions();
        this.startHealthMonitor();
    }

    initializeHealingActions() {
        // Browser crash healing
        this.healingActions.set('browser_crash', async () => {
            logger.info('Self-healing: Browser crash detected');
            await this.browser.close();
            await new Promise(resolve => setTimeout(resolve, 2000));
            await this.browser.initialize();
            return true;
        });

        // Memory leak healing
        this.healingActions.set('high_memory', async () => {
            logger.info('Self-healing: High memory usage detected');
            const used = process.memoryUsage();
            if (used.heapUsed > 1024 * 1024 * 1024) { // 1GB
                logger.warn('Memory usage too high, forcing garbage collection');
                if (global.gc) {
                    global.gc();
                }
                // Clear caches
                this.browser.rewardManager?.clearCache();
            }
            return true;
        });

        // Page crash healing
        this.healingActions.set('page_crash', async () => {
            logger.info('Self-healing: Page crash detected');
            if (this.browser.page) {
                try {
                    await this.browser.page.close();
                } catch (error) {
                    logger.debug('Error closing crashed page:', error);
                }
            }
            this.browser.page = await this.browser.context.newPage();
            return true;
        });

        // Connection lost healing
        this.healingActions.set('connection_lost', async () => {
            logger.info('Self-healing: Connection lost detected');
            // Check internet connectivity
            try {
                await execAsync('ping -c 1 8.8.8.8');
            } catch {
                logger.warn('No internet connection, waiting...');
                await new Promise(resolve => setTimeout(resolve, 30000));
            }
            return true;
        });

        // Database corruption healing
        this.healingActions.set('database_error', async () => {
            logger.info('Self-healing: Database error detected');
            const db = getDatabase();
            try {
                db.pragma('integrity_check');
            } catch {
                logger.error('Database corruption detected, attempting repair...');
                db.pragma('wal_checkpoint(TRUNCATE)');
                db.pragma('optimize');
            }
            return true;
        });
    }

    startHealthMonitor() {
        // Monitor every 30 seconds
        this.healthInterval = setInterval(async () => {
            await this.performHealthCheck();
        }, 30000);

        logger.info('Self-healing health monitor started');
    }

    async performHealthCheck() {
        const checks = [
            this.checkBrowserHealth(),
            this.checkPageHealth(),
            this.checkMemoryUsage(),
            this.checkDatabaseHealth(),
            this.checkNetworkHealth()
        ];

        const results = await Promise.allSettled(checks);
        let healthy = true;

        results.forEach((result, index) => {
            if (result.status === 'rejected' || (result.value && !result.value.healthy)) {
                healthy = false;
                const issue = result.value?.issue || result.reason?.message || 'Unknown';
                logger.warn(`Health check ${index} failed: ${issue}`);
                this.handleHealthIssue(issue);
            }
        });

        return healthy;
    }

    async checkBrowserHealth() {
        try {
            if (!this.browser.browser || !this.browser.browser.isConnected()) {
                return { healthy: false, issue: 'browser_crash' };
            }
            return { healthy: true };
        } catch (error) {
            return { healthy: false, issue: 'browser_crash', error };
        }
    }

    async checkPageHealth() {
        try {
            if (!this.browser.page) {
                return { healthy: false, issue: 'page_crash' };
            }
            await this.browser.page.evaluate(() => true);
            return { healthy: true };
        } catch (error) {
            return { healthy: false, issue: 'page_crash', error };
        }
    }

    async checkMemoryUsage() {
        const used = process.memoryUsage();
        if (used.heapUsed > 1536 * 1024 * 1024) { // 1.5GB
            return { healthy: false, issue: 'high_memory', usage: used };
        }
        return { healthy: true, usage: used };
    }

    async checkDatabaseHealth() {
        try {
            const db = getDatabase();
            db.prepare('SELECT 1').get();
            return { healthy: true };
        } catch (error) {
            return { healthy: false, issue: 'database_error', error };
        }
    }

    async checkNetworkHealth() {
        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            
            const response = await fetch('https://www.google.com', {
                signal: controller.signal
            });
            
            clearTimeout(timeout);
            
            if (!response.ok) {
                return { healthy: false, issue: 'connection_lost' };
            }
            return { healthy: true };
        } catch (error) {
            return { healthy: false, issue: 'connection_lost', error };
        }
    }

    async handleHealthIssue(issue) {
        const action = this.healingActions.get(issue);
        if (action) {
            try {
                logger.info(`Executing healing action for: ${issue}`);
                await action();
                
                // Log healing action
                const db = getDatabase();
                db.prepare(`
                    INSERT INTO logs (level, message, category, account_id, created_at)
                    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                `).run(
                    'info',
                    `Self-healing action executed: ${issue}`,
                    'self_healing',
                    this.browser.accountId
                );
            } catch (error) {
                logger.error(`Healing action failed for ${issue}:`, error);
            }
        }
    }

    stop() {
        if (this.healthInterval) {
            clearInterval(this.healthInterval);
        }
    }

    async forceHeal() {
        logger.info('Forcing full healing cycle...');
        
        // Close and restart browser
        await this.healingActions.get('browser_crash')();
        
        // Clear memory
        await this.healingActions.get('high_memory')();
        
        // Check database
        await this.healingActions.get('database_error')();
        
        logger.info('Full healing cycle completed');
    }
}

module.exports = { SelfHealing };