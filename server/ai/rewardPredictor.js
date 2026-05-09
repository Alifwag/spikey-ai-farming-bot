const { getDatabase } = require('../database/connection');
const { MemorySystem } = require('./memorySystem');
const logger = require('../utils/logger');

class RewardPredictor {
    constructor() {
        this.memory = new MemorySystem();
        this.predictionCache = new Map();
        this.predictionModels = {
            timeBased: this.predictByTime.bind(this),
            patternBased: this.predictByPattern.bind(this),
            valueBased: this.predictByValue.bind(this),
            hybridModel: this.predictHybrid.bind(this)
        };
    }

    async predictBestReward(rewards) {
        logger.info(`Predicting best reward from ${rewards.length} options...`);
        
        const scoredRewards = await Promise.all(
            rewards.map(async (reward) => {
                const score = await this.scoreReward(reward);
                const prediction = await this.generatePrediction(reward);
                
                return {
                    reward,
                    score,
                    prediction,
                    confidence: prediction.confidence
                };
            })
        );
        
        // Sort by score descending
        scoredRewards.sort((a, b) => b.score - a.score);
        
        // Cache predictions
        scoredRewards.forEach(({ reward, prediction }) => {
            this.predictionCache.set(reward.id, prediction);
        });
        
        return scoredRewards;
    }

    async scoreReward(reward) {
        const scores = {
            timeScore: await this.calculateTimeScore(reward),
            valueScore: this.calculateValueScore(reward),
            successScore: await this.calculateSuccessScore(reward),
            cooldownScore: this.calculateCooldownScore(reward),
            challengeScore: await this.calculateChallengeScore(reward)
        };
        
        // Weighted average
        const weights = {
            timeScore: 0.25,
            valueScore: 0.3,
            successScore: 0.25,
            cooldownScore: 0.1,
            challengeScore: 0.1
        };
        
        let totalScore = 0;
        let totalWeight = 0;
        
        Object.entries(scores).forEach(([key, score]) => {
            if (score !== null) {
                totalScore += score * weights[key];
                totalWeight += weights[key];
            }
        });
        
        return totalWeight > 0 ? totalScore / totalWeight : 0;
    }

    async calculateTimeScore(reward) {
        // Rewards available now score higher
        if (reward.status === 'pending') return 1.0;
        
        if (reward.nextClaimTime) {
            const remaining = new Date(reward.nextClaimTime) - new Date();
            if (remaining <= 0) return 1.0;
            
            // Score decreases as wait time increases
            const waitMinutes = remaining / 60000;
            return Math.max(0, 1 - (waitMinutes / 60)); // Linear decay over 1 hour
        }
        
        return 0.5;
    }

    calculateValueScore(reward) {
        if (!reward.amount) return 0;
        
        // Logarithmic scaling for value
        const value = parseFloat(reward.amount);
        return Math.min(1, Math.log10(value + 1) / Math.log10(101));
    }

    async calculateSuccessScore(reward) {
        const db = getDatabase();
        
        // Historical success rate for this reward type
        const history = db.prepare(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as successes
            FROM rewards 
            WHERE reward_type = ? AND account_id = ?
            AND created_at >= datetime('now', '-7 days')
        `).get(reward.reward_type, reward.accountId);
        
        if (!history || history.total === 0) {
            // Check global success rate
            const globalHistory = db.prepare(`
                SELECT 
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as successes
                FROM rewards 
                WHERE reward_type = ?
                AND created_at >= datetime('now', '-30 days')
            `).get(reward.reward_type);
            
            if (!globalHistory || globalHistory.total === 0) return 0.5;
            return globalHistory.successes / globalHistory.total;
        }
        
        return history.successes / history.total;
    }

    calculateCooldownScore(reward) {
        if (!reward.cooldownSeconds) return 0.5;
        
        // Shorter cooldowns are better
        const cooldown = parseInt(reward.cooldownSeconds);
        if (cooldown === 0) return 1;
        
        return Math.max(0, 1 - (cooldown / 86400)); // Linear decay over 24 hours
    }

    async calculateChallengeScore(reward) {
        if (!reward.challengeType) return 1;
        
        // Check AI memory for challenge difficulty
        const difficulty = await this.memory.findSolution({
            type: reward.challengeType,
            data: { text: `difficulty_${reward.reward_type}` }
        });
        
        if (difficulty) {
            return difficulty.confidence;
        }
        
        // Unknown challenge - assume medium difficulty
        return 0.5;
    }

    async generatePrediction(reward) {
        const predictions = [];
        
        for (const [name, modelFn] of Object.entries(this.predictionModels)) {
            try {
                const prediction = await modelFn(reward);
                predictions.push(prediction);
            } catch (error) {
                logger.warn(`Prediction model ${name} failed:`, error);
            }
        }
        
        // Combine predictions
        return this.combinePredictions(predictions);
    }

    async predictByTime(reward) {
        const db = getDatabase();
        
        // Analyze historical timing patterns
        const hourlyData = db.prepare(`
            SELECT 
                CAST(strftime('%H', created_at) AS INTEGER) as hour,
                COUNT(*) as count,
                AVG(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) as success_rate
            FROM rewards 
            WHERE reward_type = ? AND account_id = ?
            AND created_at >= datetime('now', '-7 days')
            GROUP BY strftime('%H', created_at)
            ORDER BY success_rate DESC
        `).all(reward.reward_type, reward.accountId);
        
        const currentHour = new Date().getHours();
        const currentHourData = hourlyData.find(h => h.hour === currentHour);
        
        return {
            model: 'timeBased',
            confidence: currentHourData ? currentHourData.success_rate : 0.5,
            nextBestTime: hourlyData[0]?.hour,
            optimalHours: hourlyData.filter(h => h.success_rate > 0.7).map(h => h.hour)
        };
    }

    async predictByPattern(reward) {
        // Analyze reward patterns from memory
        const pattern = await this.memory.findSolution({
            type: 'reward_pattern',
            data: { text: `pattern_${reward.reward_type}_${reward.accountId}` }
        });
        
        if (pattern) {
            return {
                model: 'patternBased',
                confidence: pattern.confidence,
                pattern: pattern.answer,
                basedOn: 'historical_memory'
            };
        }
        
        return {
            model: 'patternBased',
            confidence: 0.3,
            basedOn: 'insufficient_data'
        };
    }

    async predictByValue(reward) {
        const db = getDatabase();
        
        // Predict based on past values
        const valueHistory = db.prepare(`
            SELECT amount
            FROM rewards 
            WHERE reward_type = ? AND account_id = ?
            AND status = 'claimed'
            ORDER BY created_at DESC
            LIMIT 10
        `).all(reward.reward_type, reward.accountId);
        
        if (valueHistory.length === 0) {
            return {
                model: 'valueBased',
                confidence: 0,
                predictedValue: reward.amount
            };
        }
        
        const values = valueHistory.map(v => v.amount);
        const avgValue = values.reduce((a, b) => a + b, 0) / values.length;
        const variance = values.reduce((a, b) => a + Math.pow(b - avgValue, 2), 0) / values.length;
        
        return {
            model: 'valueBased',
            confidence: Math.min(1, values.length / 10),
            predictedValue: avgValue,
            variance,
            trend: avgValue > reward.amount ? 'increasing' : 'decreasing'
        };
    }

    async predictHybrid(reward) {
        // Combine multiple factors
        const timePred = await this.predictByTime(reward);
        const patternPred = await this.predictByPattern(reward);
        const valuePred = await this.predictByValue(reward);
        
        const avgConfidence = (timePred.confidence + patternPred.confidence + valuePred.confidence) / 3;
        
        return {
            model: 'hybridModel',
            confidence: avgConfidence,
            components: { timePred, patternPred, valuePred },
            recommendation: avgConfidence > 0.7 ? 'claim' : avgConfidence > 0.4 ? 'consider' : 'skip'
        };
    }

    combinePredictions(predictions) {
        if (predictions.length === 0) {
            return {
                confidence: 0,
                recommendation: 'unknown',
                details: 'No predictions available'
            };
        }
        
        const totalConfidence = predictions.reduce((sum, p) => sum + p.confidence, 0);
        const avgConfidence = totalConfidence / predictions.length;
        
        return {
            confidence: avgConfidence,
            predictions,
            recommendation: this.getRecommendation(avgConfidence),
            timestamp: new Date().toISOString()
        };
    }

    getRecommendation(confidence) {
        if (confidence >= 0.8) return 'highly_recommended';
        if (confidence >= 0.6) return 'recommended';
        if (confidence >= 0.4) return 'neutral';
        if (confidence >= 0.2) return 'not_recommended';
        return 'avoid';
    }

    async learnFromResult(rewardId, success) {
        const prediction = this.predictionCache.get(rewardId);
        
        if (prediction) {
            // Update memory with actual result
            await this.memory.saveSolution(
                {
                    type: 'reward_prediction',
                    data: { text: `prediction_${rewardId}` }
                },
                {
                    success,
                    answer: { prediction, actual: success },
                    confidence: success ? 1 : 0
                }
            );
            
            this.predictionCache.delete(rewardId);
        }
    }

    getPredictionStats() {
        return {
            cacheSize: this.predictionCache.size,
            models: Object.keys(this.predictionModels),
            averageConfidence: Array.from(this.predictionCache.values())
                .reduce((sum, p) => sum + p.confidence, 0) / Math.max(1, this.predictionCache.size)
        };
    }
}

module.exports = { RewardPredictor };