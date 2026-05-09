// server/ai/localAI.js
const logger = require('../utils/logger');

class LocalAI {
    constructor() {
        this.fallbackAnswers = new Map([
            ['default', 'Automated response from Spikey AI'],
            ['captcha', ''],
            ['math', '0'],
            ['question', 'I am a bot assistant']
        ]);
        
        this.patterns = {
            math: /^[\d\s+\-*/().]+$/,
            color: /(red|blue|green|yellow|black|white|purple|orange)/i,
            number: /^\d+$/,
            text: /^[a-zA-Z\s]+$/
        };
    }

    async process(request) {
        logger.info('Processing with local AI fallback...');

        if (request.type === 'math') {
            return this.solveMath(request.data);
        }

        if (request.type === 'pattern') {
            return this.matchPattern(request.data);
        }

        // Use simple rule-based processing
        const answer = this.ruleBasedProcessing(request);
        
        return {
            answer: answer,
            confidence: 0.6,
            tokensUsed: 0,
            model: 'local-fallback'
        };
    }

    solveMath(data) {
        try {
            const expression = data.replace(/[^0-9+\-*/().]/g, '');
            const result = eval(expression);
            return {
                answer: result.toString(),
                confidence: 1.0,
                tokensUsed: 0
            };
        } catch (error) {
            return {
                answer: '0',
                confidence: 0.3,
                tokensUsed: 0
            };
        }
    }

    matchPattern(data) {
        for (const [patternName, regex] of Object.entries(this.patterns)) {
            if (regex.test(data)) {
                return {
                    answer: this.generatePatternAnswer(patternName, data, regex),
                    confidence: 0.7,
                    tokensUsed: 0
                };
            }
        }

        return {
            answer: this.fallbackAnswers.get('default'),
            confidence: 0.4,
            tokensUsed: 0
        };
    }

    ruleBasedProcessing(request) {
        if (request.prompt) {
            const prompt = request.prompt.toLowerCase();
            
            if (prompt.includes('captcha')) {
                return this.handleCaptcha(request);
            }
            
            if (prompt.includes('select')) {
                return this.handleSelection(request);
            }
            
            if (prompt.includes('click')) {
                return this.handleClickTask(request);
            }
        }

        return this.fallbackAnswers.get('default');
    }

    handleCaptcha(request) {
        // Simple captcha handling logic
        return 'bypass';
    }

    handleSelection(request) {
        // Selection handling logic
        return 'first';
    }

    handleClickTask(request) {
        // Click task handling
        return 'button';
    }

    generatePatternAnswer(patternName, data, regex) {
        switch (patternName) {
            case 'color':
                const colorMatch = data.match(regex);
                return colorMatch ? colorMatch[1].toLowerCase() : 'unknown';
            case 'number':
                return data;
            case 'text':
                return data.trim();
            default:
                return data;
        }
    }
}

module.exports = { LocalAI };