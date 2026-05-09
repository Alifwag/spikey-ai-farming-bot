const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const logger = require('../utils/logger');

let db;

function getDatabase() {
    if (!db) {
        const dbPath = process.env.DATABASE_PATH || './data/spikey.db';
        const dbDir = path.dirname(dbPath);
        
        // Ensure directory exists
        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir, { recursive: true });
        }
        
        db = new Database(dbPath, {
            verbose: process.env.NODE_ENV === 'development' ? console.log : null
        });
        
        // Enable WAL mode for better performance
        db.pragma('journal_mode = WAL');
        db.pragma('foreign_keys = ON');
        db.pragma('cache_size = -64000'); // 64MB cache
        db.pragma('temp_store = MEMORY');
        db.pragma('mmap_size = 268435456'); // 256MB memory map
        
        logger.info('Database connection established');
    }
    return db;
}

function initializeDatabase() {
    const db = getDatabase();
    
    // Create tables
    db.exec(`
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT,
            username TEXT,
            password TEXT,
            cookies TEXT,
            session_data TEXT,
            status TEXT DEFAULT 'active',
            priority INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE IF NOT EXISTS rewards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER,
            reward_type TEXT NOT NULL,
            reward_url TEXT NOT NULL,
            confirm_url TEXT,
            amount REAL,
            currency TEXT DEFAULT 'USD',
            status TEXT DEFAULT 'pending',
            cooldown_seconds INTEGER,
            next_claim_time DATETIME,
            selector_data TEXT,
            metadata TEXT,
            claimed_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (account_id) REFERENCES accounts(id)
        );
        
        CREATE TABLE IF NOT EXISTS challenges (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reward_id INTEGER,
            challenge_type TEXT NOT NULL,
            challenge_data TEXT,
            solution TEXT,
            ai_model TEXT,
            confidence REAL,
            time_taken_ms INTEGER,
            tokens_used INTEGER,
            screenshot_path TEXT,
            status TEXT DEFAULT 'pending',
            retry_count INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (reward_id) REFERENCES rewards(id)
        );
        
        CREATE TABLE IF NOT EXISTS ai_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_type TEXT NOT NULL,
            model_used TEXT,
            tokens_in INTEGER DEFAULT 0,
            tokens_out INTEGER DEFAULT 0,
            response_time_ms INTEGER,
            confidence REAL,
            memory_used TEXT,
            context TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE IF NOT EXISTS analytics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER,
            metric_type TEXT NOT NULL,
            metric_value REAL,
            metadata TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (account_id) REFERENCES accounts(id)
        );
        
        CREATE TABLE IF NOT EXISTS logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            level TEXT NOT NULL,
            message TEXT NOT NULL,
            category TEXT,
            account_id INTEGER,
            metadata TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE IF NOT EXISTS ai_memory (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            memory_type TEXT NOT NULL,
            key TEXT NOT NULL,
            value TEXT,
            confidence REAL,
            usage_count INTEGER DEFAULT 0,
            last_used DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(memory_type, key)
        );
        
        CREATE TABLE IF NOT EXISTS selector_memory (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            website_url TEXT NOT NULL,
            selector_type TEXT NOT NULL,
            selector_value TEXT NOT NULL,
            confidence REAL DEFAULT 1.0,
            success_count INTEGER DEFAULT 0,
            fail_count INTEGER DEFAULT 0,
            last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(website_url, selector_type)
        );
        
        CREATE TABLE IF NOT EXISTS config (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            key TEXT UNIQUE NOT NULL,
            value TEXT NOT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE INDEX IF NOT EXISTS idx_rewards_account ON rewards(account_id);
        CREATE INDEX IF NOT EXISTS idx_rewards_status ON rewards(status);
        CREATE INDEX IF NOT EXISTS idx_challenges_reward ON challenges(reward_id);
        CREATE INDEX IF NOT EXISTS idx_analytics_account ON analytics(account_id);
        CREATE INDEX IF NOT EXISTS idx_analytics_timestamp ON analytics(timestamp);
        CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at);
        CREATE INDEX IF NOT EXISTS idx_ai_memory_type ON ai_memory(memory_type);
    `);
    
    logger.info('Database tables created successfully');
    return db;
}

module.exports = { getDatabase, initializeDatabase };