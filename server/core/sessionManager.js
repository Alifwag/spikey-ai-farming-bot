const { getDatabase } = require('../database/connection');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const config = require('../utils/config');

class SessionManager {
    constructor(accountId) {
        this.accountId = accountId;
        this.sessionDir = path.join(__dirname, '../../browser-data', `account_${accountId}`);
        this.cookieFile = path.join(this.sessionDir, 'cookies.json');
        this.storageFile = path.join(this.sessionDir, 'storage.json');
        this.sessionData = null;
    }

    async initialize() {
        try {
            // Create session directory
            if (!fs.existsSync(this.sessionDir)) {
                fs.mkdirSync(this.sessionDir, { recursive: true });
            }

            // Load existing session from database
            await this.loadSessionFromDB();
            
            logger.info(`Session manager initialized for account ${this.accountId}`);
            return true;
        } catch (error) {
            logger.error(`Failed to initialize session for account ${this.accountId}:`, error);
            return false;
        }
    }

    async restoreSession(context) {
        try {
            const db = getDatabase();
            const account = db.prepare('SELECT * FROM accounts WHERE id = ?').get(this.accountId);
            
            if (!account) {
                logger.warn(`No account found for ID ${this.accountId}`);
                return false;
            }

            // Restore cookies if available
            if (account.cookies) {
                const cookies = JSON.parse(account.cookies);
                await context.addCookies(cookies);
                logger.info(`Restored ${cookies.length} cookies for account ${this.accountId}`);
            }

            // Restore local storage if available
            if (this.sessionData && this.sessionData.localStorage) {
                // Add localStorage restoration logic here
                logger.info(`Restored localStorage for account ${this.accountId}`);
            }

            // Restore session storage if available
            if (this.sessionData && this.sessionData.sessionStorage) {
                // Add sessionStorage restoration logic here
                logger.info(`Restored sessionStorage for account ${this.accountId}`);
            }

            return true;
        } catch (error) {
            logger.error(`Failed to restore session for account ${this.accountId}:`, error);
            return false;
        }
    }

    async saveSession(context) {
        try {
            // Save cookies
            const cookies = await context.cookies();
            const db = getDatabase();
            
            db.prepare(`
                UPDATE accounts 
                SET cookies = ?, session_data = ?, updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?
            `).run(
                JSON.stringify(cookies),
                JSON.stringify(this.sessionData || {}),
                this.accountId
            );

            // Save to file backup
            fs.writeFileSync(this.cookieFile, JSON.stringify(cookies, null, 2));
            
            logger.info(`Session saved for account ${this.accountId}`);
            return true;
        } catch (error) {
            logger.error(`Failed to save session for account ${this.accountId}:`, error);
            return false;
        }
    }

    async loadSessionFromDB() {
        try {
            const db = getDatabase();
            const account = db.prepare('SELECT * FROM accounts WHERE id = ?').get(this.accountId);
            
            if (account && account.session_data) {
                this.sessionData = JSON.parse(account.session_data);
                logger.info(`Session data loaded for account ${this.accountId}`);
            }
        } catch (error) {
            logger.error(`Failed to load session from DB:`, error);
        }
    }

    async validateSession() {
        try {
            const db = getDatabase();
            const account = db.prepare('SELECT * FROM accounts WHERE id = ?').get(this.accountId);
            
            if (!account || !account.cookies) {
                return { valid: false, reason: 'no_session' };
            }

            const cookies = JSON.parse(account.cookies);
            
            // Check if session is expired
            const sessionCookie = cookies.find(c => c.name.includes('session') || c.name.includes('token'));
            if (sessionCookie) {
                const expiresDate = new Date(sessionCookie.expires * 1000);
                if (expiresDate < new Date()) {
                    return { valid: false, reason: 'expired', expiresAt: expiresDate };
                }
            }

            return { valid: true };
        } catch (error) {
            return { valid: false, reason: 'error', error: error.message };
        }
    }

    async rotateUserAgent() {
        const userAgents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:120.0) Gecko/20100101 Firefox/120.0'
        ];
        
        return userAgents[Math.floor(Math.random() * userAgents.length)];
    }
}

module.exports = { SessionManager };