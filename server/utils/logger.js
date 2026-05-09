const winston = require('winston');
const path = require('path');
const fs = require('fs');
const chalk = require('chalk');

// Ensure log directory exists
const logDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

// Custom format for console output
const consoleFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    winston.format.colorize(),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
        const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
        return `${chalk.gray(timestamp)} ${level}: ${message}${chalk.dim(metaStr)}`;
    })
);

// File format (JSON)
const fileFormat = winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
);

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    levels: {
        error: 0,
        warn: 1,
        info: 2,
        http: 3,
        verbose: 4,
        debug: 5,
        silly: 6
    },
    transports: [
        // Console transport
        new winston.transports.Console({
            format: consoleFormat,
            handleExceptions: true,
            handleRejections: true
        }),
        
        // File transport for all logs
        new winston.transports.File({
            filename: path.join(logDir, 'spikey.log'),
            format: fileFormat,
            maxsize: 10485760, // 10MB
            maxFiles: 5,
            tailable: true
        }),
        
        // File transport for errors only
        new winston.transports.File({
            filename: path.join(logDir, 'error.log'),
            level: 'error',
            format: fileFormat,
            maxsize: 5242880, // 5MB
            maxFiles: 3
        }),
        
        // File transport for HTTP logs
        new winston.transports.File({
            filename: path.join(logDir, 'http.log'),
            level: 'http',
            format: fileFormat,
            maxsize: 5242880, // 5MB
            maxFiles: 3
        })
    ],
    exitOnError: false
});

// Add performance logging
logger.perf = function(label, fn) {
    const start = Date.now();
    const result = fn();
    const duration = Date.now() - start;
    logger.debug(`Performance: ${label} took ${duration}ms`);
    return result;
};

// Add AI specific logging
logger.ai = function(data) {
    logger.info('AI Operation', {
        type: data.type,
        model: data.model,
        tokens: data.tokens,
        confidence: data.confidence,
        duration: data.duration
    });
};

// Add reward specific logging
logger.reward = function(data) {
    logger.info('Reward Operation', {
        accountId: data.accountId,
        rewardId: data.rewardId,
        action: data.action,
        status: data.status,
        amount: data.amount
    });
};

// Stream for Morgan HTTP logging
logger.stream = {
    write: (message) => {
        logger.http(message.trim());
    }
};

module.exports = logger;