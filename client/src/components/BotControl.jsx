import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';

function BotControl({ socket, botStatus }) {
    const [controlState, setControlState] = useState({
        isRunning: false,
        activeAccounts: 0,
        totalSessions: 0,
        memoryUsage: 0,
        cpuUsage: 0,
        uptime: 0
    });
    const [selectedAccounts, setSelectedAccounts] = useState([]);
    const [allAccounts, setAllAccounts] = useState([]);
    const [showConfirmDialog, setShowConfirmDialog] = useState(false);
    const [pendingAction, setPendingAction] = useState(null);
    const [logs, setLogs] = useState([]);

    useEffect(() => {
        loadStatus();
        loadAccounts();
        
        if (socket) {
            socket.on('bot:status', handleStatusUpdate);
            socket.on('bot:log', handleLogUpdate);
            
            return () => {
                socket.off('bot:status');
                socket.off('bot:log');
            };
        }
    }, [socket]);

    useEffect(() => {
        const interval = setInterval(loadStatus, 5000);
        return () => clearInterval(interval);
    }, []);

    const loadStatus = async () => {
        try {
            const response = await api.get('/api/bots/status');
            setControlState(response.data || {});
        } catch (error) {
            console.error('Failed to load bot status:', error);
        }
    };

    const loadAccounts = async () => {
        try {
            const response = await api.get('/api/accounts');
            setAllAccounts(response.data || []);
        } catch (error) {
            console.error('Failed to load accounts:', error);
        }
    };

    const handleStatusUpdate = (data) => {
        setControlState(prev => ({ ...prev, ...data }));
    };

    const handleLogUpdate = (log) => {
        setLogs(prev => [log, ...prev].slice(0, 50));
    };

    const startAll = async () => {
        setPendingAction('startAll');
        setShowConfirmDialog(true);
    };

    const stopAll = async () => {
        setPendingAction('stopAll');
        setShowConfirmDialog(true);
    };

    const restartAll = async () => {
        setPendingAction('restartAll');
        setShowConfirmDialog(true);
    };

    const startSelected = async () => {
        if (selectedAccounts.length === 0) return;
        
        setPendingAction('startSelected');
        setShowConfirmDialog(true);
    };

    const confirmAction = async () => {
        setShowConfirmDialog(false);
        
        try {
            switch (pendingAction) {
                case 'startAll':
                    await api.post('/api/bots/start-all');
                    if (socket) socket.emit('bot:startAll');
                    break;
                case 'stopAll':
                    await api.post('/api/bots/stop-all');
                    if (socket) socket.emit('bot:stopAll');
                    break;
                case 'restartAll':
                    await api.post('/api/bots/restart-all');
                    if (socket) socket.emit('bot:restartAll');
                    break;
                case 'startSelected':
                    for (const accountId of selectedAccounts) {
                        await api.post('/api/bots/start', { accountId });
                        if (socket) socket.emit('bot:start', { accountId });
                    }
                    setSelectedAccounts([]);
                    break;
            }
            
            loadStatus();
        } catch (error) {
            console.error('Failed to execute action:', error);
        }
        
        setPendingAction(null);
    };

    const getActionDescription = () => {
        switch (pendingAction) {
            case 'startAll': return 'start all bots';
            case 'stopAll': return 'stop all bots';
            case 'restartAll': return 'restart all bots';
            case 'startSelected': return `start ${selectedAccounts.length} selected bot(s)`;
            default: return '';
        }
    };

    const toggleAccountSelection = (accountId) => {
        setSelectedAccounts(prev => 
            prev.includes(accountId)
                ? prev.filter(id => id !== accountId)
                : [...prev, accountId]
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-green text-glow-cyan">
                    🎮 Bot Control Panel
                </h2>
                <div className="flex items-center space-x-2">
                    <span className={`w-3 h-3 rounded-full ${controlState.isRunning ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></span>
                    <span className={`text-sm ${controlState.isRunning ? 'text-green-400' : 'text-red-400'}`}>
                        {controlState.isRunning ? 'Running' : 'Stopped'}
                    </span>
                </div>
            </div>

            {/* System Status */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">Active Accounts</div>
                    <div className="text-2xl font-bold text-cyber-cyan">{controlState.activeAccounts}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">Total Sessions</div>
                    <div className="text-2xl font-bold text-purple-400">{controlState.totalSessions}</div>
                </div>
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">Memory Usage</div>
                    <div className="text-2xl font-bold text-yellow-400">{controlState.memoryUsage}%</div>
                    <div className="w-full h-1 bg-cyber-dark rounded-full mt-2">
                        <div
                            className="h-full bg-yellow-400 rounded-full"
                            style={{ width: `${controlState.memoryUsage}%` }}
                        ></div>
                    </div>
                </div>
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">Uptime</div>
                    <div className="text-2xl font-bold text-green-400">
                        {Math.floor(controlState.uptime / 3600)}h {Math.floor((controlState.uptime % 3600) / 60)}m
                    </div>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="glass-panel p-6">
                <h3 className="text-lg font-semibold text-white mb-4">⚡ Quick Actions</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <button
                        onClick={startAll}
                        disabled={controlState.isRunning}
                        className="cyber-button-success py-4"
                    >
                        <span className="block text-2xl mb-1">▶️</span>
                        Start All
                    </button>
                    <button
                        onClick={stopAll}
                        disabled={!controlState.isRunning}
                        className="cyber-button-danger py-4"
                    >
                        <span className="block text-2xl mb-1">⏹️</span>
                        Stop All
                    </button>
                    <button
                        onClick={restartAll}
                        className="cyber-button py-4"
                    >
                        <span className="block text-2xl mb-1">🔄</span>
                        Restart All
                    </button>
                    <button
                        onClick={startSelected}
                        disabled={selectedAccounts.length === 0}
                        className="cyber-button py-4"
                    >
                        <span className="block text-2xl mb-1">🎯</span>
                        Start Selected ({selectedAccounts.length})
                    </button>
                </div>
            </div>

            {/* Account Selection */}
            <div className="glass-panel p-6">
                <h3 className="text-lg font-semibold text-white mb-4">👥 Select Accounts</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-h-48 overflow-y-auto">
                    {allAccounts.map((account) => (
                        <button
                            key={account.id}
                            onClick={() => toggleAccountSelection(account.id)}
                            className={`p-3 rounded-lg text-left transition-all ${
                                selectedAccounts.includes(account.id)
                                    ? 'bg-cyber-cyan/20 border border-cyber-cyan'
                                    : 'bg-cyber-dark border border-gray-700 hover:border-gray-500'
                            }`}
                        >
                            <div className="flex items-center space-x-2">
                                <input
                                    type="checkbox"
                                    checked={selectedAccounts.includes(account.id)}
                                    onChange={() => {}}
                                    className="rounded"
                                />
                                <div>
                                    <p className="text-white text-sm font-medium">{account.name}</p>
                                    <p className="text-gray-500 text-xs">{account.status}</p>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Recent Logs */}
            <div className="glass-panel p-6">
                <h3 className="text-lg font-semibold text-white mb-4">📝 Recent Activity</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto font-mono text-xs">
                    {logs.map((log, index) => (
                        <div key={index} className="flex items-start space-x-2 text-gray-400">
                            <span className="text-gray-600 flex-shrink-0">
                                {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                            <span className={
                                log.level === 'error' ? 'text-red-400' :
                                log.level === 'warn' ? 'text-yellow-400' :
                                log.level === 'info' ? 'text-cyber-cyan' :
                                'text-gray-400'
                            }>
                                {log.message}
                            </span>
                        </div>
                    ))}
                    {logs.length === 0 && (
                        <p className="text-gray-500 text-center py-4">No recent activity</p>
                    )}
                </div>
            </div>

            {/* Confirmation Dialog */}
            {showConfirmDialog && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
                    <div className="glass-panel p-6 w-full max-w-sm mx-4 animate-fade-in">
                        <h3 className="text-xl font-bold text-white mb-4">⚠️ Confirm Action</h3>
                        <p className="text-gray-400 mb-6">
                            Are you sure you want to {getActionDescription()}?
                        </p>
                        <div className="flex space-x-3">
                            <button
                                onClick={confirmAction}
                                className="cyber-button-success flex-1"
                            >
                                ✅ Confirm
                            </button>
                            <button
                                onClick={() => {
                                    setShowConfirmDialog(false);
                                    setPendingAction(null);
                                }}
                                className="cyber-button flex-1"
                            >
                                ❌ Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default BotControl;