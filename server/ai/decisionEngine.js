// server/ai/decisionEngine.js
const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');

class DecisionEngine {
    constructor() {
        this.decisions = new Map();
        this.weights = {
            rewardValue: 0.3,
            successRate: 0.2,
            timeEfficiency: 0.15,
            resourceCost: 0.15,
            riskLevel: 0.1,
            cooldownTime: 0.1
        };
        this.learningRate = 0.01;
    }

    async shouldClaimReward(reward) {
        const factors = await this.analyzeReward(reward);
        const score = this.calculateScore(factors);
        
        // Dynamic threshold based on learning
        const threshold = this.getDynamicThreshold('claim');
        
        const decision = {
            action: score >= threshold ? 'claim' : 'skip',
            score,
            threshold,
            factors,
            confidence: score,
            reasoning: this.generateReasoning(score, factors)
        };

        // Log decision for learning
        this.logDecision(reward.id, decision);

        return decision;
    }

    async analyzeReward(reward) {
        const db = getDatabase();
        
        // Historical analysis
        const history = db.prepare(`
            SELECT * FROM rewards 
            WHERE reward_type = ? AND account_id = ?
            ORDER BY created_at DESC LIMIT 10
        `).all(reward.reward_type, reward.account_id);

        const successRate = history.filter(r => r.status === 'claimed').length / (history.length || 1);
        const avgCooldown = this.calculateAvgCooldown(history);
        const avgRewardAmount = this.calculateAvgReward(history);

        // Challenge analysis
        const challenges = db.prepare(`
            SELECT * FROM challenges 
            WHERE reward_id IN (SELECT id FROM rewards WHERE reward_type = ?)
            ORDER BY created_at DESC LIMIT 10
        `).all(reward.reward_type);

        const challengeSuccessRate = challenges.length > 0 
            ? challenges.filter(c => c.status === 'solved').length / challenges.length 
            : 1;

        return {
            rewardValue: reward.amount || 0,
            successRate,
            avgCooldown,
            avgRewardAmount,
            challengeSuccessRate,
            currentCooldown: reward.cooldown_seconds || 0,
            priority: reward.priority || 1
        };
    }

    calculateScore(factors) {
        return (
            this.normalizeValue(factors.rewardValue) * this.weights.rewardValue +
            factors.successRate * this.weights.successRate +
            (1 - this.normalizeCooldown(factors.currentCooldown)) * this.weights.timeEfficiency +
            factors.challengeSuccessRate * this.weights.resourceCost +
            (1 - factors.priority * 0.2) * this.weights.riskLevel +
            (1 - this.normalizeCooldown(factors.avgCooldown)) * this.weights.cooldownTime
        );
    }

    normalizeValue(value, maxValue = 100) {
        return Math.min(value / maxValue, 1);
    }

    normalizeCooldown(cooldown, maxCooldown = 86400) {
        return Math.min(cooldown / maxCooldown, 1);
    }

    getDynamicThreshold(decisionType) {
        const db = getDatabase();
        const result = db.prepare(`
            SELECT AVG(metric_value) as avg_threshold 
            FROM analytics 
            WHERE metric_type = ? 
            AND timestamp > datetime('now', '-1 day')
        `).get(`${decisionType}_threshold`);

        return result?.avg_threshold || 0.5;
    }

    generateReasoning(score, factors) {
        const reasons = [];
        
        if (factors.rewardValue > 50) reasons.push('High reward value');
        if (factors.successRate > 0.8) reasons.push('High historical success rate');
        if (factors.currentCooldown < 3600) reasons.push('Short cooldown period');
        if (factors.challengeSuccessRate > 0.9) reasons.push('Easy challenges');
        
        return {
            score,
            reasons,
            recommendation: score > 0.7 ? 'strong_claim' : score > 0.5 ? 'claim' : 'skip'
        };
    }

    calculateAvgCooldown(history) {
        if (!history.length) return 0;
        return history.reduce((sum, r) => sum + (r.cooldown_seconds || 0), 0) / history.length;
    }

    calculateAvgReward(history) {
        if (!history.length) return 0;
        return history.reduce((sum, r) => sum + (r.amount || 0), 0) / history.length;
    }

    logDecision(rewardId, decision) {
        const db = getDatabase();
        db.prepare(`
            INSERT INTO analytics (metric_type, metric_value, metadata, timestamp)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        `).run(
            'reward_decision',
            decision.score,
            JSON.stringify({
                rewardId,
                action: decision.action,
                reasoning: decision.reasoning
            })
        );

        // Update learning
        this.updateWeights(decision);
    }

    updateWeights(decision) {
        // Adjust weights based on outcomes
        if (decision.action === 'claim' && decision.success) {
            // Increase weights that led to successful claim
            Object.keys(this.weights).forEach(key => {
                this.weights[key] *= (1 + this.learningRate);
            });
        } else if (decision.action === 'claim' && !decision.success) {
            // Decrease weights that led to failed claim
            Object.keys(this.weights).forEach(key => {
                this.weights[key] *= (1 - this.learningRate);
            });
        }

        // Normalize weights
        const total = Object.values(this.weights).reduce((a, b) => a + b, 0);
        Object.keys(this.weights).forEach(key => {
            this.weights[key] /= total;
        });
    }

    async getOptimalFarmingTime(accountId) {
        const db = getDatabase();
        const analytics = db.prepare(`
            SELECT 
                strftime('%H', timestamp) as hour,
                COUNT(*) as claim_count,
                AVG(metric_value) as avg_value
            FROM analytics
            WHERE account_id = ? 
            AND metric_type = 'reward_claimed'
            AND timestamp > datetime('now', '-7 days')
            GROUP BY strftime('%H', timestamp)
            ORDER BY avg_value DESC
        `).all(accountId);

        return analytics.map(a => ({
            hour: a.hour,
            expectedValue: a.avg_value,
            successRate: a.claim_count
        }));
    }

    shouldRetryChallenge(failureCount, challengeType) {
        const maxRetries = {
            'captcha': 5,
            'visual': 3,
            'text': 3,
            'math': 2,
            'default': 3
        };

        const maxForType = maxRetries[challengeType] || maxRetries.default;
        
        return {
            shouldRetry: failureCount < maxForType,
            remainingRetries: maxForType - failureCount,
            nextStrategy: this.getRetryStrategy(failureCount, challengeType)
        };
    }

    getRetryStrategy(failureCount, challengeType) {
        const strategies = {
            0: 'standard',
            1: 'enhanced',
            2: 'aggressive',
            3: 'alternative',
            4: 'bypass'
        };

        return strategies[failureCount] || 'abandon';
    }
}

module.exports = { DecisionEngine };