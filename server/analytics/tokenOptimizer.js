const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');

class TokenOptimizer {
    constructor() {
        this.dailyTokenLimit = 1000000; // 1M tokens per day
        this.hourlyTokenLimit = 100000; // 100K tokens per hour
        this.tokenUsage = new Map();
        this.optimizationStrategies = new Map();
        this.cacheEnabled = true;
        this.cacheTTL = 3600000; // 1 hour
        this.responseCache = new Map();
        
        this.initializeStrategies();
    }

    initializeStrategies() {
        this.optimizationStrategies.set('cache_first', async (request) => {
            // Return cached response if available
            const cacheKey = this.generateCacheKey(request);
            if (this.cacheEnabled && this.responseCache.has(cacheKey)) {
                const cached = this.responseCache.get(cacheKey);
                if (Date.now() - cached.timestamp < this.cacheTTL) {
                    return cached.response;
                }
            }
            return null;
        });

        this.optimizationStrategies.set('minimize_context', (request) => {
            // Reduce context size to save tokens
            if (request.prompt && request.prompt.length > 500) {
                return {
                    ...request,
                    prompt: request.prompt.substring(0, 500),
                    truncated: true
                };
            }
            return request;
        });

        this.optimizationStrategies.set('local_first', async (request) => {
            // Try local AI first for simple queries
            if (this.isSimpleQuery(request)) {
                return { route: 'local', priority: 'high' };
            }
            return null;
        });

        this.optimizationStrategies.set('batch_requests', (requests) => {
            // Batch similar requests together
            if (Array.isArray(requests) && requests.length > 1) {
                return this.batchRequests(requests);
            }
            return requests;
        });
    }

    async optimizeRequest(request) {
        let optimizedRequest = request;
        let route = 'cloud'; // default
        
        // Apply optimization strategies
        for (const [name, strategy] of this.optimizationStrategies) {
            try {
                const result = await strategy(optimizedRequest);
                
                if (result) {
                    if (result.route) {
                        route = result.route;
                    }
                    if (result.response || result.prompt !== undefined) {
                        optimizedRequest = result;
                    }
                }
            } catch (error) {
                logger.debug(`Optimization strategy ${name} failed:`, error);
            }
        }
        
        return { request: optimizedRequest, route };
    }

    isSimpleQuery(request) {
        const simplePatterns = [
            /^\d+[\+\-\*\/]\d+$/, // Math
            /^what (is|are)/i, // Simple question
            /^(yes|no|true|false)$/i, // Boolean
            /^select/i, // Selection
            /^\d+$/ // Number only
        ];
        
        const text = request.prompt || request.data?.text || '';
        return simplePatterns.some(pattern => pattern.test(text));
    }

    generateCacheKey(request) {
        const data = JSON.stringify({
            prompt: request.prompt,
            type: request.type,
            data: request.data
        });
        
        let hash = 0;
        for (let i = 0; i < data.length; i++) {
            const char = data.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        
        return hash.toString(36);
    }

    cacheResponse(request, response) {
        if (!this.cacheEnabled) return;
        
        const cacheKey = this.generateCacheKey(request);
        this.responseCache.set(cacheKey, {
            response,
            timestamp: Date.now()
        });
        
        // Clean old cache entries
        if (this.responseCache.size > 1000) {
            this.cleanCache();
        }
    }

    cleanCache() {
        const now = Date.now();
        for (const [key, value] of this.responseCache) {
            if (now - value.timestamp > this.cacheTTL) {
                this.responseCache.delete(key);
            }
        }
    }

    batchRequests(requests) {
        // Combine similar requests to save tokens
        const batched = [];
        const groups = new Map();
        
        for (const request of requests) {
            const type = request.type || 'default';
            if (!groups.has(type)) {
                groups.set(type, []);
            }
            groups.get(type).push(request);
        }
        
        for (const [type, groupRequests] of groups) {
            if (groupRequests.length > 1) {
                // Combine prompts
                const combinedPrompt = groupRequests
                    .map((r, i) => `${i + 1}. ${r.prompt || r.data?.text || ''}`)
                    .join('\n');
                
                batched.push({
                    ...groupRequests[0],
                    prompt: `Answer all of the following:\n${combinedPrompt}\n\nProvide answers as: 1. [answer1] 2. [answer2] etc.`,
                    batchSize: groupRequests.length
                });
            } else {
                batched.push(groupRequests[0]);
            }
        }
        
        return batched;
    }

    trackTokenUsage(tokens, model = 'unknown') {
        const now = Date.now();
        const hourKey = `hour_${Math.floor(now / 3600000)}`;
        const dayKey = `day_${new Date().toDateString()}`;
        
        // Track by hour
        if (!this.tokenUsage.has(hourKey)) {
            this.tokenUsage.set(hourKey, { total: 0, models: {} });
        }
        const hourData = this.tokenUsage.get(hourKey);
        hourData.total += tokens;
        hourData.models[model] = (hourData.models[model] || 0) + tokens;
        
        // Track by day
        if (!this.tokenUsage.has(dayKey)) {
            this.tokenUsage.set(dayKey, { total: 0, models: {} });
        }
        const dayData = this.tokenUsage.get(dayKey);
        dayData.total += tokens;
        dayData.models[model] = (dayData.models[model] || 0) + tokens;
        
        // Check limits
        this.checkTokenLimits();
    }

    checkTokenLimits() {
        const now = Date.now();
        const hourKey = `hour_${Math.floor(now / 3600000)}`;
        const dayKey = `day_${new Date().toDateString()}`;
        
        const hourlyUsage = this.tokenUsage.get(hourKey)?.total || 0;
        const dailyUsage = this.tokenUsage.get(dayKey)?.total || 0;
        
        if (hourlyUsage > this.hourlyTokenLimit * 0.8) {
            logger.warn(`Token usage approaching hourly limit: ${hourlyUsage}/${this.hourlyTokenLimit}`);
            this.applyEmergencyOptimization();
        }
        
        if (dailyUsage > this.dailyTokenLimit * 0.8) {
            logger.warn(`Token usage approaching daily limit: ${dailyUsage}/${this.dailyTokenLimit}`);
            this.applyEmergencyOptimization();
        }
    }

    applyEmergencyOptimization() {
        // Reduce cache TTL
        this.cacheTTL = Math.max(600000, this.cacheTTL * 2); // Minimum 10 minutes
        
        // Increase use of local AI
        this.optimizationStrategies.set('force_local', () => ({ route: 'local' }));
        
        // Reduce max tokens
        process.env.AI_MAX_TOKENS = Math.max(500, parseInt(process.env.AI_MAX_TOKENS || '1000') / 2).toString();
        
        logger.info('Emergency token optimization applied');
    }

    canMakeRequest(tokens = 100) {
        const now = Date.now();
        const hourKey = `hour_${Math.floor(now / 3600000)}`;
        const dayKey = `day_${new Date().toDateString()}`;
        
        const hourlyUsage = this.tokenUsage.get(hourKey)?.total || 0;
        const dailyUsage = this.tokenUsage.get(dayKey)?.total || 0;
        
        return hourlyUsage + tokens <= this.hourlyTokenLimit && 
               dailyUsage + tokens <= this.dailyTokenLimit;
    }

    getUsageStats() {
        const now = Date.now();
        const hourKey = `hour_${Math.floor(now / 3600000)}`;
        const dayKey = `day_${new Date().toDateString()}`;
        
        return {
            hourly: this.tokenUsage.get(hourKey) || { total: 0, models: {} },
            daily: this.tokenUsage.get(dayKey) || { total: 0, models: {} },
            limits: {
                hourly: this.hourlyTokenLimit,
                daily: this.dailyTokenLimit
            },
            cache: {
                enabled: this.cacheEnabled,
                size: this.responseCache.size,
                ttl: this.cacheTTL
            }
        };
    }

    async optimizeTokenUsage(model, prompt) {
        // Estimate tokens based on prompt length (rough estimate: 1 token ≈ 4 characters)
        const estimatedTokens = Math.ceil(prompt.length / 4);
        
        if (!this.canMakeRequest(estimatedTokens + 500)) {
            // Route to local AI
            return {
                model: 'local',
                truncated: true,
                reason: 'token_limit_approaching'
            };
        }
        
        // Optimize prompt if needed
        let optimizedPrompt = prompt;
        if (estimatedTokens > 1000) {
            optimizedPrompt = prompt.substring(0, 4000); // Truncate to ~1000 tokens
        }
        
        return {
            model,
            optimizedPrompt,
            estimatedTokens: Math.ceil(optimizedPrompt.length / 4)
        };
    }
}

module.exports = { TokenOptimizer };