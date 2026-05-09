import { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';

export function useRewards(socket) {
    const [rewards, setRewards] = useState([]);
    const [stats, setStats] = useState({
        total: 0,
        claimed: 0,
        failed: 0,
        cooldown: 0,
        totalValue: 0,
        recentHistory: []
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [lastUpdate, setLastUpdate] = useState(null);

    // Load initial rewards
    useEffect(() => {
        loadRewards();
    }, []);

    // Listen for real-time updates
    useEffect(() => {
        if (socket) {
            socket.on('reward:update', handleRewardUpdate);
            socket.on('reward:claimed', handleRewardClaimed);
            socket.on('reward:failed', handleRewardFailed);
            socket.on('cooldown:update', handleCooldownUpdate);
            socket.on('stats:update', setStats);

            return () => {
                socket.off('reward:update');
                socket.off('reward:claimed');
                socket.off('reward:failed');
                socket.off('cooldown:update');
                socket.off('stats:update');
            };
        }
    }, [socket]);

    const loadRewards = async (accountId = null) => {
        setLoading(true);
        setError(null);
        
        try {
            const params = accountId ? { accountId } : {};
            const response = await api.get('/api/rewards', { params });
            
            setRewards(response.data.rewards || []);
            setStats(response.data.stats || {});
            setLastUpdate(new Date());
        } catch (err) {
            setError(err.message || 'Failed to load rewards');
            console.error('Error loading rewards:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleRewardUpdate = (data) => {
        setRewards(prev => {
            const index = prev.findIndex(r => r.id === data.id);
            if (index >= 0) {
                const updated = [...prev];
                updated[index] = { ...updated[index], ...data };
                return updated;
            }
            return [data, ...prev];
        });
        setLastUpdate(new Date());
    };

    const handleRewardClaimed = (data) => {
        setRewards(prev => prev.map(r => 
            r.id === data.rewardId 
                ? { ...r, status: 'claimed', claimedAt: data.timestamp, amount: data.amount }
                : r
        ));
    };

    const handleRewardFailed = (data) => {
        setRewards(prev => prev.map(r => 
            r.id === data.rewardId 
                ? { ...r, status: 'failed', errorMessage: data.error, retryCount: data.retryCount }
                : r
        ));
    };

    const handleCooldownUpdate = (data) => {
        setRewards(prev => prev.map(r => 
            r.id === data.rewardId 
                ? { ...r, status: 'cooldown', remainingCooldown: data.remainingTime, nextClaimTime: data.nextClaimTime }
                : r
        ));
    };

    const forceClaim = useCallback(async (rewardId) => {
        try {
            const response = await api.post('/api/rewards/claim', { rewardId, force: true });
            
            if (socket) {
                socket.emit('reward:forceClaim', { rewardId });
            }
            
            return response.data;
        } catch (err) {
            console.error('Error forcing claim:', err);
            throw err;
        }
    }, [socket]);

    const skipReward = useCallback(async (rewardId) => {
        try {
            await api.post('/api/rewards/skip', { rewardId });
            
            if (socket) {
                socket.emit('reward:skip', { rewardId });
            }
            
            setRewards(prev => prev.map(r => 
                r.id === rewardId ? { ...r, status: 'skipped' } : r
            ));
        } catch (err) {
            console.error('Error skipping reward:', err);
        }
    }, [socket]);

    const addReward = useCallback(async (rewardData) => {
        try {
            const response = await api.post('/api/rewards', rewardData);
            
            if (socket) {
                socket.emit('reward:add', rewardData);
            }
            
            await loadRewards();
            return response.data;
        } catch (err) {
            console.error('Error adding reward:', err);
            throw err;
        }
    }, [socket]);

    const removeReward = useCallback(async (rewardId) => {
        try {
            await api.delete(`/api/rewards/${rewardId}`);
            
            setRewards(prev => prev.filter(r => r.id !== rewardId));
        } catch (err) {
            console.error('Error removing reward:', err);
        }
    }, []);

    const refreshRewards = useCallback(() => {
        loadRewards();
    }, []);

    return {
        rewards,
        stats,
        loading,
        error,
        lastUpdate,
        forceClaim,
        skipReward,
        addReward,
        removeReward,
        refreshRewards,
        loadRewards
    };
}