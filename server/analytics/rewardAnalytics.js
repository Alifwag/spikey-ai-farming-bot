const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');
const moment = require('moment');

class RewardAnalytics {
    constructor() {
        this.cache = new Map();
        this.cacheTimeout = 60000; // 1 minute
    }

    async getDashboardStats(accountId = null) {
        const cacheKey = `dashboard_${accountId || 'all'}`;
        
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey);
            if (Date.now() - cached.timestamp < this.cacheTimeout) {
                return cached.data;
            }
        }
        
        const db = getDatabase();
        
        const stats = {
            today: await this.getTodayStats(accountId),
            weekly: await this.getWeeklyStats(accountId),
            monthly: await this.getMonthlyStats(accountId),
            allTime: await this.getAllTimeStats(accountId),
            topRewards: await this.getTopRewards(accountId),
            challengeStats: await this.getChallengeAnalytics(accountId),
            cooldownStats: await this.getCooldownAnalytics(accountId),
            earningsByHour: await this.getEarningsByHour(accountId),
            successRateTrend: await this.getSuccessRateTrend(accountId),
            aiPerformance: await this.getAIPerformanceStats(accountId)
        };
        
        this.cache.set(cacheKey, {
            data: stats,
            timestamp: Date.now()
        });
        
        return stats;
    }

    async getTodayStats(accountId = null) {
        const db = getDatabase();
        const params = [];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND r.account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                COUNT(*) as total_attempts,
                SUM(CASE WHEN r.status = 'claimed' THEN 1 ELSE 0 END) as successful,
                SUM(CASE WHEN r.status = 'failed' THEN 1 ELSE 0 END) as failed,
                SUM(CASE WHEN r.status = 'cooldown' THEN 1 ELSE 0 END) as in_cooldown,
                COALESCE(SUM(CASE WHEN r.status = 'claimed' THEN r.amount ELSE 0 END), 0) as total_earned,
                COALESCE(AVG(CASE WHEN r.status = 'claimed' THEN r.amount END), 0) as avg_earned
            FROM rewards r
            WHERE DATE(r.updated_at) = DATE('now')
            ${accountFilter}
        `).get(...params);
    }

    async getWeeklyStats(accountId = null) {
        const db = getDatabase();
        const params = [];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                DATE(updated_at) as date,
                COUNT(*) as total,
                SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as successful,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
                SUM(CASE WHEN status = 'claimed' THEN amount ELSE 0 END) as earned
            FROM rewards
            WHERE updated_at >= datetime('now', '-7 days')
            ${accountFilter}
            GROUP BY DATE(updated_at)
            ORDER BY date DESC
        `).all(...params);
    }

    async getMonthlyStats(accountId = null) {
        const db = getDatabase();
        const params = [];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                strftime('%Y-%W', updated_at) as week,
                COUNT(*) as total,
                SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as successful,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
                SUM(CASE WHEN status = 'claimed' THEN amount ELSE 0 END) as earned
            FROM rewards
            WHERE updated_at >= datetime('now', '-30 days')
            ${accountFilter}
            GROUP BY strftime('%Y-%W', updated_at)
            ORDER BY week DESC
        `).all(...params);
    }

    async getAllTimeStats(accountId = null) {
        const db = getDatabase();
        const params = [];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' WHERE account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                COUNT(*) as total_claims,
                SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as successful,
                SUM(amount) as total_earned,
                AVG(amount) as avg_amount,
                MAX(amount) as highest_reward,
                COUNT(DISTINCT reward_type) as unique_rewards
            FROM rewards
            ${accountFilter}
        `).get(...params);
    }

    async getTopRewards(accountId = null, limit = 10) {
        const db = getDatabase();
        const params = [limit];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                reward_type,
                COUNT(*) as claims,
                SUM(amount) as total_earned,
                AVG(amount) as avg_amount,
                MAX(amount) as highest,
                AVG(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) * 100 as success_rate
            FROM rewards
            WHERE status IN ('claimed', 'failed')
            ${accountFilter}
            GROUP BY reward_type
            ORDER BY total_earned DESC
            LIMIT ?
        `).all(...params);
    }

    async getChallengeAnalytics(accountId = null) {
        const db = getDatabase();
        const params = [];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND c.account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                c.challenge_type,
                COUNT(*) as total,
                SUM(CASE WHEN c.status = 'solved' THEN 1 ELSE 0 END) as solved,
                SUM(CASE WHEN c.status = 'failed' THEN 1 ELSE 0 END) as failed,
                AVG(c.confidence) as avg_confidence,
                AVG(c.time_taken_ms) as avg_time_ms,
                AVG(c.tokens_used) as avg_tokens,
                SUM(c.tokens_used) as total_tokens
            FROM challenges c
            WHERE c.created_at >= datetime('now', '-30 days')
            ${accountFilter}
            GROUP BY c.challenge_type
            ORDER BY total DESC
        `).all(...params);
    }

    async getCooldownAnalytics(accountId = null) {
        const db = getDatabase();
        const params = [];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                AVG(cooldown_seconds) as avg_cooldown,
                MIN(cooldown_seconds) as min_cooldown,
                MAX(cooldown_seconds) as max_cooldown,
                COUNT(*) as total_with_cooldown
            FROM rewards
            WHERE cooldown_seconds > 0
            AND status = 'cooldown'
            ${accountFilter}
        `).get(...params);
    }

    async getEarningsByHour(accountId = null, days = 7) {
        const db = getDatabase();
        const params = [days];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                CAST(strftime('%H', claimed_at) AS INTEGER) as hour,
                COUNT(*) as claims,
                SUM(amount) as earned,
                AVG(amount) as avg_amount
            FROM rewards
            WHERE status = 'claimed'
            AND claimed_at >= datetime('now', '-' || ? || ' days')
            ${accountFilter}
            GROUP BY strftime('%H', claimed_at)
            ORDER BY hour
        `).all(...params);
    }

    async getSuccessRateTrend(accountId = null, days = 30) {
        const db = getDatabase();
        const params = [days];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                DATE(updated_at) as date,
                COUNT(*) as total,
                SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as successful,
                ROUND(
                    CAST(SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS FLOAT) / 
                    CAST(COUNT(*) AS FLOAT) * 100, 2
                ) as success_rate
            FROM rewards
            WHERE updated_at >= datetime('now', '-' || ? || ' days')
            ${accountFilter}
            GROUP BY DATE(updated_at)
            ORDER BY date DESC
        `).all(...params);
    }

    async getAIPerformanceStats(accountId = null) {
        const db = getDatabase();
        const params = [];
        let accountFilter = '';
        
        if (accountId) {
            accountFilter = ' AND c.account_id = ?';
            params.push(accountId);
        }
        
        return db.prepare(`
            SELECT 
                c.ai_model,
                COUNT(*) as uses,
                AVG(c.confidence) as avg_confidence,
                AVG(c.time_taken_ms) as avg_time,
                SUM(c.tokens_used) as total_tokens,
                AVG(CASE WHEN c.status = 'solved' THEN 1 ELSE 0 END) * 100 as success_rate
            FROM challenges c
            WHERE c.ai_model IS NOT NULL
            AND c.created_at >= datetime('now', '-7 days')
            ${accountFilter}
            GROUP BY c.ai_model
            ORDER BY uses DESC
        `).all(...params);
    }

    async generateReport(accountId = null) {
        const stats = await this.getDashboardStats(accountId);
        
        return {
            generatedAt: new Date().toISOString(),
            period: {
                start: moment().subtract(30, 'days').format('YYYY-MM-DD'),
                end: moment().format('YYYY-MM-DD')
            },
            summary: {
                totalEarned: stats.allTime.total_earned,
                successRate: stats.allTime.total_claims > 0 ? 
                    ((stats.allTime.successful / stats.allTime.total_claims) * 100).toFixed(1) : 0,
                averageReward: stats.allTime.avg_amount,
                activeCooldowns: stats.today.in_cooldown
            },
            details: stats,
            recommendations: this.generateRecommendations(stats)
        };
    }

    generateRecommendations(stats) {
        const recommendations = [];
        
        if (stats.aiPerformance) {
            const bestModel = stats.aiPerformance[0];
            if (bestModel) {
                recommendations.push({
                    type: 'ai_model',
                    message: `Use ${bestModel.ai_model} for best results (${bestModel.success_rate}% success rate)`,
                    priority: 'high'
                });
            }
        }
        
        if (stats.earningsByHour) {
            const bestHours = stats.earningsByHour
                .filter(h => h.avg_amount > 0)
                .sort((a, b) => b.avg_amount - a.avg_amount)
                .slice(0, 3);
            
            if (bestHours.length > 0) {
                recommendations.push({
                    type: 'timing',
                    message: `Best earning hours: ${bestHours.map(h => `${h.hour}:00`).join(', ')}`,
                    priority: 'medium'
                });
            }
        }
        
        if (stats.topRewards) {
            const lowSuccessRewards = stats.topRewards
                .filter(r => r.success_rate < 50);
            
            if (lowSuccessRewards.length > 0) {
                recommendations.push({
                    type: 'reward_selection',
                    message: `Consider skipping low-success rewards: ${lowSuccessRewards.map(r => r.reward_type).join(', ')}`,
                    priority: 'medium'
                });
            }
        }
        
        return recommendations;
    }

    clearCache() {
        this.cache.clear();
    }
}

module.exports = { RewardAnalytics };