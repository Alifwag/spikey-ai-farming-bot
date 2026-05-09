const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

class LiveStream {
    constructor() {
        this.streams = new Map();
        this.screenshotInterval = null;
        this.screenshotFrequency = 2000; // 2 seconds
        this.maxScreenshots = 100;
        this.screenshotsDir = path.join(__dirname, '../../screenshots/stream');
        
        // Ensure screenshots directory exists
        if (!fs.existsSync(this.screenshotsDir)) {
            fs.mkdirSync(this.screenshotsDir, { recursive: true });
        }
    }

    startStreaming(browserEngine) {
        const accountId = browserEngine.accountId;
        
        if (this.streams.has(accountId)) {
            logger.warn(`Stream already active for account ${accountId}`);
            return;
        }

        const streamData = {
            accountId,
            browser: browserEngine,
            isActive: true,
            screenshots: [],
            lastScreenshot: null,
            startTime: new Date(),
            viewers: 0
        };

        this.streams.set(accountId, streamData);
        
        if (!this.screenshotInterval) {
            this.startScreenshotLoop();
        }

        logger.info(`Live stream started for account ${accountId}`);
    }

    stopStreaming(accountId) {
        const stream = this.streams.get(accountId);
        
        if (stream) {
            stream.isActive = false;
            this.streams.delete(accountId);
            logger.info(`Live stream stopped for account ${accountId}`);
        }

        if (this.streams.size === 0 && this.screenshotInterval) {
            clearInterval(this.screenshotInterval);
            this.screenshotInterval = null;
        }
    }

    startScreenshotLoop() {
        this.screenshotInterval = setInterval(async () => {
            for (const [accountId, stream] of this.streams) {
                if (!stream.isActive) continue;
                
                try {
                    await this.captureScreenshot(stream);
                } catch (error) {
                    logger.error(`Screenshot capture failed for account ${accountId}:`, error);
                }
            }
        }, this.screenshotFrequency);
    }

    async captureScreenshot(stream) {
        const accountId = stream.accountId;
        
        if (!stream.browser || !stream.browser.page) {
            return;
        }

        try {
            const filename = `stream_${accountId}_${Date.now()}.png`;
            const filepath = path.join(this.screenshotsDir, filename);
            
            await stream.browser.takeScreenshot(filepath);
            
            const screenshot = {
                filename,
                filepath,
                timestamp: new Date().toISOString(),
                url: stream.browser.page.url()
            };

            stream.screenshots.push(screenshot);
            stream.lastScreenshot = screenshot;

            // Keep only recent screenshots
            if (stream.screenshots.length > this.maxScreenshots) {
                const removed = stream.screenshots.shift();
                // Delete old file
                try {
                    fs.unlinkSync(removed.filepath);
                } catch (error) {
                    logger.debug('Error deleting old screenshot:', error);
                }
            }
        } catch (error) {
            logger.error(`Error capturing screenshot for account ${accountId}:`, error);
        }
    }

    getStream(accountId) {
        const stream = this.streams.get(accountId);
        
        if (!stream) return null;

        return {
            accountId: stream.accountId,
            isActive: stream.isActive,
            lastScreenshot: stream.lastScreenshot,
            screenshotCount: stream.screenshots.length,
            startTime: stream.startTime,
            viewers: stream.viewers
        };
    }

    getAllStreams() {
        const streams = [];
        
        for (const [accountId, stream] of this.streams) {
            streams.push(this.getStream(accountId));
        }
        
        return streams;
    }

    getLatestScreenshot(accountId) {
        const stream = this.streams.get(accountId);
        
        if (!stream || !stream.lastScreenshot) {
            return null;
        }

        try {
            const data = fs.readFileSync(stream.lastScreenshot.filepath);
            return {
                data: data.toString('base64'),
                timestamp: stream.lastScreenshot.timestamp,
                url: stream.lastScreenshot.url
            };
        } catch (error) {
            return null;
        }
    }

    getStreamHistory(accountId, limit = 10) {
        const stream = this.streams.get(accountId);
        
        if (!stream) return [];
        
        return stream.screenshots.slice(-limit);
    }

    addViewer(accountId) {
        const stream = this.streams.get(accountId);
        
        if (stream) {
            stream.viewers++;
        }
    }

    removeViewer(accountId) {
        const stream = this.streams.get(accountId);
        
        if (stream && stream.viewers > 0) {
            stream.viewers--;
        }
    }

    getStreamStats() {
        let totalScreenshots = 0;
        let totalViewers = 0;
        
        for (const [, stream] of this.streams) {
            totalScreenshots += stream.screenshots.length;
            totalViewers += stream.viewers;
        }
        
        return {
            activeStreams: this.streams.size,
            totalScreenshots,
            totalViewers
        };
    }

    async getStreamFrame(accountId) {
        const stream = this.streams.get(accountId);
        
        if (!stream || !stream.browser || !stream.browser.page) {
            return null;
        }

        try {
            const buffer = await stream.browser.page.screenshot({
                type: 'jpeg',
                quality: 50
            });
            
            return {
                data: buffer.toString('base64'),
                timestamp: new Date().toISOString()
            };
        } catch (error) {
            return null;
        }
    }

    cleanup() {
        for (const [accountId] of this.streams) {
            this.stopStreaming(accountId);
        }

        // Clean up old screenshots
        try {
            const files = fs.readdirSync(this.screenshotsDir);
            const now = Date.now();
            
            for (const file of files) {
                const filepath = path.join(this.screenshotsDir, file);
                const stats = fs.statSync(filepath);
                
                // Delete files older than 1 hour
                if (now - stats.mtimeMs > 3600000) {
                    fs.unlinkSync(filepath);
                }
            }
        } catch (error) {
            logger.error('Error cleaning up screenshots:', error);
        }
    }
}

module.exports = { LiveStream };