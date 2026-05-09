require('dotenv').config();
const { app, server } = require('./app');
const { initializeDatabase } = require('./database/connection');
const { startAllBots } = require('./core/browserEngine');
const { startWebSocketServer } = require('./dashboard/websocketHandler');
const { startHealthChecker } = require('./monitoring/healthChecker');
const { initializeAI } = require('./ai/spikeySolver');
const { loadPlugins } = require('./core/pluginLoader');
const logger = require('./utils/logger');
const config = require('./utils/config');

const PORT = process.env.PORT || 3000;

async function bootstrap() {
    try {
        logger.info('🚀 Initializing Spikey Autonomous AI Farming Bot...');
        
        // Initialize database
        await initializeDatabase();
        logger.info('✅ Database initialized');
        
        // Initialize AI System
        await initializeAI();
        logger.info('✅ AI System initialized');
        
        // Load plugins
        await loadPlugins();
        logger.info('✅ Plugins loaded');
        
        // Start WebSocket server
        startWebSocketServer(server);
        logger.info('✅ WebSocket server started');
        
        // Start health checker
        startHealthChecker();
        logger.info('✅ Health checker started');
        
        // Start all bots
        await startAllBots();
        logger.info('✅ All bots started');
        
        // Start HTTP server
        server.listen(PORT, () => {
            logger.info(`🌐 Spikey AI Bot running on port ${PORT}`);
            logger.info(`📊 Dashboard: http://localhost:${PORT}`);
            logger.info(`🤖 API: http://localhost:${PORT}/api`);
            logger.info(`🔌 WebSocket: ws://localhost:${PORT}`);
        });
        
    } catch (error) {
        logger.error('Failed to start Spikey AI Bot:', error);
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
    logger.info('Received SIGTERM signal. Shutting down gracefully...');
    await gracefulShutdown();
});

process.on('SIGINT', async () => {
    logger.info('Received SIGINT signal. Shutting down gracefully...');
    await gracefulShutdown();
});

async function gracefulShutdown() {
    // Close database connections
    // Stop all browsers
    // Save AI memory
    logger.info('Spikey AI Bot shut down successfully');
    process.exit(0);
}

bootstrap();