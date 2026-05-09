import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }
});

// Request interceptor
api.interceptors.request.use(
    (config) => {
        // Add timestamp to prevent caching
        if (config.method === 'get') {
            config.params = {
                ...config.params,
                _t: Date.now()
            };
        }
        
        // Add auth token if available
        const token = localStorage.getItem('spikey_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        
        // Log requests in development
        if (import.meta.env.DEV) {
            console.log(`[API] ${config.method.toUpperCase()} ${config.url}`);
        }
        
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor
api.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        // Handle specific error cases
        if (error.response) {
            const { status, data } = error.response;
            
            switch (status) {
                case 401:
                    // Unauthorized - redirect to login
                    localStorage.removeItem('spikey_token');
                    window.location.href = '/login';
                    break;
                case 403:
                    console.error('Access forbidden');
                    break;
                case 429:
                    console.warn('Rate limit exceeded, retrying...');
                    // Retry after delay
                    return new Promise((resolve) => {
                        setTimeout(() => {
                            resolve(api.request(error.config));
                        }, 2000);
                    });
                case 500:
                    console.error('Server error:', data);
                    break;
                default:
                    console.error(`API error (${status}):`, data);
            }
        } else if (error.request) {
            // Network error
            console.error('Network error:', error.message);
        }
        
        return Promise.reject(error);
    }
);

// API methods
const apiService = {
    // Rewards
    getRewards: (params) => api.get('/rewards', { params }),
    claimReward: (rewardId) => api.post(`/rewards/${rewardId}/claim`),
    skipReward: (rewardId) => api.post(`/rewards/${rewardId}/skip`),
    addReward: (data) => api.post('/rewards', data),
    removeReward: (rewardId) => api.delete(`/rewards/${rewardId}`),
    
    // Accounts
    getAccounts: () => api.get('/accounts'),
    addAccount: (data) => api.post('/accounts', data),
    removeAccount: (accountId) => api.delete(`/accounts/${accountId}`),
    updateAccount: (accountId, data) => api.put(`/accounts/${accountId}`, data),
    
    // Bot control
    startBot: (accountId) => api.post('/bots/start', { accountId }),
    stopBot: (accountId) => api.post('/bots/stop', { accountId }),
    restartBot: (accountId) => api.post('/bots/restart', { accountId }),
    getBotStatus: () => api.get('/bots/status'),
    
    // AI
    getAIStats: () => api.get('/ai/stats'),
    clearAIMemory: () => api.post('/ai/memory/clear'),
    
    // Analytics
    getAnalytics: (params) => api.get('/analytics', { params }),
    getAnalyticsReport: () => api.get('/analytics/report'),
    
    // Config
    getConfig: () => api.get('/config'),
    updateConfig: (key, value) => api.put('/config', { key, value }),
    
    // Logs
    getLogs: (params) => api.get('/logs', { params }),
    clearLogs: () => api.delete('/logs'),
    
    // Health
    getHealth: () => api.get('/health'),
    
    // Stream
    startStream: (accountId) => api.post('/stream/start', { accountId }),
    stopStream: (accountId) => api.post('/stream/stop', { accountId }),
    getStreamFrame: (accountId) => api.get(`/stream/frame/${accountId}`)
};

export { api, apiService };