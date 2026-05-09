const { chromium } = require('playwright-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const { getDatabase } = require('../database/connection');
const { HumanBehavior } = require('./humanBehavior');
const { AntiDetection } = require('./antiDetection');
const { SessionManager } = require('./sessionManager');
const { ErrorRecovery } = require('./errorRecovery');
const { RewardManager } = require('./rewardManager');
const logger = require('../utils/logger');
const config = require('../utils/config');

// Add stealth plugin
chromium.use(StealthPlugin());

class BrowserEngine {
    constructor(accountId) {
        this.accountId = accountId;
        this.browser = null;
        this.context = null;
        this.page = null;
        this.isRunning = false;
        this.humanBehavior = new HumanBehavior();
        this.antiDetection = new AntiDetection();
        this.sessionManager = new SessionManager(accountId);
        this.errorRecovery = new ErrorRecovery(this);
        this.rewardManager = new RewardManager(this);
        this.sessions = new Map();
    }
    
    async initialize() {
        try {
            logger.info(`Initializing browser for account ${this.accountId}`);
            
            const launchOptions = {
                headless: config.get('HEADLESS_MODE') === 'true',
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--disable-gpu',
                    '--disable-web-security',
                    '--disable-features=VizDisplayCompositor',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-renderer-backgrounding',
                ]
            };
            
            this.browser = await chromium.launch(launchOptions);
            
            this.context = await this.browser.newContext({
                viewport: { width: 1920, height: 1080 },
                userAgent: this.antiDetection.getRandomUserAgent(),
                locale: 'en-US',
                timezoneId: this.antiDetection.getRandomTimezone(),
                geolocation: { latitude: 40.7128, longitude: -74.0060 },
                permissions: ['geolocation'],
                colorScheme: 'dark',
                deviceScaleFactor: 1,
                isMobile: false,
                hasTouch: false,
            });
            
            // Apply anti-detection measures
            await this.antiDetection.applyEvasion(this.context);
            
            // Restore session if exists
            await this.sessionManager.restoreSession(this.context);
            
            this.page = await this.context.newPage();
            
            // Add human behavior scripts
            await this.humanBehavior.injectBehaviorScripts(this.page);
            
            this.isRunning = true;
            logger.info(`Browser initialized for account ${this.accountId}`);
            
            return this;
        } catch (error) {
            logger.error(`Failed to initialize browser for account ${this.accountId}:`, error);
            throw error;
        }
    }
    
    async navigate(url) {
        if (!this.page) throw new Error('Page not initialized');
        
        try {
            await this.humanBehavior.simulateIdle();
            await this.page.goto(url, {
                waitUntil: 'networkidle',
                timeout: 30000
            });
            await this.humanBehavior.randomDelay(1000, 3000);
            
            return true;
        } catch (error) {
            logger.error(`Navigation failed for URL ${url}:`, error);
            return await this.errorRecovery.handleNavigationError(url);
        }
    }
    
    async findElement(selector, timeout = 10000) {
        try {
            await this.page.waitForSelector(selector, {
                timeout,
                state: 'visible'
            });
            return await this.page.$(selector);
        } catch (error) {
            logger.warn(`Element not found: ${selector}`);
            return null;
        }
    }
    
    async clickElement(selector) {
        const element = await this.findElement(selector);
        if (element) {
            await this.humanBehavior.simulateMouseMovement();
            await element.click({ delay: this.humanBehavior.getRandomDelay() });
            return true;
        }
        return false;
    }
    
    async takeScreenshot(path) {
        if (!this.page) return null;
        return await this.page.screenshot({
            path,
            fullPage: true,
            type: 'png'
        });
    }
    
    async getPageContent() {
        if (!this.page) return null;
        return await this.page.content();
    }
    
    async executeScript(script) {
        if (!this.page) return null;
        return await this.page.evaluate(script);
    }
    
    async close() {
        this.isRunning = false;
        if (this.browser) {
            await this.sessionManager.saveSession(this.context);
            await this.browser.close();
            logger.info(`Browser closed for account ${this.accountId}`);
        }
    }
    
    async restart() {
        logger.info(`Restarting browser for account ${this.accountId}`);
        await this.close();
        await this.initialize();
        return true;
    }
}

// Multi-account browser manager
class MultiBrowserManager {
    constructor() {
        this.browsers = new Map();
        this.maxConcurrent = config.get('MAX_CONCURRENT_SESSIONS') || 10;
    }
    
    async startAccountBot(accountId) {
        if (this.browsers.size >= this.maxConcurrent) {
            logger.warn('Max concurrent sessions reached');
            return false;
        }
        
        try {
            const browser = new BrowserEngine(accountId);
            await browser.initialize();
            this.browsers.set(accountId, browser);
            
            // Start reward farming loop
            this.startRewardLoop(browser);
            
            return true;
        } catch (error) {
            logger.error(`Failed to start bot for account ${accountId}:`, error);
            return false;
        }
    }
    
    async stopAccountBot(accountId) {
        const browser = this.browsers.get(accountId);
        if (browser) {
            await browser.close();
            this.browsers.delete(accountId);
            return true;
        }
        return false;
    }
    
    async startRewardLoop(browser) {
        const loop = async () => {
            if (!browser.isRunning) return;
            
            try {
                await browser.rewardManager.processRewards();
            } catch (error) {
                logger.error(`Reward loop error for account ${browser.accountId}:`, error);
                await browser.errorRecovery.handleRewardLoopError(error);
            }
            
            // Schedule next loop
            const interval = config.get('REWARD_CHECK_INTERVAL') || 5000;
            setTimeout(() => loop(), interval);
        };
        
        loop();
    }
    
    getBrowser(accountId) {
        return this.browsers.get(accountId);
    }
    
    getAllBrowsers() {
        return Array.from(this.browsers.entries());
    }
    
    getStats() {
        return {
            totalBrowsers: this.browsers.size,
            maxConcurrent: this.maxConcurrent,
            activeAccounts: Array.from(this.browsers.keys())
        };
    }
}

const multiBrowserManager = new MultiBrowserManager();

async function startAllBots() {
    const db = getDatabase();
    const accounts = db.prepare('SELECT id FROM accounts WHERE status = ?').all('active');
    
    for (const account of accounts) {
        await multiBrowserManager.startAccountBot(account.id);
    }
    
    logger.info(`Started ${accounts.length} bot instances`);
}

module.exports = { BrowserEngine, MultiBrowserManager, multiBrowserManager, startAllBots };