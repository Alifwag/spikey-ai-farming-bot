const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const migrationName = '001_initial';
const description = 'Initial database schema setup for Spikey AI Farming Bot';

async function up(db) {
    console.log(`Running migration: ${migrationName} - ${description}`);
    
    // Enable WAL mode for better concurrent access
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    
    // Create core tables
    db.exec(`
        -- Accounts table
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE,
            username TEXT,
            password TEXT,
            cookies TEXT,
            session_data TEXT,
            status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'banned', 'error')),
            priority INTEGER DEFAULT 1,
            max_sessions INTEGER DEFAULT 1,
            proxy_config TEXT,
            user_agent TEXT,
            timezone TEXT DEFAULT 'UTC',
            metadata TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        -- Rewards table
        CREATE TABLE IF NOT EXISTS rewards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            reward_type TEXT NOT NULL,
            reward_name TEXT,
            reward_url TEXT NOT NULL,
            confirm_url TEXT,
            amount REAL DEFAULT 0,
            currency TEXT DEFAULT 'USD',
            cooldown_seconds INTEGER DEFAULT 0,
            next_claim_time DATETIME,
            last_claim_time DATETIME,
            status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'claiming', 'claimed', 'failed', 'cooldown', 'expired')),
            priority INTEGER DEFAULT 1,
            selector_data TEXT,
            challenge_type TEXT,
            max_retries INTEGER DEFAULT 3,
            retry_count INTEGER DEFAULT 0,
            metadata TEXT,
            error_message TEXT,
            claimed_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );
        
        -- Challenges table
        CREATE TABLE IF NOT EXISTS challenges (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reward_id INTEGER,
            account_id INTEGER,
            challenge_type TEXT NOT NULL CHECK(challenge_type IN ('captcha', 'visual', 'text', 'math', 'select', 'quiz', 'survey', 'watch_ad', 'spin_wheel', 'social_share', 'unknown')),
            challenge_data TEXT,
            solution TEXT,
            ai_model TEXT,
            confidence REAL DEFAULT 0,
            tokens_used INTEGER DEFAULT 0,
            time_taken_ms INTEGER DEFAULT 0,
            screenshot_path TEXT,
            status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'solving', 'solved', 'failed', 'skipped')),
            retry_count INTEGER DEFAULT 0,
            error_message TEXT,
            metadata TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            solved_at DATETIME,
            FOREIGN KEY (reward_id) REFERENCES rewards(id) ON DELETE CASCADE,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );
        
        -- AI Sessions table
        CREATE TABLE IF NOT EXISTS ai_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_type TEXT NOT NULL,
            model_used TEXT,
            provider TEXT CHECK(provider IN ('deepseek', 'openai', 'ollama', 'llama_cpp', 'local', 'fallback')),
            prompt_tokens INTEGER DEFAULT 0,
            completion_tokens INTEGER DEFAULT 0,
            total_tokens INTEGER DEFAULT 0,
            response_time_ms INTEGER,
            confidence REAL DEFAULT 0,
            temperature REAL DEFAULT 0.7,
            max_tokens INTEGER DEFAULT 2000,
            memory_used TEXT,
            context TEXT,
            response TEXT,
            error TEXT,
            cost REAL DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        -- Analytics table
        CREATE TABLE IF NOT EXISTS analytics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER,
            metric_type TEXT NOT NULL,
            metric_name TEXT,
            metric_value REAL,
            metadata TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );
        
        -- Logs table
        CREATE TABLE IF NOT EXISTS logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            level TEXT NOT NULL CHECK(level IN ('error', 'warn', 'info', 'debug', 'verbose')),
            message TEXT NOT NULL,
            category TEXT,
            account_id INTEGER,
            stack_trace TEXT,
            metadata TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL
        );
        
        -- AI Memory table
        CREATE TABLE IF NOT EXISTS ai_memory (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            memory_type TEXT NOT NULL CHECK(memory_type IN ('challenge_solution', 'reward_pattern', 'selector', 'website_pattern', 'error_pattern', 'success_pattern', 'user_behavior')),
            key TEXT NOT NULL,
            value TEXT,
            confidence REAL DEFAULT 1.0,
            usage_count INTEGER DEFAULT 0,
            success_count INTEGER DEFAULT 0,
            fail_count INTEGER DEFAULT 0,
            last_used DATETIME,
            expires_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(memory_type, key)
        );
        
        -- Selector Memory table
        CREATE TABLE IF NOT EXISTS selector_memory (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            website_url TEXT NOT NULL,
            domain TEXT GENERATED ALWAYS AS (
                CASE 
                    WHEN website_url LIKE '%://%' THEN 
                        SUBSTR(website_url, INSTR(website_url, '://') + 3, 
                            CASE 
                                WHEN INSTR(SUBSTR(website_url, INSTR(website_url, '://') + 3), '/') > 0 
                                THEN INSTR(SUBSTR(website_url, INSTR(website_url, '://') + 3), '/') - 1 
                                ELSE LENGTH(website_url) 
                            END
                        )
                    ELSE website_url
                END
            ) STORED,
            selector_type TEXT NOT NULL CHECK(selector_type IN ('reward_button', 'claim_button', 'confirm_button', 'countdown', 'challenge_input', 'submit_button', 'amount_display', 'status_indicator', 'error_message', 'captcha', 'custom')),
            selector_value TEXT NOT NULL,
            alternative_selectors TEXT,
            confidence REAL DEFAULT 1.0,
            success_count INTEGER DEFAULT 0,
            fail_count INTEGER DEFAULT 0,
            last_tested DATETIME,
            last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(website_url, selector_type)
        );
        
        -- Config table
        CREATE TABLE IF NOT EXISTS config (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL DEFAULT 'general',
            key TEXT UNIQUE NOT NULL,
            value TEXT NOT NULL,
            description TEXT,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        -- Plugin Config table
        CREATE TABLE IF NOT EXISTS plugin_config (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            plugin_name TEXT NOT NULL UNIQUE,
            enabled INTEGER DEFAULT 1,
            config TEXT,
            version TEXT,
            last_active DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        -- Reward History table
        CREATE TABLE IF NOT EXISTS reward_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reward_id INTEGER,
            account_id INTEGER,
            action TEXT NOT NULL CHECK(action IN ('claim', 'fail', 'skip', 'cooldown_start', 'cooldown_end', 'detect', 'error')),
            amount REAL,
            cooldown_duration INTEGER,
            challenge_encountered INTEGER DEFAULT 0,
            challenge_solved INTEGER DEFAULT 0,
            ai_used INTEGER DEFAULT 0,
            tokens_used INTEGER DEFAULT 0,
            time_taken_ms INTEGER,
            status TEXT,
            metadata TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (reward_id) REFERENCES rewards(id) ON DELETE CASCADE,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );
        
        -- Browser Sessions table
        CREATE TABLE IF NOT EXISTS browser_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            session_id TEXT UNIQUE NOT NULL,
            is_active INTEGER DEFAULT 1,
            user_agent TEXT,
            proxy_used TEXT,
            cookies TEXT,
            local_storage TEXT,
            session_storage TEXT,
            current_url TEXT,
            status TEXT DEFAULT 'active' CHECK(status IN ('active', 'idle', 'closed', 'crashed')),
            started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
            closed_at DATETIME,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );
    `);
    
    // Create indexes for performance
    db.exec(`
        CREATE INDEX IF NOT EXISTS idx_accounts_status ON accounts(status);
        CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts(email);
        CREATE INDEX IF NOT EXISTS idx_rewards_account_status ON rewards(account_id, status);
        CREATE INDEX IF NOT EXISTS idx_rewards_next_claim ON rewards(next_claim_time);
        CREATE INDEX IF NOT EXISTS idx_rewards_type ON rewards(reward_type);
        CREATE INDEX IF NOT EXISTS idx_challenges_reward ON challenges(reward_id);
        CREATE INDEX IF NOT EXISTS idx_challenges_account ON challenges(account_id);
        CREATE INDEX IF NOT EXISTS idx_challenges_status ON challenges(status);
        CREATE INDEX IF NOT EXISTS idx_ai_sessions_model ON ai_sessions(model_used);
        CREATE INDEX IF NOT EXISTS idx_ai_sessions_created ON ai_sessions(created_at);
        CREATE INDEX IF NOT EXISTS idx_analytics_account ON analytics(account_id);
        CREATE INDEX IF NOT EXISTS idx_analytics_timestamp ON analytics(timestamp);
        CREATE INDEX IF NOT EXISTS idx_analytics_type ON analytics(metric_type);
        CREATE INDEX IF NOT EXISTS idx_logs_level ON logs(level);
        CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at);
        CREATE INDEX IF NOT EXISTS idx_logs_category ON logs(category);
        CREATE INDEX IF NOT EXISTS idx_ai_memory_type_key ON ai_memory(memory_type, key);
        CREATE INDEX IF NOT EXISTS idx_selector_memory_domain ON selector_memory(domain);
        CREATE INDEX IF NOT EXISTS idx_selector_memory_type ON selector_memory(selector_type);
        CREATE INDEX IF NOT EXISTS idx_reward_history_reward ON reward_history(reward_id);
        CREATE INDEX IF NOT EXISTS idx_reward_history_account ON reward_history(account_id);
        CREATE INDEX IF NOT EXISTS idx_reward_history_action ON reward_history(action);
        CREATE INDEX IF NOT EXISTS idx_browser_sessions_account ON browser_sessions(account_id);
        CREATE INDEX IF NOT EXISTS idx_browser_sessions_status ON browser_sessions(status);
        CREATE INDEX IF NOT EXISTS idx_config_category ON config(category);
    `);
    
    // Insert default configuration
    db.exec(`
        INSERT OR IGNORE INTO config (category, key, value, description) VALUES
        ('general', 'app_name', 'Spikey AI Farming Bot', 'Application name'),
        ('general', 'app_version', '1.0.0', 'Application version'),
        ('browser', 'headless', 'false', 'Run browser in headless mode'),
        ('browser', 'max_concurrent_sessions', '5', 'Maximum concurrent browser sessions'),
        ('browser', 'default_timeout', '30000', 'Default timeout in milliseconds'),
        ('browser', 'stealth_mode', 'true', 'Enable stealth mode for anti-detection'),
        ('ai', 'primary_model', 'deepseek-v3', 'Primary AI model to use'),
        ('ai', 'temperature', '0.7', 'AI temperature setting'),
        ('ai', 'max_tokens', '2000', 'Maximum tokens per request'),
        ('ai', 'fallback_model', 'ollama/mistral', 'Fallback AI model'),
        ('rewards', 'check_interval', '5000', 'Reward check interval in milliseconds'),
        ('rewards', 'max_retries', '3', 'Maximum retry attempts'),
        ('rewards', 'auto_claim', 'true', 'Automatically claim rewards'),
        ('notifications', 'email_enabled', 'true', 'Enable email notifications'),
        ('notifications', 'voice_enabled', 'false', 'Enable voice notifications'),
        ('security', 'encrypt_data', 'true', 'Encrypt sensitive data'),
        ('analytics', 'collect_metrics', 'true', 'Collect analytics metrics'),
        ('analytics', 'metrics_retention_days', '30', 'Days to retain metrics');
    `);
    
    console.log(`Migration ${migrationName} completed successfully`);
}

async function down(db) {
    console.log(`Rolling back migration: ${migrationName}`);
    
    // Drop tables in reverse dependency order
    db.exec(`
        DROP TABLE IF EXISTS reward_history;
        DROP TABLE IF EXISTS browser_sessions;
        DROP TABLE IF EXISTS plugin_config;
        DROP TABLE IF EXISTS selector_memory;
        DROP TABLE IF EXISTS ai_memory;
        DROP TABLE IF EXISTS logs;
        DROP TABLE IF EXISTS analytics;
        DROP TABLE IF EXISTS ai_sessions;
        DROP TABLE IF EXISTS challenges;
        DROP TABLE IF EXISTS rewards;
        DROP TABLE IF EXISTS config;
        DROP TABLE IF EXISTS accounts;
    `);
    
    console.log(`Rollback of migration ${migrationName} completed`);
}

module.exports = { up, down, migrationName, description };