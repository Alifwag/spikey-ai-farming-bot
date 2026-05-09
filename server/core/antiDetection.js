const logger = require('../utils/logger');

class AntiDetection {
    constructor() {
        this.evasionScripts = [];
        this.fingerprintData = {
            platform: ['Win32', 'MacIntel', 'Linux x86_64'],
            vendor: ['Google Inc.', 'Apple Computer, Inc.'],
            languages: ['en-US', 'en'],
            colorDepth: [24, 30],
            deviceMemory: [4, 8, 16],
            hardwareConcurrency: [4, 8, 12, 16]
        };
    }

    async applyEvasion(context) {
        logger.info('Applying anti-detection measures...');
        
        try {
            // Add stealth scripts to all new pages
            await context.addInitScript(() => {
                // Override navigator properties
                Object.defineProperty(navigator, 'webdriver', {
                    get: () => false,
                });

                // Override plugins
                Object.defineProperty(navigator, 'plugins', {
                    get: () => [1, 2, 3, 4, 5],
                });

                // Override languages
                Object.defineProperty(navigator, 'languages', {
                    get: () => ['en-US', 'en'],
                });

                // Override platform
                Object.defineProperty(navigator, 'platform', {
                    get: () => 'Win32',
                });

                // Override hardware concurrency
                Object.defineProperty(navigator, 'hardwareConcurrency', {
                    get: () => 8,
                });

                // Override device memory
                Object.defineProperty(navigator, 'deviceMemory', {
                    get: () => 8,
                });

                // Hide automation properties
                delete window.cdc_adoQpoasnfa76pfcZLmcfl_Array;
                delete window.cdc_adoQpoasnfa76pfcZLmcfl_Promise;
                delete window.cdc_adoQpoasnfa76pfcZLmcfl_Symbol;

                // Override permissions
                const originalQuery = window.navigator.permissions.query;
                window.navigator.permissions.query = (parameters) => (
                    parameters.name === 'notifications' ?
                        Promise.resolve({ state: Notification.permission }) :
                        originalQuery(parameters)
                );

                // Canvas fingerprinting protection
                const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
                HTMLCanvasElement.prototype.toDataURL = function(type) {
                    if (type === 'image/png' && 
                        this.width === 220 && this.height === 30) {
                        // Captcha canvas - don't modify
                        return originalToDataURL.apply(this, arguments);
                    }
                    // Add slight noise to canvas
                    const context = this.getContext('2d');
                    const imageData = context.getImageData(0, 0, this.width, this.height);
                    for (let i = 0; i < imageData.data.length; i += 4) {
                        imageData.data[i] += Math.floor(Math.random() * 2);
                    }
                    context.putImageData(imageData, 0, 0);
                    return originalToDataURL.apply(this, arguments);
                };

                // WebGL fingerprinting protection
                const getParameterProxyHandler = {
                    apply: function(target, ctx, args) {
                        const param = args[0];
                        if (param === 37445 || param === 37446) {
                            return 'Intel Inc.';
                        }
                        if (param === 7937) {
                            return 'Intel Iris OpenGL Engine';
                        }
                        return Reflect.apply(target, ctx, args);
                    }
                };

                // Override toString
                HTMLCanvasElement.prototype.toDataURL.toString = () => 'function toDataURL() { [native code] }';
                WebGLRenderingContext.prototype.getParameter.toString = () => 'function getParameter() { [native code] }';

                // Timezone spoofing
                Date.prototype.getTimezoneOffset = () => -300; // EST timezone

                // Override screen properties
                Object.defineProperty(screen, 'colorDepth', { get: () => 24 });
                Object.defineProperty(screen, 'pixelDepth', { get: () => 24 });
                
                // Audio context fingerprinting protection
                const originalAudioContext = window.AudioContext;
                window.AudioContext = function() {
                    const context = new originalAudioContext();
                    const originalCreateOscillator = context.createOscillator;
                    context.createOscillator = function() {
                        const oscillator = originalCreateOscillator.apply(this, arguments);
                        const originalStart = oscillator.start;
                        oscillator.start = function() {
                            // Add slight noise to oscillator
                            return originalStart.apply(this, arguments);
                        };
                        return oscillator;
                    };
                    return context;
                };

                // Remove automation indicators
                window.chrome = {
                    runtime: {},
                    loadTimes: function() {},
                    csi: function() {},
                    app: {}
                };

                // Override connection info
                if (navigator.connection) {
                    Object.defineProperty(navigator.connection, 'rtt', { get: () => 100 });
                }

                // Disable WebDriver detection
                Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
                Object.defineProperty(navigator, 'domAutomation', { get: () => undefined });
                Object.defineProperty(navigator, 'domAutomationController', { get: () => undefined });
            });

            logger.info('Anti-detection measures applied successfully');
        } catch (error) {
            logger.error('Failed to apply anti-detection measures:', error);
        }
    }

    getRandomUserAgent() {
        const browsers = ['chrome', 'firefox', 'edge'];
        const browser = browsers[Math.floor(Math.random() * browsers.length)];
        
        const chromeVersions = ['120.0.0.0', '119.0.0.0', '118.0.0.0'];
        const firefoxVersions = ['120.0', '119.0', '118.0'];
        
        if (browser === 'chrome') {
            return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersions[Math.floor(Math.random() * chromeVersions.length)]} Safari/537.36`;
        } else if (browser === 'firefox') {
            return `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:${firefoxVersions[Math.floor(Math.random() * firefoxVersions.length)]}) Gecko/20100101 Firefox/${firefoxVersions[Math.floor(Math.random() * firefoxVersions.length)]}`;
        } else {
            return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersions[Math.floor(Math.random() * chromeVersions.length)]} Safari/537.36 Edg/${chromeVersions[Math.floor(Math.random() * chromeVersions.length)]}`;
        }
    }

    getRandomTimezone() {
        const timezones = [
            'America/New_York',
            'America/Chicago',
            'America/Denver',
            'America/Los_Angeles',
            'America/Toronto',
            'America/Vancouver',
            'Europe/London',
            'Europe/Paris',
            'Europe/Berlin'
        ];
        return timezones[Math.floor(Math.random() * timezones.length)];
    }

    getRandomViewport() {
        const viewports = [
            { width: 1920, height: 1080 },
            { width: 1680, height: 1050 },
            { width: 1600, height: 900 },
            { width: 1440, height: 900 },
            { width: 1366, height: 768 }
        ];
        return viewports[Math.floor(Math.random() * viewports.length)];
    }

    generateFingerprint() {
        return {
            userAgent: this.getRandomUserAgent(),
            viewport: this.getRandomViewport(),
            platform: this.fingerprintData.platform[Math.floor(Math.random() * this.fingerprintData.platform.length)],
            languages: this.fingerprintData.languages,
            colorDepth: this.fingerprintData.colorDepth[Math.floor(Math.random() * this.fingerprintData.colorDepth.length)],
            deviceMemory: this.fingerprintData.deviceMemory[Math.floor(Math.random() * this.fingerprintData.deviceMemory.length)],
            hardwareConcurrency: this.fingerprintData.hardwareConcurrency[Math.floor(Math.random() * this.fingerprintData.hardwareConcurrency.length)],
            timezone: this.getRandomTimezone()
        };
    }
}

module.exports = { AntiDetection };