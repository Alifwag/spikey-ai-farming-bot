import React, { useState, useEffect } from 'react';
import { useRewards } from '../hooks/useRewards';
import { formatDuration, formatNumber } from '../utils/formatters';

function RewardMonitor({ socket, botStatus }) {
    const { 
        rewards, 
        stats, 
        loading, 
        error, 
        forceClaim, 
        skipReward, 
        refreshRewards 
    } = useRewards(socket);
    
    const [filter, setFilter] = useState('all');
    const [sortBy, setSortBy] = useState('priority');
    const [selectedReward, setSelectedReward] = useState(null);
    const [showHistory, setShowHistory] = useState(false);

    const filteredRewards = rewards.filter(reward => {
        if (filter === 'all') return true;
        if (filter === 'available') return reward.isAvailable;
        if (filter === 'cooldown') return reward.status === 'cooldown';
        if (filter === 'claimed') return reward.status === 'claimed';
        if (filter === 'failed') return reward.status === 'failed';
        return true;
    });

    const sortedRewards = [...filteredRewards].sort((a, b) => {
        switch (sortBy) {
            case 'priority':
                return b.priority - a.priority;
            case 'amount':
                return b.amount - a.amount;
            case 'cooldown':
                return a.remainingCooldown - b.remainingCooldown;
            case 'recent':
                return new Date(b.updatedAt) - new Date(a.updatedAt);
            default:
                return 0;
        }
    });

    const getStatusBadge = (status) => {
        switch (status) {
            case 'claimed':
                return 'cyber-badge-success';
            case 'pending':
                return 'cyber-badge-info';
            case 'failed':
                return 'cyber-badge-danger';
            case 'cooldown':
                return 'cyber-badge-warning';
            default:
                return 'cyber-badge';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'claimed': return '✅';
            case 'pending': return '⏳';
            case 'failed': return '❌';
            case 'cooldown': return '⏰';
            default: return '📋';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-cyan text-glow-cyan">
                    🎁 Reward Monitor
                </h2>
                <div className="flex items-center space-x-3">
                    <button
                        onClick={refreshRewards}
                        className="cyber-button text-sm"
                        disabled={loading}
                    >
                        🔄 Refresh
                    </button>
                    <button
                        onClick={() => setShowHistory(!showHistory)}
                        className="cyber-button text-sm"
                    >
                        {showHistory ? '📊 Live View' : '📜 History'}
                    </button>
                </div>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="cyber-card">
                    <div className="text-3xl mb-2">🎁</div>
                    <div className="text-gray-400 text-sm">Total Rewards</div>
                    <div className="text-2xl font-bold text-white">{stats.total}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">✅</div>
                    <div className="text-gray-400 text-sm">Claimed</div>
                    <div className="text-2xl font-bold text-green-400">{stats.claimed}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">💰</div>
                    <div className="text-gray-400 text-sm">Total Value</div>
                    <div className="text-2xl font-bold text-purple-400">${stats.totalValue?.toFixed(2)}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">⏰</div>
                    <div className="text-gray-400 text-sm">In Cooldown</div>
                    <div className="text-2xl font-bold text-yellow-400">{stats.cooldown}</div>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-4">
                <div className="flex space-x-2">
                    {['all', 'available', 'cooldown', 'claimed', 'failed'].map(f => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-3 py-1 rounded-lg text-sm capitalize ${
                                filter === f 
                                    ? 'bg-cyber-cyan text-white' 
                                    : 'bg-cyber-darker text-gray-400 hover:text-white'
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>
                
                <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="cyber-input w-40 text-sm"
                >
                    <option value="priority">Sort by Priority</option>
                    <option value="amount">Sort by Amount</option>
                    <option value="cooldown">Sort by Cooldown</option>
                    <option value="recent">Sort by Recent</option>
                </select>
                
                <span className="text-gray-400 text-sm">
                    {sortedRewards.length} rewards found
                </span>
            </div>

            {/* Rewards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedRewards.map((reward) => (
                    <div
                        key={reward.id}
                        className={`glass-panel p-4 cursor-pointer transition-all ${
                            selectedReward === reward.id 
                                ? 'border-cyber-cyan shadow-neon-cyan' 
                                : 'hover:border-gray-600'
                        } ${reward.isAvailable ? 'animate-pulse-border' : ''}`}
                        onClick={() => setSelectedReward(reward.id === selectedReward ? null : reward.id)}
                    >
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center space-x-2">
                                <span>{getStatusIcon(reward.status)}</span>
                                <span className="text-white font-medium truncate">
                                    {reward.rewardName || reward.rewardType}
                                </span>
                            </div>
                            <span className={getStatusBadge(reward.status)}>
                                {reward.status}
                            </span>
                        </div>
                        
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-400">Amount:</span>
                                <span className="text-purple-400 font-bold">
                                    ${reward.amount?.toFixed(4) || '0.00'}
                                </span>
                            </div>
                            
                            {reward.status === 'cooldown' && (
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Remaining:</span>
                                    <span className="text-yellow-400">
                                        {formatDuration(reward.remainingCooldown * 1000)}
                                    </span>
                                </div>
                            )}
                            
                            {reward.challengeType && (
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Challenge:</span>
                                    <span className="text-cyber-cyan">{reward.challengeType}</span>
                                </div>
                            )}
                            
                            <div className="flex justify-between">
                                <span className="text-gray-400">Priority:</span>
                                <span className="text-white">{reward.priority}</span>
                            </div>
                        </div>

                        {/* Expanded Details */}
                        {selectedReward === reward.id && (
                            <div className="mt-4 pt-4 border-t border-gray-700 space-y-3">
                                <div className="flex justify-between text-xs">
                                    <span className="text-gray-500">URL:</span>
                                    <span className="text-gray-400 truncate ml-2">{reward.rewardUrl}</span>
                                </div>
                                
                                {reward.retryCount > 0 && (
                                    <div className="flex justify-between text-xs">
                                        <span className="text-gray-500">Retries:</span>
                                        <span className="text-yellow-400">
                                            {reward.retryCount}/{reward.maxRetries}
                                        </span>
                                    </div>
                                )}
                                
                                {reward.errorMessage && (
                                    <div className="text-xs text-red-400 bg-red-900/20 p-2 rounded">
                                        {reward.errorMessage}
                                    </div>
                                )}
                                
                                <div className="flex space-x-2">
                                    {reward.isAvailable && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                forceClaim(reward.id);
                                            }}
                                            className="cyber-button-success flex-1 text-sm"
                                        >
                                            🎁 Claim Now
                                        </button>
                                    )}
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            skipReward(reward.id);
                                        }}
                                        className="cyber-button flex-1 text-sm"
                                    >
                                        ⏭ Skip
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {sortedRewards.length === 0 && (
                <div className="glass-panel p-12 text-center">
                    <span className="text-6xl block mb-4">🎁</span>
                    <p className="text-gray-400 text-lg">No rewards found</p>
                    <p className="text-gray-500 mt-2">
                        {filter !== 'all' ? 'Try changing the filter' : 'Add rewards to get started'}
                    </p>
                </div>
            )}

            {/* Reward History */}
            {showHistory && (
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">
                        📜 Recent Reward History
                    </h3>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                        {stats.recentHistory?.map((entry, index) => (
                            <div 
                                key={index}
                                className="flex items-center justify-between bg-cyber-dark rounded-lg p-3"
                            >
                                <div className="flex items-center space-x-3">
                                    <span>{getStatusIcon(entry.action)}</span>
                                    <div>
                                        <p className="text-white text-sm">
                                            {entry.action === 'claim' ? 'Claimed' : 
                                             entry.action === 'fail' ? 'Failed' : 
                                             entry.action}
                                        </p>
                                        <p className="text-gray-500 text-xs">
                                            {new Date(entry.created_at).toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                                <span className={`font-medium ${
                                    entry.action === 'claim' ? 'text-green-400' : 'text-red-400'
                                }`}>
                                    ${entry.amount?.toFixed(4) || '0.00'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default RewardMonitor;