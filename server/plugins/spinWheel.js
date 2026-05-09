const logger = require('../utils/logger');

class SpinWheelPlugin {
    constructor() {
        this.name = 'spinWheel';
        this.version = '1.0.0';
        this.enabled = true;
        this.description = 'Auto spin wheel rewards';
    }

    async initialize() {
        logger.info('SpinWheel plugin initialized');
    }

    async execute(data) {
        logger.info('Executing spin wheel plugin...');
        
        try {
            const { browser } = data;
            const page = browser.page;
            
            // Detect spin wheel
            const spinWheel = await this.detectSpinWheel(page);
            
            if (spinWheel) {
                // Click spin button
                await this.clickSpinButton(page, spinWheel);
                
                // Wait for result
                await this.waitForResult(page);
                
                // Claim reward
                return await this.claimResult(page);
            }
            
            return { success: false, message: 'No spin wheel detected' };
        } catch (error) {
            logger.error('SpinWheel plugin error:', error);
            return { success: false, error: error.message };
        }
    }

    async detectSpinWheel(page) {
        const selectors = [
            '.wheel-container',
            '.spin-wheel',
            '[class*="wheel"]',
            '[class*="spin"]',
            '#spin-wheel'
        ];
        
        for (const selector of selectors) {
            const element = await page.$(selector);
            if (element) {
                return { selector, element };
            }
        }
        
        return null;
    }

    async clickSpinButton(page, wheel) {
        const spinButtons = [
            '.spin-button',
            '.wheel-button',
            'button:has-text("Spin")',
            'button:has-text("Play")'
        ];
        
        for (const selector of spinButtons) {
            const button = await page.$(selector);
            if (button) {
                await button.click();
                return true;
            }
        }
        
        return false;
    }

    async waitForResult(page) {
        // Wait for spinning animation to complete
        await page.waitForTimeout(5000);
        
        // Check for result element
        await page.waitForSelector('.result, .prize, [class*="result"]', {
            timeout: 15000
        }).catch(() => {
            logger.warn('Result element not found for spin wheel');
        });
    }

    async claimResult(page) {
        const claimButton = await page.$('.claim-button, button:has-text("Claim")');
        if (claimButton) {
            await claimButton.click();
            return { success: true, message: 'Spin wheel reward claimed' };
        }
        return { success: false, message: 'No claim button found' };
    }
}

module.exports = SpinWheelPlugin;