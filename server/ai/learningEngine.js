// server/ai/learningEngine.js
const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

class LearningEngine {
    constructor() {
        this.patterns = new Map();
        this.successPatterns = new Map();
        this.failurePatterns = new Map();
        this.learningRate = 0.1;
        this.patternFile = path.join(__dirname, '../brain/patternMemory.json');
        this.loadPatterns();
    }

    async learn(challenge, solution) {
        logger.info('Learning from challenge solution...');

        // Extract patterns
        const pattern = this.extractPattern(challenge);
        
        if (solution.success) {
            await this.reinforceSuccess(pattern, solution);
        } else {
            await this.learnFromFailure(pattern, solution);
        }

        // Update pattern memory
        this.updatePatternMemory(pattern, solution);

        // Save patterns to file
        this.savePatterns();

        // Adjust learning parameters
        this.adaptLearningRate(solution);
    }

    extractPattern(challenge) {
        return {
            type: challenge.type,
            textHash: this.hashText(challenge.data?.text || ''),
            structure: this.analyzeStructure(challenge),
            features: this.extractFeatures(challenge),
            timestamp: new Date()
        };
    }

    hashText(text) {
        let hash = 0;
        for (let i = 0; i < text.length; i++) {
            const char = text.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return hash.toString(36);
    }

    analyzeStructure(challenge) {
        if (!challenge.data) return {};

        return {
            hasImages: !!(challenge.data.images?.length),
            hasOptions: !!(challenge.data.options?.length),
            inputType: challenge.data.type || 'text',
            complexity: this.estimateComplexity(challenge)
        };
    }

    estimateComplexity(challenge) {
        let complexity = 1;

        if (challenge.data?.images?.length) complexity += 2;
        if (challenge.data?.options?.length > 4) complexity += 1;
        if (challenge.data?.text?.length > 100) complexity += 1;
        if (challenge.type === 'captcha') complexity += 3;

        return Math.min(complexity, 10);
    }

    extractFeatures(challenge) {
        const features = [];

        if (challenge.data?.text) {
            features.push(`text_length:${challenge.data.text.length}`);
            features.push(`has_question:${challenge.data.text.includes('?')}`);
        }

        if (challenge.type) {
            features.push(`type:${challenge.type}`);
        }

        return features;
    }

    async reinforceSuccess(pattern, solution) {
        const key = this.getPatternKey(pattern);
        
        if (!this.successPatterns.has(key)) {
            this.successPatterns.set(key, {
                count: 0,
                solutions: [],
                confidence: 0
            });
        }

        const successData = this.successPatterns.get(key);
        successData.count++;
        successData.solutions.push({
            answer: solution.answer,
            confidence: solution.confidence,
            timestamp: new Date()
        });

        // Keep only last 10 solutions
        if (successData.solutions.length > 10) {
            successData.solutions.shift();
        }

        // Update confidence
        successData.confidence = Math.min(
            successData.count / (successData.count + 5),
            0.95
        );

        this.successPatterns.set(key, successData);
    }

    async learnFromFailure(pattern, solution) {
        const key = this.getPatternKey(pattern);

        if (!this.failurePatterns.has(key)) {
            this.failurePatterns.set(key, {
                count: 0,
                errors: [],
                lastError: null
            });
        }

        const failureData = this.failurePatterns.get(key);
        failureData.count++;
        failureData.errors.push({
            error: solution.error,
            timestamp: new Date()
        });
        failureData.lastError = solution.error;

        // Analyze failure cause
        const failureAnalysis = this.analyzeFailure(pattern, solution);
        
        // Store failure analysis
        failureData.analysis = failureAnalysis;

        this.failurePatterns.set(key, failureAnalysis);
    }

    analyzeFailure(pattern, solution) {
        const analysis = {
            cause: 'unknown',
            suggestions: [],
            retryStrategy: 'standard'
        };

        if (solution.error?.includes('timeout')) {
            analysis.cause = 'timeout';
            analysis.suggestions.push('Increase timeout duration');
            analysis.retryStrategy = 'extended_timeout';
        } else if (solution.error?.includes('selector')) {
            analysis.cause = 'selector_not_found';
            analysis.suggestions.push('Update selectors');
            analysis.retryStrategy = 'update_selectors';
        } else if (solution.confidence < 0.3) {
            analysis.cause = 'low_confidence';
            analysis.suggestions.push('Use alternative AI model');
            analysis.retryStrategy = 'alternative_model';
        }

        return analysis;
    }

    getPatternKey(pattern) {
        return `${pattern.type}:${pattern.textHash}`;
    }

    updatePatternMemory(pattern, solution) {
        this.patterns.set(this.getPatternKey(pattern), {
            pattern,
            lastResult: solution.success ? 'success' : 'failure',
            lastUpdate: new Date(),
            totalAttempts: (this.patterns.get(this.getPatternKey(pattern))?.totalAttempts || 0) + 1,
            successCount: (this.patterns.get(this.getPatternKey(pattern))?.successCount || 0) + (solution.success ? 1 : 0)
        });
    }

    adaptLearningRate(solution) {
        if (solution.success && solution.confidence > 0.9) {
            this.learningRate *= 0.99; // Slow down learning when very successful
        } else if (!solution.success) {
            this.learningRate = Math.min(this.learningRate * 1.1, 0.5); // Speed up learning on failures
        }

        // Keep learning rate in bounds
        this.learningRate = Math.max(0.01, Math.min(0.5, this.learningRate));
    }

    getPrediction(challenge) {
        const pattern = this.extractPattern(challenge);
        const key = this.getPatternKey(pattern);

        const successData = this.successPatterns.get(key);
        const failureData = this.failurePatterns.get(key);

        if (!successData && !failureData) {
            return {
                predictedSuccess: 0.5,
                confidence: 0,
                basedOn: 'no_data'
            };
        }

        const totalAttempts = (successData?.count || 0) + (failureData?.count || 0);
        const predictedSuccess = (successData?.count || 0) / totalAttempts;

        return {
            predictedSuccess,
            confidence: Math.min(totalAttempts / 10, 1),
            basedOn: totalAttempts > 5 ? 'strong_evidence' : 'weak_evidence',
            successData,
            failureData
        };
    }

    async savePatterns() {
        try {
            const dir = path.dirname(this.patternFile);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }

            const data = {
                lastUpdated: new Date().toISOString(),
                patterns: Array.from(this.patterns.entries()),
                successPatterns: Array.from(this.successPatterns.entries()),
                failurePatterns: Array.from(this.failurePatterns.entries()),
                learningRate: this.learningRate
            };

            fs.writeFileSync(this.patternFile, JSON.stringify(data, null, 2));
        } catch (error) {
            logger.error('Error saving patterns:', error);
        }
    }

    loadPatterns() {
        try {
            if (fs.existsSync(this.patternFile)) {
                const data = JSON.parse(fs.readFileSync(this.patternFile, 'utf8'));
                
                if (data.patterns) {
                    this.patterns = new Map(data.patterns);
                }
                if (data.successPatterns) {
                    this.successPatterns = new Map(data.successPatterns);
                }
                if (data.failurePatterns) {
                    this.failurePatterns = new Map(data.failurePatterns);
                }
                if (data.learningRate) {
                    this.learningRate = data.learningRate;
                }

                logger.info(`Loaded ${this.patterns.size} patterns from memory`);
            }
        } catch (error) {
            logger.error('Error loading patterns:', error);
        }
    }

    getStats() {
        return {
            totalPatterns: this.patterns.size,
            successPatterns: this.successPatterns.size,
            failurePatterns: this.failurePatterns.size,
            learningRate: this.learningRate,
            averageConfidence: this.calculateAverageConfidence()
        };
    }

    calculateAverageConfidence() {
        let totalConfidence = 0;
        let count = 0;

        for (const [, data] of this.successPatterns) {
            totalConfidence += data.confidence;
            count++;
        }

        return count > 0 ? totalConfidence / count : 0;
    }
}

module.exports = { LearningEngine };