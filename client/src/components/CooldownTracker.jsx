import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';
import { formatCooldown, formatDuration } from '../utils/formatters';

function CooldownTracker({ socket, botStatus }) {
    const [cooldowns, setCooldowns] = useState([]);
    const [activeTimers, setActiveTimers] = useState(new Map());
    const [stats, setStats] = useState({
        total: 0,
        active: 0,
        expiringSoon: 0,
        averageCooldown: 0
    });
    const [loading, setLoading] = useState(false);
    const [sortBy, setSortBy] = useState('remaining');
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        loadCooldowns();
        
        if (socket) {
            socket.on('cooldown:update', handleCooldownUpdate);
            socket.on('cooldown:complete', handleCooldownComplete);
            socket.on('cooldown:start', handleCooldownStart);
            
            return () => {
                socket.off('cooldown:update');
                socket.off('cooldown:complete');
                socket.off('cooldown:start');
            };
        }
    }, [socket]);

    useEffect(() => {
        // Update timers every second
        const interval = setInterval(() => {
            updateTimers();
        }, 1000);

        return () => clearInterval(interval);
    }, [cooldowns]);

    const loadCooldowns = async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/rewards/cooldowns');
            const data = response.data || [];
            setCooldowns(data.cooldowns || []);
            setStats(data.stats || {});
            
            // Initialize timers
            const timers = new Map();
            (data.cooldowns || []).forEach(cd => {
                if (cd.remainingSeconds > 0) {
                    timers.set(cd.id, cd.remainingSeconds);
                }
            });
            setActiveTimers(timers);
        } catch (error) {
            console.error('Failed to load cooldowns:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCooldownUpdate = (data) => {
        setCooldowns(prev => {
            const index = prev.findIndex(c => c.id === data.rewardId);
            if (index >= 0) {
                const updated = [...prev];
                updated[index] = { ...updated[index], ...data, remainingSeconds: data.remainingTime };
                return updated;
            }
            return [{ id: data.rewardId, ...data, remainingSeconds: data.remainingTime }, ...prev];
        });
        
        if (data.remainingTime > 0) {
            setActiveTimers(prev => new Map(prev).set(data.rewardId, data.remainingTime));
        }
    };

    const handleCooldownComplete = (data) => {
        setCooldowns(prev => prev.filter(c => c.id !== data.rewardId));
        setActiveTimers(prev => {
            const updated = new Map(prev);
            updated.delete(data.rewardId);
            return updated;
        });
        
        // Play notification sound
        playNotificationSound();
    };

    const handleCooldownStart = (data) => {
        setCooldowns(prev => [data, ...prev]);
        setActiveTimers(prev => new Map(prev).set(data.id, data.cooldownSeconds));
    };

    const updateTimers = () => {
        setActiveTimers(prev => {
            const updated = new Map(prev);
            let changed = false;
            
            for (const [id, seconds] of updated) {
                if (seconds > 0) {
                    updated.set(id, seconds - 1);
                    changed = true;
                } else {
                    updated.delete(id);
                    changed = true;
                    
                    // Emit completion
                    if (socket) {
                        socket.emit('cooldown:complete', { rewardId: id });
                    }
                }
            }
            
            return changed ? updated : prev;
        });
        
        // Update display values
        setCooldowns(prev => prev.map(cd => ({
            ...cd,
            remainingSeconds: activeTimers.get(cd.id) || cd.remainingSeconds
        })));
    };

    const playNotificationSound = () => {
        try {
            const audio = new Audio('/sounds/cooldown-complete.mp3');
            audio.volume = 0.5;
            audio.play().catch(() => {});
        } catch (error) {
            // Silently fail if sound can't play
        }
    };

    const getFilteredCooldowns = () => {
        let filtered = [...cooldowns];
        
        switch (filter) {
            case 'active':
                filtered = filtered.filter(c => c.remainingSeconds > 0);
                break;
            case 'expiring':
                filtered = filtered.filter(c => c.remainingSeconds > 0 && c.remainingSeconds < 300);
                break;
            case 'completed':
                filtered = filtered.filter(c => c.remainingSeconds <= 0);
                break;
            case 'long':
                filtered = filtered.filter(c => c.remainingSeconds > 3600);
                break;
        }
        
        // Sort
        switch (sortBy) {
            case 'remaining':
                filtered.sort((a, b) => (a.remainingSeconds || 0) - (b.remainingSeconds || 0));
                break;
            case 'duration':
                filtered.sort((a, b) => (b.cooldownSeconds || 0) - (a.cooldownSeconds || 0));
                break;
            case 'reward':
                filtered.sort((a, b) => (b.amount || 0) - (a.amount || 0));
                break;
            case 'name':
                filtered.sort((a, b) => (a.rewardName || '').localeCompare(b.rewardName || ''));
                break;
        }
        
        return filtered;
    };

    const getProgressColor = (remaining, total) => {
        const percent = remaining / total;
        if (percent < 0.1) return 'bg-green-500';
        if (percent < 0.25) return 'bg-green-400';
        if (percent < 0.5) return 'bg-yellow-400';
        if (percent < 0.75) return 'bg-orange-400';
        return 'bg-red-400';
    };

    const getStatusColor = (seconds) => {
        if (seconds <= 0) return 'text-green-400';
        if (seconds < 60) return 'text-green-400 animate-pulse';
        if (seconds < 300) return 'text-yellow-400';
        if (seconds < 3600) return 'text-orange-400';
        return 'text-red-400';
    };

    const filteredCooldowns = getFilteredCooldowns();

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-yellow text-glow-purple">
                    ⏰ Cooldown Tracker
                </h2>
                <div className="flex items-center space-x-3">
                    <button
                        onClick={loadCooldowns}
                        className="cyber-button text-sm"
                        disabled={loading}
                    >
                        🔄 Refresh
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="cyber-card">
                    <div className="text-3xl mb-2">⏰</div>
                    <div className="text-gray-400 text-sm">Total Cooldowns</div>
                    <div className="text-2xl font-bold text-white">{stats.total}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">🔄</div>
                    <div className="text-gray-400 text-sm">Active</div>
                    <div className="text-2xl font-bold text-yellow-400">{stats.active}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">⚡</div>
                    <div className="text-gray-400 text-sm">Expiring Soon</div>
                    <div className="text-2xl font-bold text-orange-400">{stats.expiringSoon}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">📊</div>
                    <div className="text-gray-400 text-sm">Avg Cooldown</div>
                    <div className="text-2xl font-bold text-purple-400">
                        {formatDuration(stats.averageCooldown * 1000)}
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-4">
                <div className="flex space-x-2">
                    {[
                        { key: 'all', label: 'All' },
                        { key: 'active', label: 'Active' },
                        { key: 'expiring', label: 'Expiring Soon' },
                        { key: 'long', label: 'Long Wait' },
                        { key: 'completed', label: 'Ready' }
                    ].map(f => (
                        <button
                            key={f.key}
                            onClick={() => setFilter(f.key)}
                            className={`px-3 py-1 rounded-lg text-sm ${
                                filter === f.key
                                    ? 'bg-cyber-yellow text-black font-medium'
                                    : 'bg-cyber-darker text-gray-400 hover:text-white'
                            }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
                
                <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="cyber-input w-40 text-sm"
                >
                    <option value="remaining">Sort by Remaining</option>
                    <option value="duration">Sort by Duration</option>
                    <option value="reward">Sort by Reward</option>
                    <option value="name">Sort by Name</option>
                </select>
                
                <span className="text-gray-400 text-sm">
                    {filteredCooldowns.length} cooldowns
                </span>
            </div>

            {/* Cooldown List */}
            <div className="space-y-4">
                {filteredCooldowns.map((cooldown) => {
                    const remaining = cooldown.remainingSeconds || 0;
                    const total = cooldown.cooldownSeconds || 1;
                    const progress = total > 0 ? ((total - remaining) / total) * 100 : 100;
                    const isExpiring = remaining > 0 && remaining < 60;
                    
                    return (
                        <div
                            key={cooldown.id}
                            className={`glass-panel p-4 transition-all ${
                                remaining <= 0
                                    ? 'border-green-500/30 animate-pulse-border'
                                    : isExpiring
                                    ? 'border-yellow-500/30 animate-pulse-border'
                                    : ''
                            }`}
                        >
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center space-x-3">
                                    <span className="text-2xl">
                                        {remaining <= 0 ? '✅' : isExpiring ? '⚡' : '⏰'}
                                    </span>
                                    <div>
                                        <h3 className="text-white font-medium">
                                            {cooldown.rewardName || cooldown.rewardType || 'Unknown Reward'}
                                        </h3>
                                        <p className="text-gray-500 text-xs">
                                            Account: {cooldown.accountId || 'N/A'}
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className={`text-lg font-bold font-mono ${getStatusColor(remaining)}`}>
                                        {remaining <= 0 ? 'READY' : formatCooldown(remaining)}
                                    </div>
                                    <p className="text-gray-500 text-xs">
                                        Total: {formatDuration(total * 1000)}
                                    </p>
                                </div>
                            </div>

                            {/* Progress Bar */}
                            <div className="relative h-3 bg-cyber-dark rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-1000 ${
                                        remaining <= 0
                                            ? 'bg-gradient-to-r from-green-500 to-green-400 animate-pulse'
                                            : getProgressColor(remaining, total)
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                                >
                                    {progress > 20 && (
                                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer"></div>
                                    )}
                                </div>
                            </div>

                            {/* Details */}
                            <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                                <div>
                                    <span className="text-gray-500">Started:</span>
                                    <span className="text-gray-400 ml-1">
                                        {cooldown.startedAt ? new Date(cooldown.startedAt).toLocaleTimeString() : 'N/A'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Ends:</span>
                                    <span className="text-gray-400 ml-1">
                                        {cooldown.endsAt ? new Date(cooldown.endsAt).toLocaleTimeString() : 'N/A'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Reward:</span>
                                    <span className="text-purple-400 ml-1">
                                        ${cooldown.amount?.toFixed(4) || '0.00'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Status:</span>
                                    <span className={remaining <= 0 ? 'text-green-400 ml-1' : 'text-yellow-400 ml-1'}>
                                        {remaining <= 0 ? 'Ready to Claim' : 'Cooling Down'}
                                    </span>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            {remaining <= 0 && (
                                <div className="mt-3 flex space-x-2">
                                    <button
                                        onClick={() => {
                                            if (socket) {
                                                socket.emit('reward:forceClaim', {
                                                    rewardId: cooldown.rewardId || cooldown.id
                                                });
                                            }
                                        }}
                                        className="cyber-button-success flex-1 text-sm"
                                    >
                                        🎁 Claim Now
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}

                {filteredCooldowns.length === 0 && (
                    <div className="glass-panel p-12 text-center">
                        <span className="text-6xl block mb-4">⏰</span>
                        <p className="text-gray-400 text-lg">No cooldowns found</p>
                        <p className="text-gray-500 mt-2">
                            {filter !== 'all' ? 'Try changing the filter' : 'All rewards are ready to claim!'}
                        </p>
                    </div>
                )}
            </div>

            {/* Legend */}
            <div className="glass-panel p-4">
                <h4 className="text-sm font-semibold text-gray-400 mb-3">Status Legend</h4>
                <div className="flex flex-wrap gap-4 text-xs">
                    <div className="flex items-center space-x-2">
                        <span className="w-3 h-3 rounded-full bg-red-400"></span>
                        <span className="text-gray-400">1h+ remaining</span>
                    </div>
                    <div className="flex items-center space-x-2">
                        <span className="w-3 h-3 rounded-full bg-orange-400"></span>
                        <span className="text-gray-400">30m-1h</span>
                    </div>
                    <div className="flex items-center space-x-2">
                        <span className="w-3 h-3 rounded-full bg-yellow-400"></span>
                        <span className="text-gray-400">5m-30m</span>
                    </div>
                    <div className="flex items-center space-x-2">
                        <span className="w-3 h-3 rounded-full bg-green-400 animate-pulse"></span>
                        <span className="text-gray-400">Under 5m</span>
                    </div>
                    <div className="flex items-center space-x-2">
                        <span className="w-3 h-3 rounded-full bg-green-500"></span>
                        <span className="text-gray-400">Ready</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default CooldownTracker;