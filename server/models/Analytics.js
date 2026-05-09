const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');

class Analytics {
    constructor(data = {}) {
        this.id = data.id || null;
        this.accountId = data.account_id || data.accountId || null;
        this.metricType = data.metric_type || data.metricType;
        this.metricName = data.metric_name || data.metricName || null;
        this.metricValue = data.metric_value || data.metricValue;
        this.metadata = data.metadata || {};
        this.timestamp = data.timestamp || new Date();
    }

    static record(metricType, metricValue, metadata = {}, accountId = null) {
        const db = getDatabase();
        
        return db.prepare(`
            INSERT INTO analytics (account_id, metric_type, metric_name, metric_value, metadata, timestamp)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            accountId,
            metricType,
            metadata.name || metricType,
            metricValue,
            typeof metadata === 'object' ? JSON.stringify(metadata) : metadata,
            new Date().toISOString()
        );
    }

    static recordRewardClaim(accountId, amount, rewardType, metadata = {}) {
        return Analytics.record('reward_claim', amount, {
            name: 'reward_claimed',
            rewardType,
            ...metadata
        }, accountId);
    }

    static recordRewardFail(accountId, rewardType, errorMessage, metadata = {}) {
        return Analytics.record('reward_fail', 0, {
            name: 'reward_failed',
            rewardType,
            errorMessage,
            ...metadata
        }, accountId);
    }

    static recordChallengeSolved(accountId, confidence, timeTakenMs, tokensUsed, metadata = {}) {
        return Analytics.record('challenge_solved', confidence, {
            name: 'challenge_solved',
            timeTakenMs,
            tokensUsed,
            ...metadata
        }, accountId);
    }

    static recordChallengeFailed(accountId, errorMessage, metadata = {}) {
        return Analytics.record('challenge_failed', 0, {
            name: 'challenge_failed',
            errorMessage,
            ...metadata
        }, accountId);
    }

    static recordAICall(model, tokensUsed, responseTime, cost = 0, metadata = {}) {
        return Analytics.record('ai_call', tokensUsed, {
            name: 'ai_call',
            model,
            responseTime,
            cost,
            ...metadata
        });
    }

    static recordCooldown(accountId, rewardId, durationSeconds, metadata = {}) {
        return Analytics.record('cooldown', durationSeconds, {
            name: 'cooldown',
            rewardId,
            ...metadata
        }, accountId);
    }

    static recordError(accountId, errorType, errorMessage, metadata = {}) {
        return Analytics.record('error', 1, {
            name: 'error',
            errorType,
            errorMessage,
            ...metadata
        }, accountId);
    }

    static getRewardStats(accountId = null, days = 7) {
        const db = getDatabase();
        const params = [days];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                DATE(timestamp) as date,
                COUNT(*) as total_rewards,
                SUM(CASE WHEN metric_type = 'reward_claim' THEN metric_value ELSE 0 END) as total_value,
                AVG(CASE WHEN metric_type = 'reward_claim' THEN metric_value ELSE NULL END) as avg_value,
                SUM(CASE WHEN metric_type = 'reward_fail' THEN 1 ELSE 0 END) as failed_claims
            FROM analytics 
            WHERE (metric_type = 'reward_claim' OR metric_type = 'reward_fail')
            ${accountFilter}
            AND timestamp >= datetime('now', '-' || ? || ' days')
            GROUP BY DATE(timestamp)
            ORDER BY date DESC
        `).all(...params);
    }

    static getChallengeStats(accountId = null, days = 7) {
        const db = getDatabase();
        const params = [days];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                DATE(timestamp) as date,
                SUM(CASE WHEN metric_type = 'challenge_solved' THEN 1 ELSE 0 END) as solved,
                SUM(CASE WHEN metric_type = 'challenge_failed' THEN 1 ELSE 0 END) as failed,
                AVG(CASE WHEN metric_type = 'challenge_solved' THEN metric_value ELSE NULL END) as avg_confidence
            FROM analytics 
            WHERE (metric_type = 'challenge_solved' OR metric_type = 'challenge_failed')
            ${accountFilter}
            AND timestamp >= datetime('now', '-' || ? || ' days')
            GROUP BY DATE(timestamp)
            ORDER BY date DESC
        `).all(...params);
    }

    static getAIUsageStats(days = 7) {
        const db = getDatabase();
        
        return db.prepare(`
            SELECT 
                DATE(timestamp) as date,
                COUNT(*) as api_calls,
                SUM(metric_value) as total_tokens,
                AVG(JSON_EXTRACT(metadata, '$.responseTime')) as avg_response_time,
                SUM(JSON_EXTRACT(metadata, '$.cost')) as total_cost
            FROM analytics 
            WHERE metric_type = 'ai_call'
            AND timestamp >= datetime('now', '-' || ? || ' days')
            GROUP BY DATE(timestamp)
            ORDER BY date DESC
        `).all(days);
    }

    static getPerformanceMetrics(accountId = null, days = 1) {
        const db = getDatabase();
        const params = [days];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                COUNT(*) as total_events,
                AVG(metric_value) as avg_value,
                MAX(metric_value) as max_value,
                MIN(metric_value) as min_value,
                metric_type
            FROM analytics 
            WHERE timestamp >= datetime('now', '-' || ? || ' days')
            ${accountFilter}
            GROUP BY metric_type
        `).all(...params);
    }

    static getSuccessRate(metricType = 'reward_claim', days = 7) {
        const db = getDatabase();
        
        const result = db.prepare(`
            SELECT 
                SUM(CASE WHEN metric_type = ? THEN 1 ELSE 0 END) as successes,
                SUM(CASE WHEN metric_type = 'reward_fail' THEN 1 ELSE 0 END) as failures
            FROM analytics 
            WHERE timestamp >= datetime('now', '-' || ? || ' days')
        `).get(metricType, days);
        
        if (!result || (result.successes + result.failures) === 0) return 0;
        return (result.successes / (result.successes + result.failures)) * 100;
    }

    static cleanup(daysToKeep = 30) {
        const db = getDatabase();
        return db.prepare(`
            DELETE FROM analytics 
            WHERE timestamp < datetime('now', '-' || ? || ' days')
        `).run(daysToKeep);
    }
}

module.exports = { Analytics };