// server/ai/hybridRouter.js
const axios = require('axios');
const { LocalAI } = require('./localAI');
const logger = require('../utils/logger');
const config = require('../utils/config');

class HybridRouter {
    constructor() {
        this.localAI = new LocalAI();
        this.priorityQueue = [];
        this.models = {
            primary: process.env.AI_MODEL || 'deepseek-v3',
            local: process.env.LOCAL_MODEL || 'llama2',
            fallback: process.env.FALLBACK_MODEL || 'ollama/mistral'
        };
        this.modelStatus = new Map();
        this.tokenCache = new Map();
        this.maxRetries = 3;
        this.retryDelay = 1000;
    }

    async route(request) {
        const startTime = Date.now();
        let lastError = null;

        // Try primary cloud AI first
        try {
            const result = await this.callCloudAI(request);
            if (result) {
                this.updateModelStatus('primary', true);
                return { ...result, source: 'cloud', timeTaken: Date.now() - startTime };
            }
        } catch (error) {
            lastError = error;
            this.updateModelStatus('primary', false);
            logger.warn('Primary AI failed, falling back to local AI:', error.message);
        }

        // Try local AI
        try {
            const result = await this.callLocalAI(request);
            if (result) {
                this.updateModelStatus('local', true);
                return { ...result, source: 'local', timeTaken: Date.now() - startTime };
            }
        } catch (error) {
            lastError = error;
            this.updateModelStatus('local', false);
            logger.warn('Local AI failed, falling back to fallback AI:', error.message);
        }

        // Try fallback AI
        try {
            const result = await this.callFallbackAI(request);
            if (result) {
                this.updateModelStatus('fallback', true);
                return { ...result, source: 'fallback', timeTaken: Date.now() - startTime };
            }
        } catch (error) {
            lastError = error;
            this.updateModelStatus('fallback', false);
            logger.error('All AI models failed:', error.message);
        }

        throw new Error(`All AI models failed: ${lastError?.message || 'Unknown error'}`);
    }

    async callCloudAI(request) {
        const apiKey = process.env.DEEPSEEK_API_KEY;
        if (!apiKey) {
            throw new Error('DeepSeek API key not configured');
        }

        // Check token limits
        if (this.isTokenLimitReached()) {
            throw new Error('Token limit reached, switching to local AI');
        }

        const response = await axios.post('https://api.deepseek.ai/v1/chat/completions', {
            model: this.models.primary,
            messages: [
                {
                    role: 'system',
                    content: 'You are Spikey AI, an expert at solving web challenges and captchas. Provide accurate, concise answers.'
                },
                {
                    role: 'user',
                    content: request.prompt || JSON.stringify(request.data)
                }
            ],
            temperature: config.get('AI_TEMPERATURE') || 0.7,
            max_tokens: request.maxTokens || config.get('AI_MAX_TOKENS') || 2000,
            stream: false
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 30000
        });

        const result = response.data.choices[0].message.content;
        const tokensUsed = response.data.usage?.total_tokens || 0;

        // Update token cache
        this.updateTokenUsage(tokensUsed);

        return {
            answer: result,
            confidence: this.calculateConfidence(response.data),
            tokensUsed,
            model: this.models.primary
        };
    }

    async callLocalAI(request) {
        // Try Ollama first
        try {
            const ollamaResponse = await axios.post(`${process.env.OLLAMA_HOST}/api/generate`, {
                model: this.models.local,
                prompt: request.prompt || JSON.stringify(request.data),
                stream: false,
                options: {
                    temperature: 0.7,
                    num_predict: request.maxTokens || 500
                }
            }, {
                timeout: 30000
            });

            return {
                answer: ollamaResponse.data.response,
                confidence: 0.85,
                tokensUsed: ollamaResponse.data.eval_count || 0,
                model: this.models.local
            };
        } catch (ollamaError) {
            logger.warn('Ollama failed, trying llama.cpp:', ollamaError.message);

            // Try llama.cpp
            try {
                const { exec } = require('child_process');
                const { promisify } = require('util');
                const execAsync = promisify(exec);

                const prompt = request.prompt || JSON.stringify(request.data);
                const { stdout } = await execAsync(`echo "${prompt}" | ${process.env.LLAMA_CPP_PATH} -m models/${this.models.local}.gguf -n 500`);

                return {
                    answer: stdout.trim(),
                    confidence: 0.8,
                    tokensUsed: 0,
                    model: 'llama.cpp'
                };
            } catch (llamaError) {
                throw new Error(`Local AI failed: ${llamaError.message}`);
            }
        }
    }

    async callFallbackAI(request) {
        // Use local fallback model
        return await this.localAI.process(request);
    }

    calculateConfidence(response) {
        if (!response.choices || !response.choices[0]) return 0.5;

        const choice = response.choices[0];
        let confidence = 0.7; // Base confidence

        if (choice.finish_reason === 'stop') confidence += 0.1;
        if (response.usage?.total_tokens > 10) confidence += 0.1;
        if (choice.message?.content?.length > 20) confidence += 0.1;

        return Math.min(confidence, 1.0);
    }

    updateModelStatus(model, isOnline) {
        this.modelStatus.set(model, {
            isOnline,
            lastChecked: new Date(),
            consecutiveFailures: isOnline ? 0 : (this.modelStatus.get(model)?.consecutiveFailures || 0) + 1
        });
    }

    isTokenLimitReached() {
        const now = Date.now();
        const windowMs = 60000; // 1 minute window
        const maxTokens = 100000; // Max tokens per minute

        // Clean old entries
        for (const [timestamp] of this.tokenCache) {
            if (now - timestamp > windowMs) {
                this.tokenCache.delete(timestamp);
            }
        }

        // Calculate total tokens in window
        let totalTokens = 0;
        for (const [timestamp, tokens] of this.tokenCache) {
            if (now - timestamp <= windowMs) {
                totalTokens += tokens;
            }
        }

        return totalTokens >= maxTokens;
    }

    updateTokenUsage(tokens) {
        this.tokenCache.set(Date.now(), tokens);
    }

    getStatus() {
        const status = {};
        for (const [model, data] of this.modelStatus) {
            status[model] = {
                ...data,
                isAvailable: data.isOnline && data.consecutiveFailures < 3
            };
        }
        return status;
    }

    async retry(fn, retries = this.maxRetries) {
        for (let i = 0; i < retries; i++) {
            try {
                return await fn();
            } catch (error) {
                if (i === retries - 1) throw error;
                await new Promise(resolve => setTimeout(resolve, this.retryDelay * (i + 1)));
            }
        }
    }
}

module.exports = { HybridRouter };