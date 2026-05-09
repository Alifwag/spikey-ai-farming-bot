import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../utils/api';

function LogViewer({ socket, botStatus }) {
    const [logs, setLogs] = useState([]);
    const [filteredLogs, setFilteredLogs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [autoScroll, setAutoScroll] = useState(true);
    const [filters, setFilters] = useState({
        level: 'all',
        category: 'all',
        search: '',
        accountId: null
    });
    const [showFilters, setShowFilters] = useState(true);
    const [paused, setPaused] = useState(false);
    const logContainerRef = useRef(null);
    const [stats, setStats] = useState({
        total: 0,
        errors: 0,
        warnings: 0,
        infos: 0
    });

    useEffect(() => {
        loadLogs();
        
        if (socket && !paused) {
            socket.on('log:new', handleNewLog);
            socket.on('log:batch', handleLogBatch);
            
            return () => {
                socket.off('log:new');
                socket.off('log:batch');
            };
    }
    }, [socket, paused]);

    useEffect(() => {
        if (autoScroll && logContainerRef.current) {
            logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
        }
    }, [filteredLogs]);

    useEffect(() => {
        applyFilters();
    }, [logs, filters]);

    const loadLogs = async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/logs', {
                params: { limit: 500 }
            });
            const logData = response.data || [];
            setLogs(logData);
            updateStats(logData);
        } catch (error) {
            console.error('Failed to load logs:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleNewLog = (log) => {
        setLogs(prev => [log, ...prev].slice(0, 1000));
        updateStats([log]);
    };

    const handleLogBatch = (newLogs) => {
        setLogs(prev => [...newLogs, ...prev].slice(0, 1000));
        updateStats(newLogs);
    };

    const updateStats = (newLogs) => {
        setStats(prev => {
            const updated = { ...prev };
            newLogs.forEach(log => {
                updated.total++;
                if (log.level === 'error') updated.errors++;
                else if (log.level === 'warn') updated.warnings++;
                else updated.infos++;
            });
            return updated;
        });
    };

    const applyFilters = () => {
        let filtered = [...logs];
        
        if (filters.level !== 'all') {
            filtered = filtered.filter(log => log.level === filters.level);
        }
        
        if (filters.category !== 'all') {
            filtered = filtered.filter(log => log.category === filters.category);
        }
        
        if (filters.accountId) {
            filtered = filtered.filter(log => log.account_id === filters.accountId);
        }
        
        if (filters.search) {
            const search = filters.search.toLowerCase();
            filtered = filtered.filter(log => 
                log.message?.toLowerCase().includes(search) ||
                log.category?.toLowerCase().includes(search)
            );
        }
        
        setFilteredLogs(filtered);
    };

    const clearLogs = async () => {
        try {
            await api.delete('/api/logs');
            setLogs([]);
            setFilteredLogs([]);
            setStats({ total: 0, errors: 0, warnings: 0, infos: 0 });
        } catch (error) {
            console.error('Failed to clear logs:', error);
        }
    };

    const exportLogs = () => {
        const logText = filteredLogs.map(log => 
            `[${log.created_at}] [${log.level.toUpperCase()}] ${log.message}`
        ).join('\n');
        
        const blob = new Blob([logText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `spikey-logs-${new Date().toISOString().split('T')[0]}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const getLevelColor = (level) => {
        switch (level) {
            case 'error': return 'text-red-400';
            case 'warn': return 'text-yellow-400';
            case 'info': return 'text-cyber-cyan';
            case 'debug': return 'text-gray-400';
            case 'verbose': return 'text-gray-500';
            default: return 'text-gray-400';
        }
    };

    const getLevelIcon = (level) => {
        switch (level) {
            case 'error': return '🔴';
            case 'warn': return '🟡';
            case 'info': return '🔵';
            case 'debug': return '⚪';
            case 'verbose': return '⚫';
            default: return '📝';
        }
    };

    const getLevelBg = (level) => {
        switch (level) {
            case 'error': return 'bg-red-900/20';
            case 'warn': return 'bg-yellow-900/20';
            case 'info': return 'bg-cyan-900/20';
            default: return '';
        }
    };

    const categories = [...new Set(logs.map(log => log.category).filter(Boolean))];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-cyan text-glow-cyan">
                    📝 System Logs
                </h2>
                <div className="flex items-center space-x-3">
                    <button
                        onClick={() => setPaused(!paused)}
                        className={`px-3 py-1 rounded-lg text-sm ${
                            paused ? 'bg-yellow-900 text-yellow-400' : 'bg-green-900 text-green-400'
                        }`}
                    >
                        {paused ? '⏸ Paused' : '▶️ Live'}
                    </button>
                    <button
                        onClick={() => setAutoScroll(!autoScroll)}
                        className={`px-3 py-1 rounded-lg text-sm ${
                            autoScroll ? 'bg-cyber-cyan/20 text-cyber-cyan' : 'bg-gray-800 text-gray-400'
                        }`}
                    >
                        {autoScroll ? '📜 Auto-scroll' : '📄 Manual'}
                    </button>
                    <button onClick={exportLogs} className="cyber-button text-sm">
                        📥 Export
                    </button>
                    <button onClick={clearLogs} className="cyber-button-danger text-sm">
                        🗑️ Clear
                    </button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="cyber-card py-3 px-4">
                    <div className="text-xs text-gray-400">Total</div>
                    <div className="text-xl font-bold text-white">{stats.total}</div>
                </div>
                <div className="cyber-card py-3 px-4 border-red-500/30">
                    <div className="text-xs text-gray-400">Errors</div>
                    <div className="text-xl font-bold text-red-400">{stats.errors}</div>
                </div>
                <div className="cyber-card py-3 px-4 border-yellow-500/30">
                    <div className="text-xs text-gray-400">Warnings</div>
                    <div className="text-xl font-bold text-yellow-400">{stats.warnings}</div>
                </div>
                <div className="cyber-card py-3 px-4 border-cyan-500/30">
                    <div className="text-xs text-gray-400">Info</div>
                    <div className="text-xl font-bold text-cyber-cyan">{stats.infos}</div>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
                <button
                    onClick={() => setShowFilters(!showFilters)}
                    className="cyber-button text-sm"
                >
                    {showFilters ? '🔽 Hide Filters' : '🔼 Show Filters'}
                </button>
                
                {showFilters && (
                    <>
                        <select
                            value={filters.level}
                            onChange={(e) => setFilters({ ...filters, level: e.target.value })}
                            className="cyber-input w-32 text-sm"
                        >
                            <option value="all">All Levels</option>
                            <option value="error">Error</option>
                            <option value="warn">Warning</option>
                            <option value="info">Info</option>
                            <option value="debug">Debug</option>
                            <option value="verbose">Verbose</option>
                        </select>
                        
                        <select
                            value={filters.category}
                            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                            className="cyber-input w-40 text-sm"
                        >
                            <option value="all">All Categories</option>
                            {categories.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                        
                        <input
                            type="text"
                            value={filters.search}
                            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                            className="cyber-input w-48 text-sm"
                            placeholder="Search logs..."
                        />
                        
                        <span className="text-gray-400 text-sm">
                            {filteredLogs.length} logs
                        </span>
                    </>
                )}
            </div>

            {/* Log List */}
            <div
                ref={logContainerRef}
                className="glass-panel overflow-hidden"
                style={{ maxHeight: '500px' }}
            >
                <div className="overflow-y-auto" style={{ maxHeight: '500px' }}>
                    {filteredLogs.map((log, index) => (
                        <div
                            key={log.id || index}
                            className={`px-4 py-2 border-b border-gray-800/50 font-mono text-xs hover:bg-cyber-dark/50 transition-colors ${getLevelBg(log.level)}`}
                        >
                            <div className="flex items-start space-x-3">
                                <span className="text-gray-600 flex-shrink-0 w-20">
                                    {new Date(log.created_at).toLocaleTimeString()}
                                </span>
                                <span className="flex-shrink-0">{getLevelIcon(log.level)}</span>
                                <span className={`flex-shrink-0 w-12 ${getLevelColor(log.level)} font-medium`}>
                                    {log.level?.toUpperCase()}
                                </span>
                                {log.category && (
                                    <span className="flex-shrink-0 text-purple-400 bg-purple-900/20 px-1.5 py-0.5 rounded text-xs">
                                        {log.category}
                                    </span>
                                )}
                                <span className="text-gray-300 flex-1 break-all">
                                    {log.message}
                                </span>
                                {log.account_id && (
                                    <span className="flex-shrink-0 text-gray-500">
                                        Acc:{log.account_id}
                                    </span>
                                )}
                            </div>
                            {log.metadata && (
                                <div className="mt-1 ml-32 text-gray-600">
                                    {typeof log.metadata === 'object'
                                        ? JSON.stringify(log.metadata).substring(0, 200)
                                        : log.metadata}
                                </div>
                            )}
                        </div>
                    ))}
                    
                    {filteredLogs.length === 0 && (
                        <div className="p-12 text-center">
                            <span className="text-4xl block mb-2">📝</span>
                            <p className="text-gray-400">No logs to display</p>
                            <p className="text-gray-500 text-sm mt-1">
                                {logs.length > 0 ? 'Try adjusting filters' : 'Waiting for activity...'}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default LogViewer;