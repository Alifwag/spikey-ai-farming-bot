const { getDatabase } = require('../database/connection');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

class MemorySystem {
    constructor() {
        this.memoryCache = new Map();
        this.memoryFile = path.join(__dirname, '../brain/aiMemory.json');
        this.loadMemoryFromFile();
    }
    
    async findSolution(challenge) {
        // Check cache first
        const cacheKey = this.generateCacheKey(challenge);
        if (this.memoryCache.has(cacheKey)) {
            const cached = this.memoryCache.get(cacheKey);
            if (cached.confidence > 0.8) {
                return cached;
            }
        }
        
        // Check database
        const db = getDatabase();
        const result = db.prepare(`
            SELECT * FROM ai_memory 
            WHERE memory_type = ? AND key = ?
            ORDER BY confidence DESC, usage_count DESC
            LIMIT 1
        `).get('challenge_solution', cacheKey);
        
        if (result) {
            const solution = JSON.parse(result.value);
            
            // Update usage count
            db.prepare(`
                UPDATE ai_memory 
                SET usage_count = usage_count + 1, last_used = CURRENT_TIMESTAMP 
                WHERE id = ?
            `).run(result.id);
            
            // Cache it
            this.memoryCache.set(cacheKey, solution);
            
            return solution;
        }
        
        return null;
    }
    
    async saveSolution(challenge, solution) {
        if (!solution.success || solution.confidence < 0.5) return;
        
        const cacheKey = this.generateCacheKey(challenge);
        
        // Save to cache
        this.memoryCache.set(cacheKey, {
            answer: solution.answer,
            confidence: solution.confidence,
            timestamp: new Date()
        });
        
        // Save to database
        const db = getDatabase();
        db.prepare(`
            INSERT OR REPLACE INTO ai_memory (memory_type, key, value, confidence, usage_count, last_used)
            VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
        `).run(
            'challenge_solution',
            cacheKey,
            JSON.stringify({
                answer: solution.answer,
                confidence: solution.confidence,
                challenge_type: challenge.type
            }),
            solution.confidence
        );
        
        // Save to file
        this.saveMemoryToFile();
        
        // Clean old cache entries
        if (this.memoryCache.size > 1000) {
            this.cleanCache();
        }
    }
    
    generateCacheKey(challenge) {
        // Create a hash from challenge data
        const data = JSON.stringify({
            type: challenge.type,
            text: challenge.data?.text?.substring(0, 100) || '',
        });
        
        return Buffer.from(data).toString('base64').substring(0, 50);
    }
    
    loadMemoryFromFile() {
        try {
            if (fs.existsSync(this.memoryFile)) {
                const data = JSON.parse(fs.readFileSync(this.memoryFile, 'utf8'));
                
                if (data.solutions) {
                    Object.entries(data.solutions).forEach(([key, value]) => {
                        this.memoryCache.set(key, value);
                    });
                }
                
                logger.info(`Loaded ${this.memoryCache.size} memory entries from file`);
            }
        } catch (error) {
            logger.error('Error loading memory from file:', error);
        }
    }
    
    saveMemoryToFile() {
        try {
            const dir = path.dirname(this.memoryFile);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            
            const data = {
                lastUpdated: new Date(),
                solutions: Object.fromEntries(this.memoryCache)
            };
            
            fs.writeFileSync(this.memoryFile, JSON.stringify(data, null, 2));
        } catch (error) {
            logger.error('Error saving memory to file:', error);
        }
    }
    
    cleanCache() {
        // Remove oldest entries
        const entries = Array.from(this.memoryCache.entries());
        entries.sort((a, b) => (b[1].timestamp || 0) - (a[1].timestamp || 0));
        
        this.memoryCache.clear();
        entries.slice(0, 500).forEach(([key, value]) => {
            this.memoryCache.set(key, value);
        });
    }
    
    getSize() {
        return this.memoryCache.size;
    }
    
    // Pattern memory for website structures
    async rememberPattern(patternType, data) {
        const db = getDatabase();
        db.prepare(`
            INSERT OR REPLACE INTO ai_memory (memory_type, key, value, confidence, last_used)
            VALUES (?, ?, ?, 1.0, CURRENT_TIMESTAMP)
        `).run('pattern', patternType, JSON.stringify(data));
    }
    
    // Selector memory
    async rememberSelector(websiteUrl, selectorType, selectorValue) {
        const db = getDatabase();
        db.prepare(`
            INSERT OR REPLACE INTO selector_memory 
            (website_url, selector_type, selector_value, confidence)
            VALUES (?, ?, ?, 1.0)
        `).run(websiteUrl, selectorType, selectorValue);
    }
    
    async getSelector(websiteUrl, selectorType) {
        const db = getDatabase();
        return db.prepare(`
            SELECT * FROM selector_memory 
            WHERE website_url = ? AND selector_type = ?
        `).get(websiteUrl, selectorType);
    }
}

module.exports = { MemorySystem };