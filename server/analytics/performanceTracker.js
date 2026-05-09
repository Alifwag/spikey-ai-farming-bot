const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');
const os = require('os');

class PerformanceTracker {
    constructor() {
        this.metrics = new Map();
        this.startTime = Date.now();
        this.intervalId = null;
        this.trackingInterval = 5000; // 5 seconds
    }

    start() {
        if (this.intervalId) return;
        
        this.intervalId = setInterval(() => {
            this.collectMetrics();
        }, this.trackingInterval);
        
        logger.info('Performance tracker started');
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        
        logger.info('Performance tracker stopped');
    }

    async collectMetrics() {
        const metrics = {
            timestamp: new Date().toISOString(),
            system: this.getSystemMetrics(),
            process: this.getProcessMetrics(),
            browser: await this.getBrowserMetrics(),
            database: await this.getDatabaseMetrics(),
            network: await this.getNetworkMetrics()
        };
        
        await this.saveMetrics(metrics);
        this.metrics.set(Date.now(), metrics);
        
        // Keep only last 1000 entries
        if (this.metrics.size > 1000) {
            const keys = Array.from(this.metrics.keys()).sort();
            for (let i = 0; i < keys.length - 1000; i++) {
                this.metrics.delete(keys[i]);
            }
        }
    }

    getSystemMetrics() {
        return {
            cpuUsage: os.loadavg(),
            totalMemory: os.totalmem(),
            freeMemory: os.freemem(),
            usedMemory: os.totalmem() - os.freemem(),
            memoryUsagePercent: ((os.totalmem() - os.freemem()) / os.totalmem()) * 100,
            uptime: os.uptime(),
            platform: os.platform(),
            cpus: os.cpus().length
        };
    }

    getProcessMetrics() {
        const usage = process.memoryUsage();
        
        return {
            pid: process.pid,
            uptime: process.uptime(),
            memory: {
                rss: usage.rss,
                heapTotal: usage.heapTotal,
                heapUsed: usage.heapUsed,
                external: usage.external,
                arrayBuffers: usage.arrayBuffers
            },
            cpuUsage: process.cpuUsage()
        };
    }

    async getBrowserMetrics() {
        try {
            const { multiBrowserManager } = require('../core/browserEngine');
            
            if (multiBrowserManager) {
                const stats = multiBrowserManager.getStats();
                
                return {
                    activeBrowsers: stats.totalBrowsers,
                    maxConcurrent: stats.maxConcurrent,
                    accounts: stats.activeAccounts
                };
            }
        } catch (error) {
            logger.debug('Error getting browser metrics:', error);
        }
        
        return {
            activeBrowsers: 0,
            maxConcurrent: 0,
            accounts: []
        };
    }

    async getDatabaseMetrics() {
        try {
            const db = getDatabase();
            
            const stats = {
                totalRewards: db.prepare('SELECT COUNT(*) as count FROM rewards').get().count,
                pendingRewards: db.prepare("SELECT COUNT(*) as count FROM rewards WHERE status = 'pending'").get().count,
                activeCooldowns: db.prepare("SELECT COUNT(*) as count FROM rewards WHERE status = 'cooldown'").get().count,
                todayChallenges: db.prepare("SELECT COUNT(*) as count FROM challenges WHERE DATE(created_at) = DATE('now')").get().count,
                aiMemoryEntries: db.prepare('SELECT COUNT(*) as count FROM ai_memory').get().count
            };
            
            return stats;
        } catch (error) {
            return {};
        }
    }

    async getNetworkMetrics() {
        // Placeholder for network metrics
        return {
            requestsPerMinute: 0,
            averageResponseTime: 0,
            errorsPerMinute: 0
        };
    }

    async saveMetrics(metrics) {
        try {
            const db = getDatabase();
            
            db.prepare(`
                INSERT INTO analytics (metric_type, metric_name, metric_value, metadata, timestamp)
                VALUES (?, ?, ?, ?, ?)
            `).run(
                'performance',
                'system_metrics',
                metrics.system.memoryUsagePercent,
                JSON.stringify(metrics),
                metrics.timestamp
            );
        } catch (error) {
            logger.error('Error saving performance metrics:', error);
        }
    }

    trackOperation(name, fn) {
        const start = Date.now();
        
        try {
            const result = fn();
            const duration = Date.now() - start;
            
            this.recordOperation(name, duration, true);
            
            return result;
        } catch (error) {
            const duration = Date.now() - start;
            this.recordOperation(name, duration, false, error.message);
            throw error;
        }
    }

    async trackAsyncOperation(name, fn) {
        const start = Date.now();
        
        try {
            const result = await fn();
            const duration = Date.now() - start;
            
            this.recordOperation(name, duration, true);
            
            return result;
        } catch (error) {
            const duration = Date.now() - start;
            this.recordOperation(name, duration, false, error.message);
            throw error;
        }
    }

    recordOperation(name, duration, success, error = null) {
        const db = getDatabase();
        
        db.prepare(`
            INSERT INTO analytics (metric_type, metric_name, metric_value, metadata, timestamp)
            VALUES (?, ?, ?, ?, ?)
        `).run(
            'operation',
            name,
            duration,
            JSON.stringify({ success, error }),
            new Date().toISOString()
        );
    }

    getAverageOperationTime(operationName, timeframe = '1 hour') {
        const db = getDatabase();
        
        return db.prepare(`
            SELECT AVG(metric_value) as avg_time
            FROM analytics
            WHERE metric_type = 'operation'
            AND metric_name = ?
            AND timestamp >= datetime('now', '-' || ?)
        `).get(operationName, timeframe)?.avg_time || 0;
    }

    getCurrentMetrics() {
        return {
            uptime: Date.now() - this.startTime,
            system: this.getSystemMetrics(),
            process: this.getProcessMetrics(),
            lastUpdate: new Date().toISOString()
        };
    }

    generatePerformanceReport() {
        return {
            generatedAt: new Date().toISOString(),
            uptime: Date.now() - this.startTime,
            metrics: this.getCurrentMetrics(),
            averages: {
                rewardClaimTime: this.getAverageOperationTime('claim_reward'),
                challengeSolveTime: this.getAverageOperationTime('solve_challenge'),
                navigationTime: this.getAverageOperationTime('navigate')
            }
        };
    }
}

module.exports = { PerformanceTracker };