const logger = require('../utils/logger');
const { getDatabase } = require('../database/connection');

class RealtimeRewards {
    constructor() {
        this.watchers = new Map();
        this.updateQueue = [];
        this.isProcessing = false;
        this.processingInterval = null;
        this.io = null;
    }

    setIO(io) {
        this.io = io;
    }

    startProcessing() {
        if (this.processingInterval) return;
        
        this.processingInterval = setInterval(() => {
            this.processQueue();
        }, 100); // Process queue every 100ms
        
        logger.info('Realtime rewards processing started');
    }

    stopProcessing() {
        if (this.processingInterval) {
            clearInterval(this.processingInterval);
            this.processingInterval = null;
        }
        
        logger.info('Realtime rewards processing stopped');
    }

    emitRewardUpdate(accountId, data) {
        this.addToQueue('reward:update', {
            accountId,
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    emitCooldownUpdate(accountId, data) {
        this.addToQueue('cooldown:update', {
            accountId,
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    emitChallengeUpdate(accountId, data) {
        this.addToQueue('challenge:update', {
            accountId,
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    emitAIUpdate(data) {
        this.addToQueue('ai:update', {
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    emitLogUpdate(data) {
        this.addToQueue('log:update', {
            ...data,
            timestamp: new Date().toISOString()
        });
    }

    emitErrorUpdate(error) {
        this.addToQueue('error:update', {
            ...error,
            timestamp: new Date().toISOString()
        });
    }

    addToQueue(event, data) {
        this.updateQueue.push({ event, data });
    }

    async processQueue() {
        if (this.isProcessing || this.updateQueue.length === 0) return;
        
        this.isProcessing = true;
        
        try {
            const updates = [...this.updateQueue];
            this.updateQueue = [];
            
            if (this.io) {
                // Group updates by event type
                const groupedUpdates = new Map();
                
                for (const update of updates) {
                    if (!groupedUpdates.has(update.event)) {
                        groupedUpdates.set(update.event, []);
                    }
                    groupedUpdates.get(update.event).push(update.data);
                }
                
                // Emit grouped updates
                for (const [event, dataArray] of groupedUpdates) {
                    if (dataArray.length === 1) {
                        this.io.emit(event, dataArray[0]);
                    } else {
                        this.io.emit(event, dataArray);
                    }
                }
            }
        } catch (error) {
            logger.error('Error processing update queue:', error);
        } finally {
            this.isProcessing = false;
        }
    }

    startWatching(accountId, rewardId) {
        const watchKey = `${accountId}_${rewardId}`;
        
        if (this.watchers.has(watchKey)) return;
        
        const watcher = {
            accountId,
            rewardId,
            startTime: new Date(),
            lastUpdate: new Date()
        };
        
        this.watchers.set(watchKey, watcher);
        
        // Start monitoring this reward
        this.monitorReward(watcher);
        
        logger.info(`Started watching reward ${rewardId} for account ${accountId}`);
    }

    stopWatching(accountId, rewardId) {
        const watchKey = `${accountId}_${rewardId}`;
        this.watchers.delete(watchKey);
        
        logger.info(`Stopped watching reward ${rewardId} for account ${accountId}`);
    }

    async monitorReward(watcher) {
        const { accountId, rewardId } = watcher;
        
        const checkInterval = setInterval(async () => {
            const watchKey = `${accountId}_${rewardId}`;
            
            if (!this.watchers.has(watchKey)) {
                clearInterval(checkInterval);
                return;
            }
            
            try {
                const db = getDatabase();
                const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(rewardId);
                
                if (reward) {
                    watcher.lastUpdate = new Date();
                    
                    this.emitRewardUpdate(accountId, {
                        rewardId: reward.id,
                        status: reward.status,
                        amount: reward.amount,
                        cooldownSeconds: reward.cooldown_seconds,
                        nextClaimTime: reward.next_claim_time
                    });
                }
            } catch (error) {
                logger.error(`Error monitoring reward ${rewardId}:`, error);
            }
        }, 5000); // Check every 5 seconds
    }

    getWatchers() {
        return Array.from(this.watchers.values()).map(w => ({
            accountId: w.accountId,
            rewardId: w.rewardId,
            startTime: w.startTime,
            lastUpdate: w.lastUpdate
        }));
    }

    getActiveWatchersCount() {
        return this.watchers.size;
    }

    broadcastStatus() {
        if (!this.io) return;
        
        const status = {
            activeWatchers: this.watchers.size,
            queueLength: this.updateQueue.length,
            isProcessing: this.isProcessing,
            timestamp: new Date().toISOString()
        };
        
        this.io.emit('system:status', status);
    }
}

module.exports = { RealtimeRewards };