const logger = require('../utils/logger');

class AutoAdsPlugin {
    constructor() {
        this.name = 'autoAds';
        this.version = '1.0.0';
        this.enabled = true;
        this.description = 'Auto watch ads for rewards';
        this.adSelectors = [
            '.ad-container',
            '[class*="ad"]',
            '[class*="advertisement"]',
            'iframe[src*="ad"]'
        ];
        this.watchedAds = new Set();
    }

    async initialize() {
        logger.info('AutoAds plugin initialized');
    }

    async execute(data) {
        logger.info('Executing auto ads plugin...');
        
        try {
            const { browser } = data;
            const page = browser.page;
            
            // Find available ads
            const ads = await this.findAds(page);
            
            for (const ad of ads) {
                if (this.watchedAds.has(ad.url)) continue;
                
                // Watch ad
                const result = await this.watchAd(page, ad);
                
                if (result.success) {
                    this.watchedAds.add(ad.url);
                    logger.info(`Ad watched successfully: ${ad.url}`);
                }
            }
            
            return { success: true, adsWatched: ads.length };
        } catch (error) {
            logger.error('AutoAds plugin error:', error);
            return { success: false, error: error.message };
        }
    }

    async findAds(page) {
        const ads = [];
        
        for (const selector of this.adSelectors) {
            const elements = await page.$$(selector);
            
            for (const element of elements) {
                const url = await element.getAttribute('src') || 
                           await element.getAttribute('data-url');
                
                if (url) {
                    ads.push({ selector, url, element });
                }
            }
        }
        
        return ads;
    }

    async watchAd(page, ad) {
        try {
            // Click ad
            if (ad.element) {
                await ad.element.click();
            }
            
            // Wait for ad duration
            await page.waitForTimeout(30000); // 30 seconds
            
            // Check for completion
            const completed = await page.$('.ad-complete, .watch-complete');
            
            if (completed) {
                // Click claim button
                const claimButton = await page.$('.claim-reward, button:has-text("Claim")');
                if (claimButton) {
                    await claimButton.click();
                    return { success: true };
                }
            }
            
            return { success: false, message: 'Ad not completed' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = AutoAdsPlugin;