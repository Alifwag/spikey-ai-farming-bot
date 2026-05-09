const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');

class Challenge {
    constructor(data = {}) {
        this.id = data.id || null;
        this.rewardId = data.reward_id || data.rewardId || null;
        this.accountId = data.account_id || data.accountId || null;
        this.challengeType = data.challenge_type || data.challengeType;
        this.challengeData = data.challenge_data || data.challengeData || {};
        this.solution = data.solution || null;
        this.aiModel = data.ai_model || data.aiModel || null;
        this.confidence = data.confidence || 0;
        this.tokensUsed = data.tokens_used || data.tokensUsed || 0;
        this.timeTakenMs = data.time_taken_ms || data.timeTakenMs || 0;
        this.screenshotPath = data.screenshot_path || data.screenshotPath || null;
        this.status = data.status || 'pending';
        this.retryCount = data.retry_count || data.retryCount || 0;
        this.errorMessage = data.error_message || data.errorMessage || null;
        this.metadata = data.metadata || {};
        this.createdAt = data.created_at || data.createdAt || new Date();
        this.solvedAt = data.solved_at || data.solvedAt || null;
    }

    static findById(id) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM challenges WHERE id = ?').get(id);
    }

    static findByReward(rewardId) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM challenges WHERE reward_id = ? ORDER BY created_at DESC').all(rewardId);
    }

    static findByAccount(accountId) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM challenges WHERE account_id = ? ORDER BY created_at DESC').all(accountId);
    }

    static findPending() {
        const db = getDatabase();
        return db.prepare("SELECT * FROM challenges WHERE status IN ('pending', 'solving') ORDER BY created_at ASC").all();
    }

    static create(data) {
        const db = getDatabase();
        const challenge = new Challenge(data);
        
        const result = db.prepare(`
            INSERT INTO challenges (
                reward_id, account_id, challenge_type, challenge_data,
                solution, ai_model, confidence, tokens_used,
                time_taken_ms, screenshot_path, status,
                retry_count, error_message, metadata,
                created_at, solved_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            challenge.rewardId, challenge.accountId, challenge.challengeType,
            typeof challenge.challengeData === 'object' ? JSON.stringify(challenge.challengeData) : challenge.challengeData,
            challenge.solution, challenge.aiModel, challenge.confidence,
            challenge.tokensUsed, challenge.timeTakenMs, challenge.screenshotPath,
            challenge.status, challenge.retryCount, challenge.errorMessage,
            typeof challenge.metadata === 'object' ? JSON.stringify(challenge.metadata) : challenge.metadata,
            challenge.createdAt.toISOString(), challenge.solvedAt
        );
        
        challenge.id = result.lastInsertRowid;
        return challenge;
    }

    save() {
        const db = getDatabase();
        return db.prepare(`
            UPDATE challenges SET 
                solution = ?, ai_model = ?, confidence = ?,
                tokens_used = ?, time_taken_ms = ?,
                screenshot_path = ?, status = ?,
                retry_count = ?, error_message = ?,
                metadata = ?, solved_at = ?
            WHERE id = ?
        `).run(
            this.solution, this.aiModel, this.confidence,
            this.tokensUsed, this.timeTakenMs,
            this.screenshotPath, this.status,
            this.retryCount, this.errorMessage,
            typeof this.metadata === 'object' ? JSON.stringify(this.metadata) : this.metadata,
            this.solvedAt, this.id
        );
    }

    solved(solution, aiModel, confidence, tokensUsed = 0) {
        this.status = 'solved';
        this.solution = solution;
        this.aiModel = aiModel;
        this.confidence = confidence;
        this.tokensUsed = tokensUsed;
        this.solvedAt = new Date().toISOString();
        return this.save();
    }

    failed(errorMessage = null) {
        this.status = 'failed';
        this.retryCount++;
        this.errorMessage = errorMessage;
        return this.save();
    }

    skip() {
        this.status = 'skipped';
        return this.save();
    }

    solving(aiModel) {
        this.status = 'solving';
        this.aiModel = aiModel;
        return this.save();
    }

    toJSON() {
        return {
            id: this.id,
            rewardId: this.rewardId,
            accountId: this.accountId,
            challengeType: this.challengeType,
            challengeData: typeof this.challengeData === 'string' ? JSON.parse(this.challengeData) : this.challengeData,
            solution: this.solution,
            aiModel: this.aiModel,
            confidence: this.confidence,
            tokensUsed: this.tokensUsed,
            timeTakenMs: this.timeTakenMs,
            screenshotPath: this.screenshotPath,
            status: this.status,
            retryCount: this.retryCount,
            errorMessage: this.errorMessage,
            metadata: typeof this.metadata === 'string' ? JSON.parse(this.metadata) : this.metadata,
            createdAt: this.createdAt,
            solvedAt: this.solvedAt
        };
    }

    static getStats(accountId = null) {
        const db = getDatabase();
        let query = `
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'solved' THEN 1 ELSE 0 END) as solved,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
                SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) as skipped,
                AVG(confidence) as avg_confidence,
                AVG(time_taken_ms) as avg_time_ms,
                SUM(tokens_used) as total_tokens,
                challenge_type
            FROM challenges
        `;
        const params = [];
        
        if (accountId) {
            query += ' WHERE account_id = ?';
            params.push(accountId);
        }
        
        query += ' GROUP BY challenge_type';
        return db.prepare(query).all(...params);
    }

    static getSuccessRate(accountId = null) {
        const db = getDatabase();
        let query = `
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'solved' THEN 1 ELSE 0 END) as successful
            FROM challenges
        `;
        const params = [];
        
        if (accountId) {
            query += ' WHERE account_id = ?';
            params.push(accountId);
        }
        
        const result = db.prepare(query).get(...params);
        if (!result || result.total === 0) return 0;
        return (result.successful / result.total) * 100;
    }
}

module.exports = { Challenge };