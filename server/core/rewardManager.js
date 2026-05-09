const { getDatabase } = require('../database/connection');
const { SpikeySolver } = require('../ai/spikeySolver');
const { RewardDetector } = require('./rewardDetector');
const { CooldownScanner } = require('./cooldownScanner');
const { HumanBehavior } = require('./humanBehavior');
const { EmailNotifier } = require('../notifications/emailNotifier');
const { RealtimeRewards } = require('../monitoring/realtimeRewards');
const logger = require('../utils/logger');
const config = require('../utils/config');

class RewardManager {
    constructor(browser) {
        this.browser = browser;
        this.accountId = browser.accountId;
        this.detector = new RewardDetector(browser);
        this.cooldownScanner = new CooldownScanner(browser);
        this.humanBehavior = new HumanBehavior();
        this.aiSolver = new SpikeySolver();
        this.emailNotifier = new EmailNotifier();
        this.realtime = new RealtimeRewards();
        this.currentRewards = [];
        this.rewardHistory = [];
        this.isProcessing = false;
    }
    
    async processRewards() {
        if (this.isProcessing) return;
        this.isProcessing = true;
        
        try {
            // Load rewards for this account
            const rewards = await this.loadRewards();
            
            for (const reward of rewards) {
                if (!this.browser.isRunning) break;
                
                // Check cooldown
                const cooldownStatus = await this.cooldownScanner.checkCooldown(reward);
                
                if (cooldownStatus.isReady) {
                    logger.info(`Reward ${reward.id} is ready to claim`);
                    
                    // Navigate to reward URL
                    await this.browser.navigate(reward.reward_url);
                    
                    // Detect reward button
                    const detected = await this.detector.detectRewardButton(reward);
                    
                    if (detected.isActive) {
                        // Process the reward
                        const result = await this.claimReward(reward);
                        
                        // Update realtime
                        this.realtime.emitRewardUpdate(this.accountId, result);
                        
                        // Send notification
                        if (result.success) {
                            await this.emailNotifier.sendRewardSuccess({
                                accountId: this.accountId,
                                reward: result
                            });
                        }
                    }
                } else {
                    // Update cooldown timer
                    this.realtime.emitCooldownUpdate(this.accountId, {
                        rewardId: reward.id,
                        remainingTime: cooldownStatus.remainingTime
                    });
                }
                
                // Human-like delay between rewards
                await this.humanBehavior.randomDelay(2000, 5000);
            }
            
        } catch (error) {
            logger.error(`Reward processing error for account ${this.accountId}:`, error);
            throw error;
        } finally {
            this.isProcessing = false;
        }
    }
    
    async claimReward(reward) {
        const startTime = Date.now();
        
        try {
            // Click reward button
            const clickResult = await this.detector.clickRewardButton(reward);
            
            if (!clickResult.success) {
                return {
                    success: false,
                    error: 'Failed to click reward button',
                    rewardId: reward.id
                };
            }
            
            // Check for challenges
            const challenge = await this.detector.detectChallenge();
            
            if (challenge) {
                // Solve challenge with AI
                const solution = await this.solveChallenge(challenge);
                
                if (!solution.success) {
                    await this.emailNotifier.sendChallengeFailed({
                        accountId: this.accountId,
                        reward: reward,
                        challenge: solution
                    });
                    
                    return {
                        success: false,
                        error: 'Challenge failed',
                        rewardId: reward.id,
                        challenge: solution
                    };
                }
            }
            
            // Confirm reward
            const confirmResult = await this.confirmReward(reward);
            
            if (confirmResult.success) {
                // Update reward in database
                await this.updateRewardStatus(reward.id, 'claimed');
                
                // Save to history
                this.rewardHistory.push({
                    rewardId: reward.id,
                    timestamp: new Date(),
                    success: true,
                    timeTaken: Date.now() - startTime
                });
                
                return {
                    success: true,
                    rewardId: reward.id,
                    amount: confirmResult.amount,
                    timeTaken: Date.now() - startTime
                };
            }
            
        } catch (error) {
            logger.error(`Error claiming reward ${reward.id}:`, error);
            return {
                success: false,
                error: error.message,
                rewardId: reward.id
            };
        }
    }
    
    async solveChallenge(challenge) {
        logger.info(`Solving challenge: ${challenge.type}`);
        
        try {
            // Take screenshot for vision AI
            const screenshotPath = `./screenshots/challenge_${Date.now()}.png`;
            await this.browser.takeScreenshot(screenshotPath);
            
            // Use AI to solve
            const solution = await this.aiSolver.solve({
                type: challenge.type,
                data: challenge.data,
                screenshotPath,
                url: this.browser.page.url()
            });
            
            // Apply solution
            if (solution.answer) {
                await this.applySolution(solution.answer, challenge);
                
                await this.detector.clickSubmitButton();
                
                return {
                    success: true,
                    solution: solution.answer,
                    confidence: solution.confidence,
                    tokensUsed: solution.tokensUsed,
                    timeTaken: solution.timeTaken
                };
            }
            
            return {
                success: false,
                error: 'No solution found'
            };
            
        } catch (error) {
            logger.error(`Challenge solving error:`, error);
            return {
                success: false,
                error: error.message
            };
        }
    }
    
    async applySolution(answer, challenge) {
        switch (challenge.type) {
            case 'text':
                await this.browser.page.fill(challenge.inputSelector, answer);
                break;
            case 'select':
                await this.browser.page.selectOption(challenge.selectSelector, answer);
                break;
            case 'click':
                await this.browser.page.click(answer);
                break;
            case 'captcha':
                // Handle captcha
                break;
            default:
                logger.warn(`Unknown challenge type: ${challenge.type}`);
        }
    }
    
    async confirmReward(reward) {
        if (reward.confirm_url) {
            await this.browser.navigate(reward.confirm_url);
        }
        
        const amount = await this.detector.detectRewardAmount();
        
        return {
            success: true,
            amount
        };
    }
    
    async loadRewards() {
        const db = getDatabase();
        return db.prepare(`
            SELECT * FROM rewards 
            WHERE account_id = ? AND status = 'pending'
            ORDER BY priority DESC
        `).all(this.accountId);
    }
    
    async updateRewardStatus(rewardId, status) {
        const db = getDatabase();
        db.prepare(`
            UPDATE rewards 
            SET status = ?, claimed_at = CURRENT_TIMESTAMP 
            WHERE id = ?
        `).run(status, rewardId);
    }
}

module.exports = { RewardManager };