const logger = require('../utils/logger');

class SurveyBotPlugin {
    constructor() {
        this.name = 'surveyBot';
        this.version = '1.0.0';
        this.enabled = true;
        this.description = 'Auto complete surveys for rewards';
        this.defaultAnswers = {
            age: '25-34',
            gender: 'male',
            education: 'bachelors',
            income: '50000-75000',
            employment: 'employed',
            marital: 'single'
        };
        this.completedSurveys = new Set();
    }

    async initialize() {
        logger.info('SurveyBot plugin initialized');
    }

    async execute(data) {
        logger.info('Executing survey bot plugin...');
        
        try {
            const { browser } = data;
            const page = browser.page;
            
            // Detect survey
            const survey = await this.detectSurvey(page);
            
            if (!survey) {
                return { success: false, message: 'No survey detected' };
            }
            
            // Check if already completed
            const surveyId = await this.getSurveyId(page, survey);
            if (this.completedSurveys.has(surveyId)) {
                return { success: false, message: 'Survey already completed' };
            }
            
            // Complete survey
            const result = await this.completeSurvey(page, survey);
            
            if (result.success) {
                this.completedSurveys.add(surveyId);
                await this.claimSurveyReward(page);
                return { success: true, message: 'Survey completed' };
            }
            
            return { success: false, message: 'Survey completion failed' };
        } catch (error) {
            logger.error('SurveyBot plugin error:', error);
            return { success: false, error: error.message };
        }
    }

    async detectSurvey(page) {
        const surveySelectors = [
            '.survey-container',
            '[class*="survey"]',
            '[class*="questionnaire"]',
            '#survey',
            '.survey-form',
            'form[class*="survey"]',
            '[data-type="survey"]'
        ];
        
        for (const selector of surveySelectors) {
            const element = await page.$(selector);
            if (element) {
                const questions = await this.extractSurveyQuestions(page, selector);
                return {
                    selector,
                    element,
                    questions,
                    totalQuestions: questions.length
                };
            }
        }
        
        return null;
    }

    async extractSurveyQuestions(page, containerSelector) {
        return await page.evaluate((selector) => {
            const container = document.querySelector(selector);
            if (!container) return [];
            
            const questions = [];
            const questionElements = container.querySelectorAll(
                '.question, [class*="question"], .survey-item, .form-group, fieldset'
            );
            
            questionElements.forEach(el => {
                const label = el.querySelector('label, .question-text, legend, p');
                const inputs = el.querySelectorAll('input, select, textarea');
                
                if (label || inputs.length > 0) {
                    questions.push({
                        text: label?.textContent?.trim() || '',
                        type: inputs[0]?.type || inputs[0]?.tagName?.toLowerCase() || 'unknown',
                        options: Array.from(el.querySelectorAll('option, input[type="radio"], input[type="checkbox"]'))
                            .map(opt => ({
                                value: opt.value,
                                text: opt.textContent?.trim() || opt.value,
                                element: opt.outerHTML
                            }))
                    });
                }
            });
            
            return questions;
        }, containerSelector);
    }

    async getSurveyId(page, survey) {
        return await page.evaluate(() => {
            const url = window.location.href;
            const surveyEl = document.querySelector('.survey-id, [data-survey-id], [data-id]');
            return surveyEl?.getAttribute('data-survey-id') || 
                   surveyEl?.getAttribute('data-id') || 
                   url;
        });
    }

    async completeSurvey(page, survey) {
        for (const question of survey.questions) {
            try {
                await this.answerQuestion(page, question);
                await page.waitForTimeout(500 + Math.random() * 1000);
            } catch (error) {
                logger.warn(`Failed to answer question: ${question.text}`, error);
            }
        }
        
        // Click submit/next button
        const submitted = await this.submitSurvey(page);
        
        return { success: submitted };
    }

    async answerQuestion(page, question) {
        // Determine answer based on question text
        const answer = this.determineAnswer(question);
        
        if (!answer) return;
        
        // Apply answer based on question type
        switch (question.type) {
            case 'text':
            case 'textarea':
                await this.fillTextInput(page, question, answer);
                break;
            case 'radio':
                await this.selectRadioOption(page, answer);
                break;
            case 'checkbox':
                await this.selectCheckboxOption(page, answer);
                break;
            case 'select':
            case 'select-one':
                await this.selectDropdownOption(page, question, answer);
                break;
            case 'range':
                await this.setRangeInput(page, question);
                break;
            default:
                if (question.options && question.options.length > 0) {
                    await this.selectRandomOption(page, question);
                }
        }
    }

    determineAnswer(question) {
        const text = question.text.toLowerCase();
        
        // Age questions
        if (text.includes('age') || text.includes('old')) {
            return this.defaultAnswers.age;
        }
        
        // Gender questions
        if (text.includes('gender') || text.includes('sex')) {
            return this.defaultAnswers.gender;
        }
        
        // Education questions
        if (text.includes('education') || text.includes('degree') || text.includes('school')) {
            return this.defaultAnswers.education;
        }
        
        // Income questions
        if (text.includes('income') || text.includes('salary') || text.includes('earn')) {
            return this.defaultAnswers.income;
        }
        
        // Employment questions
        if (text.includes('employment') || text.includes('job') || text.includes('work') || text.includes('occupation')) {
            return this.defaultAnswers.employment;
        }
        
        // Marital status
        if (text.includes('marital') || text.includes('married') || text.includes('relationship')) {
            return this.defaultAnswers.marital;
        }
        
        // Satisfaction/likert scale questions
        if (text.includes('satisf') || text.includes('rate') || text.includes('likely') || text.includes('recommend')) {
            return 'satisfied';
        }
        
        // Yes/No questions
        if (text.includes('?')) {
            if (text.includes('ever') || text.includes('any')) {
                return 'yes';
            }
            return 'yes'; // Default positive answer
        }
        
        return null;
    }

    async fillTextInput(page, question, answer) {
        const input = await page.$(`input[name*="${question.text.substring(0, 30)}"], textarea[name*="${question.text.substring(0, 30)}"]`);
        
        if (input) {
            await input.click();
            await input.fill(answer);
        }
    }

    async selectRadioOption(page, answer) {
        const options = await page.$$(`input[type="radio"][value*="${answer}"], label:has-text("${answer}") input[type="radio"]`);
        
        if (options.length > 0) {
            await options[0].click();
        }
    }

    async selectCheckboxOption(page, answer) {
        const options = await page.$$(`input[type="checkbox"][value*="${answer}"]`);
        
        if (options.length > 0) {
            await options[0].click();
        }
    }

    async selectDropdownOption(page, question, answer) {
        const select = await page.$('select');
        
        if (select) {
            await select.selectOption({ label: answer });
        }
    }

    async setRangeInput(page, question) {
        const range = await page.$('input[type="range"]');
        
        if (range) {
            // Set to middle-high value
            const max = await range.getAttribute('max') || 10;
            const value = Math.ceil(max * 0.7);
            await range.fill(value.toString());
        }
    }

    async selectRandomOption(page, question) {
        if (question.options && question.options.length > 0) {
            const randomOption = question.options[Math.floor(Math.random() * question.options.length)];
            
            if (randomOption.value) {
                await page.click(`[value="${randomOption.value}"]`);
            }
        }
    }

    async submitSurvey(page) {
        const submitSelectors = [
            'button[type="submit"]',
            'input[type="submit"]',
            'button:has-text("Submit")',
            'button:has-text("Next")',
            'button:has-text("Finish")',
            'button:has-text("Complete")',
            'button:has-text("Done")',
            'a:has-text("Submit")',
            '.submit-button',
            '#submit',
            '.survey-submit'
        ];
        
        for (const selector of submitSelectors) {
            const button = await page.$(selector);
            if (button) {
                await button.click();
                await page.waitForTimeout(3000);
                return true;
            }
        }
        
        return false;
    }

    async claimSurveyReward(page) {
        await page.waitForTimeout(2000);
        
        const claimSelectors = [
            'button:has-text("Claim")',
            'button:has-text("Reward")',
            'a:has-text("Claim")',
            '.claim-button',
            '.reward-button',
            '#claim-reward'
        ];
        
        for (const selector of claimSelectors) {
            const button = await page.$(selector);
            if (button) {
                await button.click();
                return true;
            }
        }
        
        return false;
    }
}

module.exports = SurveyBotPlugin;