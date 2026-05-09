const { getDatabase } = require('../database/connection');
const crypto = require('crypto');
const logger = require('../utils/logger');

class Account {
    constructor(data = {}) {
        this.id = data.id || null;
        this.name = data.name || '';
        this.email = data.email || null;
        this.username = data.username || null;
        this.password = data.password || null;
        this.cookies = data.cookies || null;
        this.sessionData = data.session_data || data.sessionData || null;
        this.status = data.status || 'active';
        this.priority = data.priority || 1;
        this.maxSessions = data.max_sessions || data.maxSessions || 1;
        this.proxyConfig = data.proxy_config || data.proxyConfig || null;
        this.userAgent = data.user_agent || data.userAgent || null;
        this.timezone = data.timezone || 'UTC';
        this.metadata = data.metadata || {};
        this.createdAt = data.created_at || data.createdAt || new Date();
        this.updatedAt = data.updated_at || data.updatedAt || new Date();
    }

    static findById(id) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
    }

    static findByEmail(email) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM accounts WHERE email = ?').get(email);
    }

    static findActive() {
        const db = getDatabase();
        return db.prepare("SELECT * FROM accounts WHERE status = 'active' ORDER BY priority DESC").all();
    }

    static findAll() {
        const db = getDatabase();
        return db.prepare('SELECT * FROM accounts ORDER BY priority DESC, created_at DESC').all();
    }

    static create(data) {
        const db = getDatabase();
        const account = new Account(data);
        
        // Encrypt password if provided
        if (account.password) {
            account.password = Account.encryptPassword(account.password);
        }
        
        const result = db.prepare(`
            INSERT INTO accounts (
                name, email, username, password, cookies,
                session_data, status, priority, max_sessions,
                proxy_config, user_agent, timezone, metadata,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            account.name, account.email, account.username,
            account.password, account.cookies,
            typeof account.sessionData === 'object' ? JSON.stringify(account.sessionData) : account.sessionData,
            account.status, account.priority, account.maxSessions,
            typeof account.proxyConfig === 'object' ? JSON.stringify(account.proxyConfig) : account.proxyConfig,
            account.userAgent, account.timezone,
            typeof account.metadata === 'object' ? JSON.stringify(account.metadata) : account.metadata,
            account.createdAt.toISOString(), account.updatedAt.toISOString()
        );
        
        account.id = result.lastInsertRowid;
        return account;
    }

    save() {
        const db = getDatabase();
        this.updatedAt = new Date();
        
        return db.prepare(`
            UPDATE accounts SET 
                name = ?, email = ?, username = ?,
                cookies = ?, session_data = ?,
                status = ?, priority = ?, max_sessions = ?,
                proxy_config = ?, user_agent = ?, timezone = ?,
                metadata = ?, updated_at = ?
            WHERE id = ?
        `).run(
            this.name, this.email, this.username,
            this.cookies,
            typeof this.sessionData === 'object' ? JSON.stringify(this.sessionData) : this.sessionData,
            this.status, this.priority, this.maxSessions,
            typeof this.proxyConfig === 'object' ? JSON.stringify(this.proxyConfig) : this.proxyConfig,
            this.userAgent, this.timezone,
            typeof this.metadata === 'object' ? JSON.stringify(this.metadata) : this.metadata,
            this.updatedAt.toISOString(), this.id
        );
    }

    activate() {
        this.status = 'active';
        return this.save();
    }

    deactivate() {
        this.status = 'inactive';
        return this.save();
    }

    ban() {
        this.status = 'banned';
        return this.save();
    }

    setError() {
        this.status = 'error';
        return this.save();
    }

    updateCookies(cookies) {
        this.cookies = typeof cookies === 'object' ? JSON.stringify(cookies) : cookies;
        return this.save();
    }

    updateSession(sessionData) {
        this.sessionData = typeof sessionData === 'object' ? JSON.stringify(sessionData) : sessionData;
        return this.save();
    }

    static encryptPassword(password) {
        const key = process.env.ENCRYPTION_KEY || 'spikey_ai_default_key';
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key.padEnd(32).slice(0, 32)), iv);
        let encrypted = cipher.update(password, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return `${iv.toString('hex')}:${encrypted}`;
    }

    static decryptPassword(encryptedPassword) {
        if (!encryptedPassword || !encryptedPassword.includes(':')) return encryptedPassword;
        
        const key = process.env.ENCRYPTION_KEY || 'spikey_ai_default_key';
        const [ivHex, encryptedHex] = encryptedPassword.split(':');
        const iv = Buffer.from(ivHex, 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key.padEnd(32).slice(0, 32)), iv);
        let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            email: this.email,
            username: this.username,
            status: this.status,
            priority: this.priority,
            maxSessions: this.maxSessions,
            proxyConfig: typeof this.proxyConfig === 'string' ? JSON.parse(this.proxyConfig) : this.proxyConfig,
            userAgent: this.userAgent,
            timezone: this.timezone,
            metadata: typeof this.metadata === 'string' ? JSON.parse(this.metadata) : this.metadata,
            hasSession: !!this.cookies,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }

    toSecureJSON() {
        const json = this.toJSON();
        delete json.password;
        delete json.cookies;
        delete json.sessionData;
        return json;
    }

    static delete(id) {
        const db = getDatabase();
        
        // Delete related records
        db.prepare('DELETE FROM rewards WHERE account_id = ?').run(id);
        db.prepare('DELETE FROM challenges WHERE account_id = ?').run(id);
        db.prepare('DELETE FROM analytics WHERE account_id = ?').run(id);
        db.prepare('DELETE FROM reward_history WHERE account_id = ?').run(id);
        db.prepare('DELETE FROM browser_sessions WHERE account_id = ?').run(id);
        
        return db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
    }

    static getStats(accountId) {
        const db = getDatabase();
        
        const stats = {};
        
        // Reward stats
        stats.rewards = db.prepare(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as claimed,
                SUM(amount) as total_value
            FROM rewards WHERE account_id = ?
        `).get(accountId);
        
        // Challenge stats
        stats.challenges = db.prepare(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'solved' THEN 1 ELSE 0 END) as solved
            FROM challenges WHERE account_id = ?
        `).get(accountId);
        
        // Recent activity
        stats.recentActivity = db.prepare(`
            SELECT * FROM reward_history 
            WHERE account_id = ? 
            ORDER BY created_at DESC LIMIT 10
        `).all(accountId);
        
        return stats;
    }
}

module.exports = { Account };