const { getDatabase } = require('../database/connection');
const logger = require('../utils/logger');
const os = require('os');

class HealthChecker {
    constructor() {
        this.checks = new Map();
        this.checkInterval = null;
        this.healthStatus = {
            status: 'healthy',
            lastCheck: null,
            checks: {},
            uptime: 0
        };
        
        this.registerDefaultChecks();
    }

    registerDefaultChecks() {
        this.registerCheck('database', async () => {
            try {
                const db = getDatabase();
                db.prepare('SELECT 1').get();
                return { status: 'healthy', message: 'Database connection OK' };
            } catch (error) {
                return { status: 'unhealthy', message: error.message };
            }
        });

        this.registerCheck('memory', async () => {
            const used = process.memoryUsage();
            const maxHeap = 2048 * 1024 * 1024; // 2GB
            
            if (used.heapUsed > maxHeap * 0.9) {
                return { status: 'critical', message: 'Memory usage critical', usage: used };
            } else if (used.heapUsed > maxHeap * 0.7) {
                return { status: 'warning', message: 'Memory usage high', usage: used };
            }
            
            return { status: 'healthy', message: 'Memory usage OK', usage: used };
        });

        this.registerCheck('disk', async () => {
            try {
                const { exec } = require('child_process');
                const { promisify } = require('util');
                const execAsync = promisify(exec);
                
                const { stdout } = await execAsync('df -h /');
                const lines = stdout.trim().split('\n');
                const [, stats] = lines[lines.length - 1].split(/\s+/);
                
                return { status: 'healthy', message: `Disk usage: ${stats}` };
            } catch (error) {
                return { status: 'unknown', message: 'Could not check disk' };
            }
        });

        this.registerCheck('network', async () => {
            try {
                const { exec } = require('child_process');
                const { promisify } = require('util');
                const execAsync = promisify(exec);
                
                await execAsync('ping -c 1 -W 2 8.8.8.8');
                return { status: 'healthy', message: 'Network connectivity OK' };
            } catch (error) {
                return { status: 'unhealthy', message: 'No network connectivity' };
            }
        });
    }

    registerCheck(name, fn) {
        this.checks.set(name, fn);
        logger.info(`Health check registered: ${name}`);
    }

    async runCheck(name) {
        const check = this.checks.get(name);
        
        if (!check) {
            return { status: 'unknown', message: 'Check not found' };
        }
        
        try {
            const result = await check();
            this.healthStatus.checks[name] = result;
            return result;
        } catch (error) {
            const result = { status: 'error', message: error.message };
            this.healthStatus.checks[name] = result;
            return result;
        }
    }

    async runAllChecks() {
        const results = {};
        
        for (const [name] of this.checks) {
            results[name] = await this.runCheck(name);
        }
        
        this.healthStatus.lastCheck = new Date().toISOString();
        this.healthStatus.uptime = process.uptime();
        
        // Determine overall health
        const hasUnhealthy = Object.values(results).some(r => r.status === 'unhealthy');
        const hasCritical = Object.values(results).some(r => r.status === 'critical');
        
        if (hasCritical) {
            this.healthStatus.status = 'critical';
        } else if (hasUnhealthy) {
            this.healthStatus.status = 'unhealthy';
        } else {
            this.healthStatus.status = 'healthy';
        }
        
        return this.healthStatus;
    }

    start(intervalMs = 30000) {
        if (this.checkInterval) return;
        
        // Run immediately
        this.runAllChecks();
        
        this.checkInterval = setInterval(() => {
            this.runAllChecks();
        }, intervalMs);
        
        logger.info(`Health checker started with ${intervalMs}ms interval`);
    }

    stop() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
        
        logger.info('Health checker stopped');
    }

    getStatus() {
        return this.healthStatus;
    }

    isHealthy() {
        return this.healthStatus.status === 'healthy';
    }

    getSystemInfo() {
        return {
            platform: os.platform(),
            arch: os.arch(),
            cpus: os.cpus().length,
            totalMemory: os.totalmem(),
            freeMemory: os.freemem(),
            uptime: os.uptime(),
            nodeVersion: process.version,
            pid: process.pid
        };
    }
}

const healthChecker = new HealthChecker();

function startHealthChecker() {
    healthChecker.start();
}

module.exports = { HealthChecker, healthChecker, startHealthChecker };