const logger = require('../utils/logger');
const { EmailNotifier } = require('../notifications/emailNotifier');

class AlertSystem {
    constructor() {
        this.alerts = [];
        this.alertRules = new Map();
        this.maxAlerts = 1000;
        this.emailNotifier = new EmailNotifier();
        this.throttleMap = new Map();
        this.throttleInterval = 300000; // 5 minutes
        
        this.registerDefaultRules();
    }

    registerDefaultRules() {
        this.addRule('high_error_rate', (data) => {
            return data.errorRate > 10; // More than 10 errors per minute
        });

        this.addRule('low_success_rate', (data) => {
            return data.successRate < 50; // Less than 50% success rate
        });

        this.addRule('high_memory_usage', (data) => {
            return data.memoryUsagePercent > 85; // More than 85% memory usage
        });

        this.addRule('browser_crash', (data) => {
            return data.browserCrashes > 3; // More than 3 browser crashes
        });

        this.addRule('session_expired', (data) => {
            return data.expiredSessions > 0;
        });

        this.addRule('token_limit_approaching', (data) => {
            return data.tokenUsagePercent > 80;
        });
    }

    addRule(name, condition) {
        this.alertRules.set(name, condition);
    }

    async checkCondition(name, data) {
        const rule = this.alertRules.get(name);
        
        if (!rule) return;
        
        try {
            if (rule(data)) {
                await this.triggerAlert(name, data);
            }
        } catch (error) {
            logger.error(`Error checking alert rule ${name}:`, error);
        }
    }

    async triggerAlert(name, data) {
        // Check throttling
        const throttleKey = `${name}_${JSON.stringify(data)}`;
        const lastTrigger = this.throttleMap.get(throttleKey);
        
        if (lastTrigger && Date.now() - lastTrigger < this.throttleInterval) {
            return; // Skip duplicate alert within throttle interval
        }
        
        this.throttleMap.set(throttleKey, Date.now());
        
        const alert = {
            id: Date.now().toString(36),
            name,
            data,
            timestamp: new Date().toISOString(),
            acknowledged: false
        };
        
        this.alerts.unshift(alert);
        
        // Keep only last maxAlerts
        if (this.alerts.length > this.maxAlerts) {
            this.alerts = this.alerts.slice(0, this.maxAlerts);
        }
        
        logger.warn(`ALERT: ${name}`, data);
        
        // Send email notification for critical alerts
        if (this.isCriticalAlert(name)) {
            await this.emailNotifier.sendAlert({
                alertName: name,
                data,
                timestamp: alert.timestamp
            });
        }
        
        // Log alert to database
        this.logAlert(alert);
    }

    isCriticalAlert(name) {
        const criticalAlerts = [
            'high_error_rate',
            'browser_crash',
            'token_limit_approaching'
        ];
        
        return criticalAlerts.includes(name);
    }

    logAlert(alert) {
        try {
            const { getDatabase } = require('../database/connection');
            const db = getDatabase();
            
            db.prepare(`
                INSERT INTO logs (level, message, category, metadata, created_at)
                VALUES (?, ?, ?, ?, ?)
            `).run(
                'warn',
                `Alert: ${alert.name}`,
                'alert_system',
                JSON.stringify(alert),
                alert.timestamp
            );
        } catch (error) {
            logger.error('Error logging alert:', error);
        }
    }

    getAlerts(limit = 50, acknowledged = null) {
        let alerts = this.alerts;
        
        if (acknowledged !== null) {
            alerts = alerts.filter(a => a.acknowledged === acknowledged);
        }
        
        return alerts.slice(0, limit);
    }

    acknowledgeAlert(alertId) {
        const alert = this.alerts.find(a => a.id === alertId);
        
        if (alert) {
            alert.acknowledged = true;
            return true;
        }
        
        return false;
    }

    clearAlerts() {
        this.alerts = [];
        logger.info('All alerts cleared');
    }

    getAlertStats() {
        const stats = {
            total: this.alerts.length,
            unacknowledged: this.alerts.filter(a => !a.acknowledged).length,
            byType: {}
        };
        
        this.alerts.forEach(alert => {
            stats.byType[alert.name] = (stats.byType[alert.name] || 0) + 1;
        });
        
        return stats;
    }
}

module.exports = { AlertSystem };