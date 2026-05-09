import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../utils/api';
import { formatConfidence, formatResponseTime } from '../utils/formatters';

function ChallengeMonitor({ socket, botStatus }) {
    const [challenges, setChallenges] = useState([]);
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState({
        total: 0,
        solved: 0,
        failed: 0,
        skipped: 0,
        avgConfidence: 0,
        avgTime: 0,
        totalTokens: 0
    });
    const [filter, setFilter] = useState('all');
    const [selectedChallenge, setSelectedChallenge] = useState(null);

    useEffect(() => {
        loadChallenges();
        
        if (socket) {
            socket.on('challenge:new', handleChallengeNew);
            socket.on('challenge:solved', handleChallengeSolved);
            socket.on('challenge:failed', handleChallengeFailed);
            socket.on('challenge:stats', setStats);
            
            return () => {
                socket.off('challenge:new');
                socket.off('challenge:solved');
                socket.off('challenge:failed');
                socket.off('challenge:stats');
            };
        }
    }, [socket]);

    const loadChallenges = async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/challenges', {
                params: { limit: 50 }
            });
            setChallenges(response.data.challenges || []);
            setStats(response.data.stats || {});
        } catch (error) {
            console.error('Failed to load challenges:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleChallengeNew = (challenge) => {
        setChallenges(prev => [challenge, ...prev].slice(0, 50));
    };

    const handleChallengeSolved = (data) => {
        setChallenges(prev => prev.map(c => 
            c.id === data.id ? { ...c, ...data, status: 'solved' } : c
        ));
    };

    const handleChallengeFailed = (data) => {
        setChallenges(prev => prev.map(c => 
            c.id === data.id ? { ...c, ...data, status: 'failed' } : c
        ));
    };

    const filteredChallenges = challenges.filter(c => {
        if (filter === 'all') return true;
        return c.status === filter;
    });

    const getStatusBadge = (status) => {
        switch (status) {
            case 'solved': return 'cyber-badge-success';
            case 'solving': return 'cyber-badge-info';
            case 'pending': return 'cyber-badge-warning';
            case 'failed': return 'cyber-badge-danger';
            case 'skipped': return 'cyber-badge';
            default: return 'cyber-badge';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'solved': return '✅';
            case 'solving': return '🔄';
            case 'pending': return '⏳';
            case 'failed': return '❌';
            case 'skipped': return '⏭️';
            default: return '❓';
        }
    };

    const getChallengeIcon = (type) => {
        switch (type) {
            case 'captcha': return '🤖';
            case 'visual': return '👁️';
            case 'text': return '📝';
            case 'math': return '🔢';
            case 'select': return '📋';
            case 'quiz': return '❓';
            case 'survey': return '📊';
            default: return '🧩';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-purple text-glow-purple">
                    🧩 Challenge Monitor
                </h2>
                <button
                    onClick={loadChallenges}
                    className="cyber-button text-sm"
                    disabled={loading}
                >
                    🔄 Refresh
                </button>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="cyber-card">
                    <div className="text-3xl mb-2">🧩</div>
                    <div className="text-gray-400 text-sm">Total Challenges</div>
                    <div className="text-2xl font-bold text-white">{stats.total}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">✅</div>
                    <div className="text-gray-400 text-sm">Solved</div>
                    <div className="text-2xl font-bold text-green-400">{stats.solved}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">🎯</div>
                    <div className="text-gray-400 text-sm">Avg Confidence</div>
                    <div className="text-2xl font-bold text-purple-400">
                        {(stats.avgConfidence * 100).toFixed(0)}%
                    </div>
                </div>
                <div className="cyber-card">
                    <div className="text-3xl mb-2">⚡</div>
                    <div className="text-gray-400 text-sm">Avg Time</div>
                    <div className="text-2xl font-bold text-cyber-cyan">
                        {formatResponseTime(stats.avgTime)}
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="flex space-x-2">
                {['all', 'solved', 'failed', 'pending', 'solving', 'skipped'].map(f => (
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

            {/* Challenge List */}
            <div className="space-y-3">
                {filteredChallenges.map((challenge) => (
                    <div
                        key={challenge.id}
                        className={`glass-panel p-4 cursor-pointer transition-all ${
                            selectedChallenge === challenge.id
                                ? 'border-cyber-cyan shadow-neon-cyan'
                                : 'hover:border-gray-600'
                        }`}
                        onClick={() => setSelectedChallenge(
                            selectedChallenge === challenge.id ? null : challenge.id
                        )}
                    >
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-3">
                                <span className="text-2xl">{getChallengeIcon(challenge.challenge_type)}</span>
                                <div>
                                    <h4 className="text-white font-medium capitalize">
                                        {challenge.challenge_type} Challenge
                                    </h4>
                                    <p className="text-gray-500 text-xs">
                                        {new Date(challenge.created_at).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center space-x-3">
                                <span className={getStatusBadge(challenge.status)}>
                                    {getStatusIcon(challenge.status)} {challenge.status}
                                </span>
                            </div>
                        </div>

                        {/* Progress bar for solving */}
                        {challenge.status === 'solving' && (
                            <div className="mt-2">
                                <div className="w-full h-1.5 bg-cyber-dark rounded-full overflow-hidden">
                                    <div className="h-full bg-gradient-to-r from-cyber-cyan to-cyber-purple rounded-full animate-pulse w-2/3"></div>
                                </div>
                                <p className="text-xs text-cyber-cyan mt-1">AI is solving...</p>
                            </div>
                        )}

                        {/* Expanded Details */}
                        {selectedChallenge === challenge.id && (
                            <div className="mt-4 pt-4 border-t border-gray-700 space-y-3">
                                <div className="grid grid-cols-2 gap-3 text-sm">
                                    <div>
                                        <span className="text-gray-500">AI Model:</span>
                                        <span className="text-cyber-cyan ml-2">{challenge.ai_model || 'N/A'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Confidence:</span>
                                        <span className={formatConfidence(challenge.confidence).color + ' ml-2'}>
                                            {formatConfidence(challenge.confidence).text}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Time Taken:</span>
                                        <span className="text-purple-400 ml-2">
                                            {formatResponseTime(challenge.time_taken_ms)}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Tokens Used:</span>
                                        <span className="text-yellow-400 ml-2">
                                            {challenge.tokens_used?.toLocaleString() || '0'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Retries:</span>
                                        <span className="text-orange-400 ml-2">{challenge.retry_count || 0}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Account:</span>
                                        <span className="text-white ml-2">{challenge.account_id || 'N/A'}</span>
                                    </div>
                                </div>

                                {challenge.solution && (
                                    <div>
                                        <span className="text-gray-500 text-sm">Solution:</span>
                                        <div className="bg-cyber-dark rounded-lg p-3 mt-1">
                                            <code className="text-green-400 text-sm">{challenge.solution}</code>
                                        </div>
                                    </div>
                                )}

                                {challenge.error_message && (
                                    <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-3">
                                        <span className="text-red-400 text-sm">{challenge.error_message}</span>
                                    </div>
                                )}

                                {challenge.screenshot_path && (
                                    <div>
                                        <span className="text-gray-500 text-sm">Screenshot:</span>
                                        <img
                                            src={challenge.screenshot_path}
                                            alt="Challenge screenshot"
                                            className="mt-2 rounded-lg border border-gray-700 max-h-48"
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ))}

                {filteredChallenges.length === 0 && (
                    <div className="glass-panel p-12 text-center">
                        <span className="text-6xl block mb-4">🧩</span>
                        <p className="text-gray-400 text-lg">No challenges found</p>
                        <p className="text-gray-500 mt-2">
                            Challenges will appear here as the bot encounters them
                        </p>
                    </div>
                )}
            </div>

            {/* Challenge Type Distribution */}
            {stats.total > 0 && (
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">📊 Challenge Distribution</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {Object.entries(stats.byType || {}).map(([type, count]) => (
                            <div key={type} className="bg-cyber-dark rounded-lg p-4 text-center">
                                <span className="text-2xl">{getChallengeIcon(type)}</span>
                                <p className="text-white font-medium mt-1 capitalize">{type}</p>
                                <p className="text-2xl font-bold text-cyber-cyan">{count}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default ChallengeMonitor;