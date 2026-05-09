import { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';

export function useAnalytics(socket, accountId = null) {
    const [analytics, setAnalytics] = useState({
        today: {},
        weekly: [],
        monthly: [],
        allTime: {},
        topRewards: [],
        challengeStats: [],
        earningsByHour: [],
        successRateTrend: [],
        aiPerformance: []
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [timeRange, setTimeRange] = useState('week');

    useEffect(() => {
        loadAnalytics();
    }, [accountId, timeRange]);

    useEffect(() => {
        if (socket) {
            socket.on('analytics:update', handleAnalyticsUpdate);
            
            return () => {
                socket.off('analytics:update');
            };
        }
    }, [socket]);

    const loadAnalytics = async () => {
        setLoading(true);
        setError(null);
        
        try {
            const params = { timeRange };
            if (accountId) params.accountId = accountId;
            
            const response = await api.get('/api/analytics/dashboard', { params });
            
            setAnalytics(response.data);
        } catch (err) {
            setError(err.message || 'Failed to load analytics');
            console.error('Error loading analytics:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleAnalyticsUpdate = (data) => {
        setAnalytics(prev => ({
            ...prev,
            ...data
        }));
    };

    const getAnalyticsReport = useCallback(async () => {
        try {
            const params = {};
            if (accountId) params.accountId = accountId;
            
            const response = await api.get('/api/analytics/report', { params });
            return response.data;
        } catch (err) {
            console.error('Error getting analytics report:', err);
            throw err;
        }
    }, [accountId]);

    const refreshAnalytics = useCallback(() => {
        loadAnalytics();
    }, [accountId, timeRange]);

    return {
        analytics,
        loading,
        error,
        timeRange,
        setTimeRange,
        getAnalyticsReport,
        refreshAnalytics,
        loadAnalytics
    };
}