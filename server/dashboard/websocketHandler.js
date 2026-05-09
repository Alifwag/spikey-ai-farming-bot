const logger = require('../utils/logger');
const { getDatabase } = require('../database/connection');

class WebSocketHandler {
    constructor(io) {
        this.io = io;
        this.connections = new Map();
        this.rooms = new Map();
        this.eventHandlers = new Map();
        this.setupEventHandlers();
    }

    setupEventHandlers() {
        // Bot control events
        this.registerHandler('bot:start', this.handleBotStart.bind(this));
        this.registerHandler('bot:stop', this.handleBotStop.bind(this));
        this.registerHandler('bot:restart', this.handleBotRestart.bind(this));
        this.registerHandler('bot:status', this.handleBotStatus.bind(this));
        this.registerHandler('bot:pause', this.handleBotPause.bind(this));
        this.registerHandler('bot:resume', this.handleBotResume.bind(this));

        // Reward events
        this.registerHandler('reward:forceClaim', this.handleForceClaim.bind(this));
        this.registerHandler('reward:skip', this.handleSkipReward.bind(this));
        this.registerHandler('reward:config', this.handleRewardConfig.bind(this));
        this.registerHandler('reward:list', this.handleRewardList.bind(this));

        // Account events
        this.registerHandler('account:add', this.handleAccountAdd.bind(this));
        this.registerHandler('account:remove', this.handleAccountRemove.bind(this));
        this.registerHandler('account:update', this.handleAccountUpdate.bind(this));
        this.registerHandler('account:list', this.handleAccountList.bind(this));

        // Stream events
        this.registerHandler('stream:start', this.handleStreamStart.bind(this));
        this.registerHandler('stream:stop', this.handleStreamStop.bind(this));
        this.registerHandler('stream:frame', this.handleStreamFrame.bind(this));

        // AI events
        this.registerHandler('ai:status', this.handleAIStatus.bind(this));
        this.registerHandler('ai:config', this.handleAIConfig.bind(this));
        this.registerHandler('ai:memory', this.handleAIMemory.bind(this));

        // Analytics events
        this.registerHandler('analytics:get', this.handleAnalyticsGet.bind(this));
        this.registerHandler('analytics:report', this.handleAnalyticsReport.bind(this));

        // Config events
        this.registerHandler('config:get', this.handleConfigGet.bind(this));
        this.registerHandler('config:set', this.handleConfigSet.bind(this));

        // Log events
        this.registerHandler('logs:get', this.handleLogsGet.bind(this));
        this.registerHandler('logs:stream', this.handleLogsStream.bind(this));
    }

    registerHandler(event, handler) {
        this.eventHandlers.set(event, handler);
    }

    handleConnection(socket) {
        const clientId = socket.id;
        const clientInfo = {
            id: clientId,
            ip: socket.handshake.address,
            userAgent: socket.handshake.headers['user-agent'],
            connectedAt: new Date(),
            rooms: []
        };

        this.connections.set(clientId, clientInfo);

        logger.info(`Client connected: ${clientId} (${clientInfo.ip})`);

        // Send initial data
        socket.emit('connected', {
            clientId,
            timestamp: new Date().toISOString(),
            botVersion: '1.0.0'
        });

        // Register event handlers
        for (const [event, handler] of this.eventHandlers) {
            socket.on(event, async (data) => {
                try {
                    const result = await handler(socket, data);
                    if (result) {
                        socket.emit(`${event}:response`, result);
                    }
                } catch (error) {
                    logger.error(`Error handling ${event}:`, error);
                    socket.emit(`${event}:error`, {
                        error: error.message,
                        timestamp: new Date().toISOString()
                    });
                }
            });
        }

        // Join default room
        socket.join('dashboard');
        clientInfo.rooms.push('dashboard');

        // Handle disconnection
        socket.on('disconnect', () => {
            this.handleDisconnect(socket);
        });

        // Handle room join/leave
        socket.on('room:join', (room) => {
            socket.join(room);
            clientInfo.rooms.push(room);
            logger.info(`Client ${clientId} joined room: ${room}`);
        });

        socket.on('room:leave', (room) => {
            socket.leave(room);
            const index = clientInfo.rooms.indexOf(room);
            if (index > -1) {
                clientInfo.rooms.splice(index, 1);
            }
            logger.info(`Client ${clientId} left room: ${room}`);
        });
    }

    handleDisconnect(socket) {
        const clientId = socket.id;
        const clientInfo = this.connections.get(clientId);

        if (clientInfo) {
            logger.info(`Client disconnected: ${clientId} (connected for ${Math.round((Date.now() - clientInfo.connectedAt) / 1000)}s)`);
            this.connections.delete(clientId);
        }
    }

    // Bot control handlers
    async handleBotStart(socket, data) {
        const { multiBrowserManager } = require('../core/browserEngine');
        
        if (data.accountId) {
            await multiBrowserManager.startAccountBot(data.accountId);
        } else {
            const { startAllBots } = require('../core/browserEngine');
            await startAllBots();
        }

        return { success: true, message: 'Bot started' };
    }

    async handleBotStop(socket, data) {
        const { multiBrowserManager } = require('../core/browserEngine');
        
        if (data.accountId) {
            await multiBrowserManager.stopAccountBot(data.accountId);
        }

        return { success: true, message: 'Bot stopped' };
    }

    async handleBotRestart(socket, data) {
        const { multiBrowserManager } = require('../core/browserEngine');
        
        if (data.accountId) {
            await multiBrowserManager.stopAccountBot(data.accountId);
            await multiBrowserManager.startAccountBot(data.accountId);
        }

        return { success: true, message: 'Bot restarted' };
    }

    async handleBotStatus(socket, data) {
        const { multiBrowserManager } = require('../core/browserEngine');
        const stats = multiBrowserManager.getStats();

        return {
            success: true,
            data: stats
        };
    }

    async handleBotPause(socket, data) {
        // Implement pause logic
        return { success: true, message: 'Bot paused' };
    }

    async handleBotResume(socket, data) {
        // Implement resume logic
        return { success: true, message: 'Bot resumed' };
    }

    // Reward handlers
    async handleForceClaim(socket, data) {
        const { multiBrowserManager } = require('../core/browserEngine');
        const browser = multiBrowserManager.getBrowser(data.accountId);

        if (!browser) {
            return { success: false, error: 'Browser not found' };
        }

        const result = await browser.rewardManager.claimReward(data.reward);
        return { success: true, data: result };
    }

    async handleSkipReward(socket, data) {
        const db = getDatabase();
        
        db.prepare(`
            UPDATE rewards SET status = 'skipped', updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND account_id = ?
        `).run(data.rewardId, data.accountId);

        return { success: true, message: 'Reward skipped' };
    }

    async handleRewardConfig(socket, data) {
        const db = getDatabase();
        
        db.prepare(`
            INSERT OR REPLACE INTO config (category, key, value, updated_at)
            VALUES ('rewards', ?, ?, CURRENT_TIMESTAMP)
        `).run(data.key, JSON.stringify(data.value));

        return { success: true, message: 'Reward config updated' };
    }

    async handleRewardList(socket, data) {
        const db = getDatabase();
        
        const rewards = db.prepare(`
            SELECT * FROM rewards 
            WHERE account_id = ? 
            ORDER BY priority DESC, next_claim_time ASC
            LIMIT ?
        `).all(data.accountId, data.limit || 50);

        return { success: true, data: rewards };
    }

    // Account handlers
    async handleAccountAdd(socket, data) {
        const db = getDatabase();
        
        const result = db.prepare(`
            INSERT INTO accounts (name, email, username, password, priority, metadata, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `).run(
            data.name, data.email, data.username,
            data.password, data.priority || 1,
            JSON.stringify(data.metadata || {})
        );

        return { 
            success: true, 
            data: { id: result.lastInsertRowid },
            message: 'Account added' 
        };
    }

    async handleAccountRemove(socket, data) {
        const db = getDatabase();
        
        db.prepare('DELETE FROM accounts WHERE id = ?').run(data.accountId);

        return { success: true, message: 'Account removed' };
    }

    async handleAccountUpdate(socket, data) {
        const db = getDatabase();
        
        db.prepare(`
            UPDATE accounts 
            SET name = ?, email = ?, priority = ?, metadata = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).run(data.name, data.email, data.priority || 1, JSON.stringify(data.metadata || {}), data.accountId);

        return { success: true, message: 'Account updated' };
    }

    async handleAccountList(socket, data) {
        const db = getDatabase();
        const accounts = db.prepare('SELECT * FROM accounts ORDER BY priority DESC').all();

        return { success: true, data: accounts };
    }

    // Stream handlers
    async handleStreamStart(socket, data) {
        const { LiveStream } = require('./liveStream');
        const liveStream = new LiveStream();
        const { multiBrowserManager } = require('../core/browserEngine');
        const browser = multiBrowserManager.getBrowser(data.accountId);

        if (browser) {
            liveStream.startStreaming(browser);
            return { success: true, message: 'Stream started' };
        }

        return { success: false, error: 'Browser not found' };
    }

    async handleStreamStop(socket, data) {
        const { LiveStream } = require('./liveStream');
        const liveStream = new LiveStream();
        liveStream.stopStreaming(data.accountId);

        return { success: true, message: 'Stream stopped' };
    }

    async handleStreamFrame(socket, data) {
        const { LiveStream } = require('./liveStream');
        const liveStream = new LiveStream();
        const frame = await liveStream.getStreamFrame(data.accountId);

        return { success: true, data: frame };
    }

    // AI handlers
    async handleAIStatus(socket, data) {
        const { SpikeySolver } = require('../ai/spikeySolver');
        const solver = new SpikeySolver();
        const stats = solver.getStats();

        return { success: true, data: stats };
    }

    async handleAIConfig(socket, data) {
        const db = getDatabase();
        
        db.prepare(`
            INSERT OR REPLACE INTO config (category, key, value, updated_at)
            VALUES ('ai', ?, ?, CURRENT_TIMESTAMP)
        `).run(data.key, JSON.stringify(data.value));

        return { success: true, message: 'AI config updated' };
    }

    async handleAIMemory(socket, data) {
        const { MemorySystem } = require('../ai/memorySystem');
        const memory = new MemorySystem();
        const size = memory.getSize();

        return { success: true, data: { size } };
    }

    // Analytics handlers
    async handleAnalyticsGet(socket, data) {
        const { RewardAnalytics } = require('../analytics/rewardAnalytics');
        const analytics = new RewardAnalytics();
        const stats = await analytics.getDashboardStats(data.accountId);

        return { success: true, data: stats };
    }

    async handleAnalyticsReport(socket, data) {
        const { RewardAnalytics } = require('../analytics/rewardAnalytics');
        const analytics = new RewardAnalytics();
        const report = await analytics.generateReport(data.accountId);

        return { success: true, data: report };
    }

    // Config handlers
    async handleConfigGet(socket, data) {
        const config = require('../utils/config');
        const value = config.get(data.key);

        return { success: true, data: { key: data.key, value } };
    }

    async handleConfigSet(socket, data) {
        const config = require('../utils/config');
        config.set(data.key, data.value);
        config.save();

        return { success: true, message: 'Config updated' };
    }

    // Log handlers
    async handleLogsGet(socket, data) {
        const db = getDatabase();
        
        const logs = db.prepare(`
            SELECT * FROM logs 
            ORDER BY created_at DESC 
            LIMIT ?
        `).all(data.limit || 100);

        return { success: true, data: logs };
    }

    async handleLogsStream(socket, data) {
        // Join logs room for real-time log streaming
        socket.join('logs');
        
        return { success: true, message: 'Joined logs stream' };
    }

    // Broadcast methods
    broadcastToAll(event, data) {
        this.io.emit(event, data);
    }

    broadcastToRoom(room, event, data) {
        this.io.to(room).emit(event, data);
    }

    broadcastToAccount(accountId, event, data) {
        this.io.to(`account_${accountId}`).emit(event, data);
    }

    getConnectionStats() {
        return {
            totalConnections: this.connections.size,
            rooms: Array.from(this.rooms.keys()),
            connections: Array.from(this.connections.values()).map(c => ({
                id: c.id,
                ip: c.ip,
                connectedAt: c.connectedAt,
                rooms: c.rooms
            }))
        };
    }
}

let wsHandler = null;

function startWebSocketServer(server) {
    const socketIO = require('socket.io');
    const io = socketIO(server, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        },
        pingInterval: 25000,
        pingTimeout: 5000,
        transports: ['websocket', 'polling']
    });

    wsHandler = new WebSocketHandler(io);

    io.on('connection', (socket) => {
        wsHandler.handleConnection(socket);
    });

    logger.info('WebSocket server started');
    return wsHandler;
}

function getWSHandler() {
    return wsHandler;
}

module.exports = { WebSocketHandler, startWebSocketServer, getWSHandler };