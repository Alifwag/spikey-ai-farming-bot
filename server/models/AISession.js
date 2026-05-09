const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');

class AISession {
    constructor(data = {}) {
        this.id = data.id || null;
        this.sessionType = data.session_type || data.sessionType;
        this.modelUsed = data.model_used || data.modelUsed || null;
        this.provider = data.provider || null;
        this.promptTokens = data.prompt_tokens || data.promptTokens || 0;
        this.completionTokens = data.completion_tokens || data.completionTokens || 0;
        this.totalTokens = data.total_tokens || data.totalTokens || 0;
        this.responseTimeMs = data.response_time_ms || data.responseTimeMs || null;
        this.confidence = data.confidence || 0;
        this.temperature = data.temperature || 0.7;
        this.maxTokens = data.max_tokens || data.maxTokens || 2000;
        this.memoryUsed = data.memory_used || data.memoryUsed || null;
        this.context = data.context || null;
        this.response = data.response || null;
        this.error = data.error || null;
        this.cost = data.cost || 0;
        this.createdAt = data.created_at || data.createdAt || new Date();
    }

    static findById(id) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM ai_sessions WHERE id = ?').get(id);
    }

    static findRecent(limit = 50) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM ai_sessions ORDER BY created_at DESC LIMIT ?').all(limit);
    }

    static findByModel(model, limit = 50) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM ai_sessions WHERE model_used = ? ORDER BY created_at DESC LIMIT ?').all(model, limit);
    }

    static create(data) {
        const db = getDatabase();
        const session = new AISession(data);
        
        const result = db.prepare(`
            INSERT INTO ai_sessions (
                session_type, model_used, provider,
                prompt_tokens, completion_tokens, total_tokens,
                response_time_ms, confidence, temperature,
                max_tokens, memory_used, context,
                response, error, cost, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            session.sessionType, session.modelUsed, session.provider,
            session.promptTokens, session.completionTokens, session.totalTokens,
            session.responseTimeMs, session.confidence, session.temperature,
            session.maxTokens, session.memoryUsed, session.context,
            session.response, session.error, session.cost,
            session.createdAt.toISOString()
        );
        
        session.id = result.lastInsertRowid;
        return session;
    }

    static getTokenUsage(timeframe = 'day') {
        const db = getDatabase();
        let timeFilter;
        
        switch (timeframe) {
            case 'hour':
                timeFilter = "datetime('now', '-1 hour')";
                break;
            case 'day':
                timeFilter = "datetime('now', '-1 day')";
                break;
            case 'week':
                timeFilter = "datetime('now', '-7 days')";
                break;
            case 'month':
                timeFilter = "datetime('now', '-30 days')";
                break;
            default:
                timeFilter = "datetime('now', '-1 day')";
        }
        
        return db.prepare(`
            SELECT 
                COALESCE(SUM(total_tokens), 0) as total_tokens,
                COALESCE(SUM(prompt_tokens), 0) as prompt_tokens,
                COALESCE(SUM(completion_tokens), 0) as completion_tokens,
                COALESCE(SUM(cost), 0) as total_cost,
                COUNT(*) as request_count,
                AVG(response_time_ms) as avg_response_time,
                AVG(confidence) as avg_confidence
            FROM ai_sessions 
            WHERE created_at >= ${timeFilter}
        `).get();
    }

    static getModelStats() {
        const db = getDatabase();
        return db.prepare(`
            SELECT 
                model_used,
                COUNT(*) as request_count,
                SUM(total_tokens) as total_tokens,
                AVG(response_time_ms) as avg_response_time,
                AVG(confidence) as avg_confidence,
                SUM(cost) as total_cost,
                SUM(CASE WHEN error IS NOT NULL THEN 1 ELSE 0 END) as error_count
            FROM ai_sessions 
            GROUP BY model_used
            ORDER BY request_count DESC
        `).all();
    }

    static getDailyUsage(days = 7) {
        const db = getDatabase();
        return db.prepare(`
            SELECT 
                DATE(created_at) as date,
                COUNT(*) as request_count,
                SUM(total_tokens) as total_tokens,
                SUM(cost) as total_cost,
                AVG(response_time_ms) as avg_response_time
            FROM ai_sessions 
            WHERE created_at >= datetime('now', '-' || ? || ' days')
            GROUP BY DATE(created_at)
            ORDER BY date DESC
        `).all(days);
    }

    toJSON() {
        return {
            id: this.id,
            sessionType: this.sessionType,
            modelUsed: this.modelUsed,
            provider: this.provider,
            promptTokens: this.promptTokens,
            completionTokens: this.completionTokens,
            totalTokens: this.totalTokens,
            responseTimeMs: this.responseTimeMs,
            confidence: this.confidence,
            temperature: this.temperature,
            maxTokens: this.maxTokens,
            memoryUsed: this.memoryUsed,
            context: this.context,
            response: this.response,
            error: this.error,
            cost: this.cost,
            createdAt: this.createdAt
        };
    }
}

module.exports = { AISession };