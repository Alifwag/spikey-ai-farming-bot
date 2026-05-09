const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');

class Reward {
    constructor(data = {}) {
        this.id = data.id || null;
        this.accountId = data.account_id || data.accountId;
        this.rewardType = data.reward_type || data.rewardType;
        this.rewardName = data.reward_name || data.rewardName;
        this.rewardUrl = data.reward_url || data.rewardUrl;
        this.confirmUrl = data.confirm_url || data.confirmUrl;
        this.amount = data.amount || 0;
        this.currency = data.currency || 'USD';
        this.cooldownSeconds = data.cooldown_seconds || data.cooldownSeconds || 0;
        this.nextClaimTime = data.next_claim_time || data.nextClaimTime || null;
        this.lastClaimTime = data.last_claim_time || data.lastClaimTime || null;
        this.status = data.status || 'pending';
        this.priority = data.priority || 1;
        this.selectorData = data.selector_data || data.selectorData || null;
        this.challengeType = data.challenge_type || data.challengeType || null;
        this.maxRetries = data.max_retries || data.maxRetries || 3;
        this.retryCount = data.retry_count || data.retryCount || 0;
        this.metadata = data.metadata || {};
        this.errorMessage = data.error_message || data.errorMessage || null;
        this.claimedAt = data.claimed_at || data.claimedAt || null;
        this.createdAt = data.created_at || data.createdAt || new Date();
        this.updatedAt = data.updated_at || data.updatedAt || new Date();
    }

    static findById(id) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM rewards WHERE id = ?').get(id);
    }

    static findByAccount(accountId, status = null) {
        const db = getDatabase();
        let query = 'SELECT * FROM rewards WHERE account_id = ?';
        const params = [accountId];
        
        if (status) {
            query += ' AND status = ?';
            params.push(status);
        }
        
        query += ' ORDER BY priority DESC, next_claim_time ASC';
        return db.prepare(query).all(...params);
    }

    static findPendingRewards() {
        const db = getDatabase();
        const now = new Date().toISOString();
        return db.prepare(`
            SELECT * FROM rewards 
            WHERE status = 'pending' 
            AND (next_claim_time IS NULL OR next_claim_time <= ?)
            ORDER BY priority DESC, next_claim_time ASC
        `).all(now);
    }

    static findCooldownRewards() {
        const db = getDatabase();
        return db.prepare(`
            SELECT * FROM rewards 
            WHERE status = 'cooldown'
            ORDER BY next_claim_time ASC
        `).all();
    }

    static async create(data) {
        const db = getDatabase();
        const reward = new Reward(data);
        
        const result = db.prepare(`
            INSERT INTO rewards (
                account_id, reward_type, reward_name, reward_url, confirm_url,
                amount, currency, cooldown_seconds, next_claim_time,
                status, priority, selector_data, challenge_type,
                max_retries, metadata, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            reward.accountId, reward.rewardType, reward.rewardName,
            reward.rewardUrl, reward.confirmUrl, reward.amount,
            reward.currency, reward.cooldownSeconds, reward.nextClaimTime,
            reward.status, reward.priority, 
            typeof reward.selectorData === 'object' ? JSON.stringify(reward.selectorData) : reward.selectorData,
            reward.challengeType, reward.maxRetries,
            typeof reward.metadata === 'object' ? JSON.stringify(reward.metadata) : reward.metadata,
            reward.createdAt.toISOString(), reward.updatedAt.toISOString()
        );
        
        reward.id = result.lastInsertRowid;
        return reward;
    }

    save() {
        const db = getDatabase();
        this.updatedAt = new Date();
        
        return db.prepare(`
            UPDATE rewards SET 
                reward_name = ?, reward_url = ?, confirm_url = ?,
                amount = ?, currency = ?, cooldown_seconds = ?,
                next_claim_time = ?, last_claim_time = ?,
                status = ?, priority = ?, selector_data = ?,
                challenge_type = ?, max_retries = ?, retry_count = ?,
                metadata = ?, error_message = ?,
                claimed_at = ?, updated_at = ?
            WHERE id = ?
        `).run(
            this.rewardName, this.rewardUrl, this.confirmUrl,
            this.amount, this.currency, this.cooldownSeconds,
            this.nextClaimTime, this.lastClaimTime,
            this.status, this.priority,
            typeof this.selectorData === 'object' ? JSON.stringify(this.selectorData) : this.selectorData,
            this.challengeType, this.maxRetries, this.retryCount,
            typeof this.metadata === 'object' ? JSON.stringify(this.metadata) : this.metadata,
            this.errorMessage, this.claimedAt,
            this.updatedAt.toISOString(), this.id
        );
    }

    claim(amount = null) {
        this.status = 'claimed';
        this.claimedAt = new Date().toISOString();
        this.lastClaimTime = new Date().toISOString();
        
        if (amount !== null) {
            this.amount = amount;
        }
        
        if (this.cooldownSeconds > 0) {
            const nextClaim = new Date();
            nextClaim.setSeconds(nextClaim.getSeconds() + this.cooldownSeconds);
            this.nextClaimTime = nextClaim.toISOString();
            this.status = 'cooldown';
        }
        
        return this.save();
    }

    fail(errorMessage = null) {
        this.status = 'failed';
        this.retryCount++;
        this.errorMessage = errorMessage;
        
        if (this.retryCount >= this.maxRetries) {
            this.status = 'expired';
        } else {
            const retryDelay = Math.pow(2, this.retryCount) * 1000; // Exponential backoff
            const nextRetry = new Date(Date.now() + retryDelay);
            this.nextClaimTime = nextRetry.toISOString();
        }
        
        return this.save();
    }

    setCooldown(seconds) {
        this.status = 'cooldown';
        this.cooldownSeconds = seconds;
        const nextClaim = new Date();
        nextClaim.setSeconds(nextClaim.getSeconds() + seconds);
        this.nextClaimTime = nextClaim.toISOString();
        return this.save();
    }

    isAvailable() {
        if (this.status === 'cooldown' && this.nextClaimTime) {
            return new Date(this.nextClaimTime) <= new Date();
        }
        return this.status === 'pending';
    }

    getRemainingCooldown() {
        if (!this.nextClaimTime) return 0;
        const remaining = new Date(this.nextClaimTime) - new Date();
        return Math.max(0, Math.floor(remaining / 1000));
    }

    toJSON() {
        return {
            id: this.id,
            accountId: this.accountId,
            rewardType: this.rewardType,
            rewardName: this.rewardName,
            rewardUrl: this.rewardUrl,
            confirmUrl: this.confirmUrl,
            amount: this.amount,
            currency: this.currency,
            cooldownSeconds: this.cooldownSeconds,
            nextClaimTime: this.nextClaimTime,
            lastClaimTime: this.lastClaimTime,
            status: this.status,
            priority: this.priority,
            selectorData: typeof this.selectorData === 'string' ? JSON.parse(this.selectorData) : this.selectorData,
            challengeType: this.challengeType,
            retryCount: this.retryCount,
            maxRetries: this.maxRetries,
            metadata: typeof this.metadata === 'string' ? JSON.parse(this.metadata) : this.metadata,
            errorMessage: this.errorMessage,
            claimedAt: this.claimedAt,
            isAvailable: this.isAvailable(),
            remainingCooldown: this.getRemainingCooldown(),
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }

    static delete(id) {
        const db = getDatabase();
        return db.prepare('DELETE FROM rewards WHERE id = ?').run(id);
    }

    static deleteByAccount(accountId) {
        const db = getDatabase();
        return db.prepare('DELETE FROM rewards WHERE account_id = ?').run(accountId);
    }

    static getStats(accountId = null) {
        const db = getDatabase();
        let query = `
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as claimed,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
                SUM(CASE WHEN status = 'cooldown' THEN 1 ELSE 0 END) as cooldown,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(amount) as total_value,
                AVG(amount) as avg_value
            FROM rewards
        `;
        const params = [];
        
        if (accountId) {
            query += ' WHERE account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(query).get(...params);
    }
}

module.exports = { Reward };