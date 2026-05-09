module.exports = {
    // Bot states
    BOT_STATES: {
        IDLE: 'idle',
        RUNNING: 'running',
        PAUSED: 'paused',
        STOPPED: 'stopped',
        ERROR: 'error',
        RECOVERING: 'recovering'
    },

    // Reward statuses
    REWARD_STATUSES: {
        PENDING: 'pending',
        CLAIMING: 'claiming',
        CLAIMED: 'claimed',
        FAILED: 'failed',
        COOLDOWN: 'cooldown',
        EXPIRED: 'expired'
    },

    // Challenge types
    CHALLENGE_TYPES: {
        CAPTCHA: 'captcha',
        VISUAL: 'visual',
        TEXT: 'text',
        MATH: 'math',
        SELECT: 'select',
        QUIZ: 'quiz',
        SURVEY: 'survey',
        WATCH_AD: 'watch_ad',
        SPIN_WHEEL: 'spin_wheel',
        SOCIAL_SHARE: 'social_share'
    },

    // Challenge statuses
    CHALLENGE_STATUSES: {
        PENDING: 'pending',
        SOLVING: 'solving',
        SOLVED: 'solved',
        FAILED: 'failed',
        SKIPPED: 'skipped'
    },

    // AI Models
    AI_MODELS: {
        DEEPSEEK_V3: 'deepseek-v3',
        DEEPSEEK_VISION: 'deepseek-vision',
        OLLAMA_MISTRAL: 'ollama/mistral',
        OLLAMA_LLAMA2: 'ollama/llama2',
        LLAMA_CPP: 'llama.cpp'
    },

    // Log levels
    LOG_LEVELS: {
        ERROR: 'error',
        WARN: 'warn',
        INFO: 'info',
        HTTP: 'http',
        VERBOSE: 'verbose',
        DEBUG: 'debug',
        SILLY: 'silly'
    },

    // Notification types
    NOTIFICATION_TYPES: {
        REWARD_SUCCESS: 'reward_success',
        REWARD_FAILED: 'reward_failed',
        CHALLENGE_SUCCESS: 'challenge_success',
        CHALLENGE_FAILED: 'challenge_failed',
        BOT_ERROR: 'bot_error',
        BOT_STOPPED: 'bot_stopped',
        BOT_STARTED: 'bot_started',
        LOW_TOKENS: 'low_tokens',
        SESSION_EXPIRED: 'session_expired',
        BROWSER_CRASH: 'browser_crash'
    },

    // Error types
    ERROR_TYPES: {
        NAVIGATION: 'navigation_error',
        ELEMENT: 'element_not_found',
        TIMEOUT: 'timeout',
        SESSION: 'session_expired',
        BROWSER: 'browser_crash',
        NETWORK: 'network_error',
        AI_FAILURE: 'ai_failure',
        PLUGIN_FAILURE: 'plugin_failure'
    },

    // Default timeouts (milliseconds)
    DEFAULT_TIMEOUTS: {
        NAVIGATION: 30000,
        ELEMENT: 10000,
        REWARD_CHECK: 5000,
        CHALLENGE_SOLVE: 60000,
        COOLDOWN_CHECK: 3000,
        SESSION_RESTORE: 15000
    },

    // Browser defaults
    BROWSER_DEFAULTS: {
        VIEWPORT_WIDTH: 1920,
        VIEWPORT_HEIGHT: 1080,
        USER_AGENT: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        LOCALE: 'en-US',
        TIMEZONE: 'America/New_York',
        COLOR_SCHEME: 'dark'
    },

    // Rate limits
    RATE_LIMITS: {
        API_REQUESTS: 100,
        API_WINDOW_MS: 60000,
        MAX_RETRIES: 3,
        RETRY_DELAY_MS: 1000
    },

    // File paths
    PATHS: {
        DATA: './data',
        LOGS: './logs',
        SCREENSHOTS: './screenshots',
        BROWSER_DATA: './browser-data',
        BRAIN: './brain',
        REWARDS: './rewards',
        CONFIG: './config',
        PLUGINS: './plugins'
    },

    // Socket events
    SOCKET_EVENTS: {
        CONNECTION: 'connection',
        DISCONNECT: 'disconnect',
        BOT_STATUS: 'bot:status',
        REWARD_UPDATE: 'reward:update',
        CHALLENGE_UPDATE: 'challenge:update',
        COOLDOWN_UPDATE: 'cooldown:update',
        AI_UPDATE: 'ai:update',
        LOG_UPDATE: 'log:update',
        ERROR_UPDATE: 'error:update',
        BOT_CONTROL: 'bot:control',
        FORCE_CLAIM: 'reward:forceClaim',
        CONFIG_UPDATE: 'config:update'
    }
};