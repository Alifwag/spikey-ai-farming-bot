const nodemailer = require('nodemailer');
const logger = require('../utils/logger');
const config = require('../utils/config');
const path = require('path');

class EmailNotifier {
    constructor() {
        this.transporter = null;
        this.initialized = false;
        this.templateCache = new Map();
        this.init();
    }

    async init() {
        try {
            const smtpConfig = {
                host: process.env.SMTP_HOST || 'smtp.gmail.com',
                port: parseInt(process.env.SMTP_PORT || '587'),
                secure: process.env.SMTP_SECURE === 'true',
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS
                }
            };

            if (!smtpConfig.auth.user || !smtpConfig.auth.pass) {
                logger.warn('SMTP credentials not configured, email notifications disabled');
                return;
            }

            this.transporter = nodemailer.createTransport(smtpConfig);
            
            // Verify connection
            await this.transporter.verify();
            this.initialized = true;
            logger.info('Email notifier initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize email notifier:', error);
            this.initialized = false;
        }
    }

    async sendEmail(to, subject, html, attachments = []) {
        if (!this.initialized) {
            logger.warn('Email notifier not initialized, skipping email');
            return false;
        }

        try {
            const mailOptions = {
                from: `"Spikey AI Bot" <${process.env.SMTP_USER}>`,
                to: to || process.env.NOTIFICATION_EMAIL,
                subject: `🤖 Spikey AI: ${subject}`,
                html,
                attachments
            };

            const info = await this.transporter.sendMail(mailOptions);
            logger.info(`Email sent: ${info.messageId}`);
            return true;
        } catch (error) {
            logger.error('Failed to send email:', error);
            return false;
        }
    }

    async sendRewardSuccess(data) {
        const subject = `✅ Reward Claimed - $${data.reward?.amount || 0}`;
        const html = this.generateRewardTemplate('success', data);
        
        return this.sendEmail(null, subject, html);
    }

    async sendRewardFailed(data) {
        const subject = `❌ Reward Failed - ${data.reward?.rewardType || 'Unknown'}`;
        const html = this.generateRewardTemplate('failed', data);
        
        return this.sendEmail(null, subject, html);
    }

    async sendChallengeFailed(data) {
        const subject = `🧩 Challenge Failed - ${data.challenge?.type || 'Unknown'}`;
        const html = this.generateChallengeTemplate(data);
        
        return this.sendEmail(null, subject, html);
    }

    async sendAlert(data) {
        const subject = `🚨 Alert: ${data.alertName}`;
        const html = this.generateAlertTemplate(data);
        
        return this.sendEmail(null, subject, html);
    }

    async sendTokenWarning(data) {
        const subject = `⚠️ Token Usage Warning - ${data.tokenUsagePercent}% used`;
        const html = this.generateTokenWarningTemplate(data);
        
        return this.sendEmail(null, subject, html);
    }

    async sendBotStatus(data) {
        const subject = `🤖 Bot Status: ${data.status}`;
        const html = this.generateBotStatusTemplate(data);
        
        return this.sendEmail(null, subject, html);
    }

    async sendErrorReport(data) {
        const subject = `🔴 Error Report - ${data.errorType}`;
        const html = this.generateErrorTemplate(data);
        
        return this.sendEmail(null, subject, html);
    }

    generateRewardTemplate(type, data) {
        const timestamp = new Date().toLocaleString();
        const reward = data.reward || {};
        
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; background: #1a1a2e; color: #eee; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }
                    .header { text-align: center; border-bottom: 2px solid ${type === 'success' ? '#10b981' : '#ef4444'}; padding-bottom: 20px; margin-bottom: 20px; }
                    .status { font-size: 48px; text-align: center; margin: 20px 0; }
                    .details { background: #0f3460; border-radius: 8px; padding: 20px; margin: 20px 0; }
                    .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #1a1a2e; }
                    .detail-label { color: #94a3b8; }
                    .detail-value { color: #e2e8f0; font-weight: bold; }
                    .footer { text-align: center; color: #64748b; margin-top: 20px; font-size: 12px; }
                    .success { color: #10b981; }
                    .failed { color: #ef4444; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>${type === 'success' ? '✅' : '❌'} Reward ${type === 'success' ? 'Claimed' : 'Failed'}</h1>
                    </div>
                    <div class="status">${type === 'success' ? '🎉' : '😞'}</div>
                    <div class="details">
                        <div class="detail-row">
                            <span class="detail-label">Account ID:</span>
                            <span class="detail-value">${data.accountId || 'N/A'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Reward Type:</span>
                            <span class="detail-value">${reward.rewardType || 'Unknown'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Amount:</span>
                            <span class="detail-value ${type === 'success' ? 'success' : 'failed'}">$${reward.amount || 0}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Time Taken:</span>
                            <span class="detail-value">${data.timeTaken || 0}ms</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Cooldown:</span>
                            <span class="detail-value">${reward.cooldownSeconds || 0}s</span>
                        </div>
                        ${reward.errorMessage ? `
                        <div class="detail-row">
                            <span class="detail-label">Error:</span>
                            <span class="detail-value failed">${reward.errorMessage}</span>
                        </div>` : ''}
                        <div class="detail-row">
                            <span class="detail-label">Timestamp:</span>
                            <span class="detail-value">${timestamp}</span>
                        </div>
                    </div>
                    <div class="footer">
                        <p>Spikey AI Farming Bot - Automated Notification</p>
                        <p>${timestamp}</p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    generateChallengeTemplate(data) {
        const timestamp = new Date().toLocaleString();
        const challenge = data.challenge || {};
        
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; background: #1a1a2e; color: #eee; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }
                    .header { text-align: center; border-bottom: 2px solid #f59e0b; padding-bottom: 20px; margin-bottom: 20px; }
                    .details { background: #0f3460; border-radius: 8px; padding: 20px; margin: 20px 0; }
                    .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #1a1a2e; }
                    .detail-label { color: #94a3b8; }
                    .detail-value { color: #e2e8f0; font-weight: bold; }
                    .warning { color: #f59e0b; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>🧩 Challenge Details</h1>
                    </div>
                    <div class="details">
                        <div class="detail-row">
                            <span class="detail-label">Type:</span>
                            <span class="detail-value warning">${challenge.type || 'Unknown'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Status:</span>
                            <span class="detail-value">${challenge.status || 'failed'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">AI Model:</span>
                            <span class="detail-value">${challenge.aiModel || 'N/A'}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Confidence:</span>
                            <span class="detail-value">${challenge.confidence || 0}%</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Error:</span>
                            <span class="detail-value warning">${challenge.errorMessage || 'None'}</span>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    generateAlertTemplate(data) {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; background: #1a1a2e; color: #eee; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }
                    .alert { background: #7f1d1d; border-left: 4px solid #ef4444; padding: 20px; border-radius: 8px; margin: 20px 0; }
                    .alert-title { color: #fca5a5; font-size: 24px; margin-bottom: 10px; }
                    .alert-message { color: #fecaca; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="alert">
                        <div class="alert-title">🚨 ${data.alertName}</div>
                        <div class="alert-message">${JSON.stringify(data.data)}</div>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    generateTokenWarningTemplate(data) {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; background: #1a1a2e; color: #eee; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }
                    .warning { background: #78350f; border-left: 4px solid #f59e0b; padding: 20px; border-radius: 8px; }
                    .progress-bar { background: #451a03; border-radius: 10px; height: 20px; margin: 10px 0; }
                    .progress-fill { background: #f59e0b; border-radius: 10px; height: 100%; width: ${data.tokenUsagePercent}%; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="warning">
                        <h2>⚠️ Token Usage Warning</h2>
                        <p>Token usage is at ${data.tokenUsagePercent}% of daily limit</p>
                        <div class="progress-bar">
                            <div class="progress-fill"></div>
                        </div>
                        <p>Switching to local AI to conserve tokens</p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    generateBotStatusTemplate(data) {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; background: #1a1a2e; color: #eee; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>🤖 Bot Status: ${data.status}</h1>
                    <p>Timestamp: ${new Date().toLocaleString()}</p>
                </div>
            </body>
            </html>
        `;
    }

    generateErrorTemplate(data) {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; background: #1a1a2e; color: #eee; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: #16213e; border-radius: 10px; padding: 30px; }
                    .error { background: #7f1d1d; border-left: 4px solid #ef4444; padding: 20px; border-radius: 8px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="error">
                        <h2>🔴 ${data.errorType}</h2>
                        <p>${data.errorMessage}</p>
                        <p>Timestamp: ${new Date().toLocaleString()}</p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }
}

module.exports = { EmailNotifier };