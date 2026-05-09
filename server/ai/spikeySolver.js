const axios = require('axios');
const { getDatabase } = require('../database/connection');
const { MemorySystem } = require('./memorySystem');
const { LearningEngine } = require('./learningEngine');
const { OCR } = require('./ocrEngine');
const { VisionAI } = require('./visionAI');
const { LocalAI } = require('./localAI');
const { HybridRouter } = require('./hybridRouter');
const logger = require('../utils/logger');
const config = require('../utils/config');

class SpikeySolver {
    constructor() {
        this.memory = new MemorySystem();
        this.learning = new LearningEngine();
        this.ocr = new OCR();
        this.vision = new VisionAI();
        this.localAI = new LocalAI();
        this.router = new HybridRouter();
        this.tokenUsage = 0;
        this.solveCount = 0;
        this.successRate = 0;
    }
    
    async solve(challenge) {
        const startTime = Date.now();
        this.solveCount++;
        
        try {
            logger.info(`Spikey AI solving ${challenge.type} challenge...`);
            
            // Check memory first
            const memorySolution = await this.memory.findSolution(challenge);
            if (memorySolution && memorySolution.confidence > 0.9) {
                logger.info('Solution found in memory');
                return {
                    answer: memorySolution.answer,
                    confidence: memorySolution.confidence,
                    tokensUsed: 0,
                    timeTaken: Date.now() - startTime,
                    source: 'memory'
                };
            }
            
            // Process based on challenge type
            let solution;
            
            switch (challenge.type) {
                case 'visual':
                case 'image':
                case 'captcha':
                    solution = await this.solveVisualChallenge(challenge);
                    break;
                    
                case 'question':
                case 'quiz':
                    solution = await this.solveQuestionChallenge(challenge);
                    break;
                    
                case 'math':
                    solution = this.solveMathChallenge(challenge);
                    break;
                    
                case 'select':
                    solution = await this.solveSelectChallenge(challenge);
                    break;
                    
                default:
                    solution = await this.solveGenericChallenge(challenge);
            }
            
            // Learn from this solution
            await this.learning.learn(challenge, solution);
            
            // Save to memory
            await this.memory.saveSolution(challenge, solution);
            
            // Update stats
            if (solution.success) {
                this.successRate = ((this.successRate * (this.solveCount - 1)) + 1) / this.solveCount;
            }
            
            this.tokenUsage += solution.tokensUsed || 0;
            
            return solution;
            
        } catch (error) {
            logger.error('Spikey AI solving error:', error);
            return {
                success: false,
                error: error.message,
                confidence: 0,
                tokensUsed: 0,
                timeTaken: Date.now() - startTime
            };
        }
    }
    
    async solveVisualChallenge(challenge) {
        try {
            // Extract text from image using OCR
            const ocrResult = await this.ocr.extractText(challenge.screenshotPath);
            
            // Use Vision AI for complex images
            const visionResult = await this.vision.analyze(challenge.screenshotPath);
            
            // Combine results
            const combinedAnalysis = {
                text: ocrResult.text,
                objects: visionResult.objects,
                colors: visionResult.colors,
                patterns: visionResult.patterns
            };
            
            // Route to appropriate AI model
            const solution = await this.router.route({
                type: 'vision',
                data: combinedAnalysis,
                challenge
            });
            
            return solution;
            
        } catch (error) {
            logger.error('Visual challenge solving error:', error);
            return { success: false, error: error.message };
        }
    }
    
    async solveQuestionChallenge(challenge) {
        try {
            const prompt = `
                Solve this question accurately:
                
                Question: ${challenge.data.text}
                ${challenge.data.options.length > 0 ? `Options: ${challenge.data.options.join(', ')}` : ''}
                
                Provide the correct answer only.
            `;
            
            const response = await this.router.route({
                type: 'text',
                prompt,
                maxTokens: 100
            });
            
            return {
                success: true,
                answer: response.answer.trim(),
                confidence: response.confidence,
                tokensUsed: response.tokensUsed
            };
            
        } catch (error) {
            logger.error('Question solving error:', error);
            return { success: false, error: error.message };
        }
    }
    
    solveMathChallenge(challenge) {
        try {
            const expression = challenge.data.text.replace(/[^0-9+\-*/().]/g, '');
            const answer = eval(expression);
            
            return {
                success: true,
                answer: answer.toString(),
                confidence: 1.0,
                tokensUsed: 0
            };
        } catch (error) {
            return {
                success: false,
                error: 'Invalid math expression'
            };
        }
    }
    
    async solveSelectChallenge(challenge) {
        // Implement select challenge solving
        return { success: false, error: 'Not implemented' };
    }
    
    async solveGenericChallenge(challenge) {
        // Generic solving using AI
        return { success: false, error: 'Unknown challenge type' };
    }
    
    getStats() {
        return {
            solveCount: this.solveCount,
            successRate: this.successRate,
            tokenUsage: this.tokenUsage,
            memorySize: this.memory.getSize()
        };
    }
}

// Initialize AI system
async function initializeAI() {
    const spikeyAI = new SpikeySolver();
    logger.info('Spikey AI System initialized successfully');
    return spikeyAI;
}

module.exports = { SpikeySolver, initializeAI };