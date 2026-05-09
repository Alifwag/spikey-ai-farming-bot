import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';

function MobileControl({ socket, botStatus }) {
    const [activeTab, setActiveTab] = useState('status');
    const [systemInfo, setSystemInfo] = useState({
        battery: 100,
        network: 'wifi',
        storage: { used: 45, total: 128 },
        memory: { used: 2.1, total: 4 },
        temperature: 35
    });
    const [notifications, setNotifications] = useState([]);
    const [connectionStatus, setConnectionStatus] = useState('connected');

    useEffect(() => {
        const interval = setInterval(loadSystemInfo, 10000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (socket) {
            socket.on('notification', handleNotification);
            socket.on('connection:status', setConnectionStatus);
            
            return () => {
                socket.off('notification');
                socket.off('connection:status');
            };
        }
    }, [socket]);

    const loadSystemInfo = async () => {
        try {
            const response = await api.get('/api/system/info');
            setSystemInfo(prev => ({ ...prev, ...response.data }));
        } catch (error) {
            // Silently fail for mobile info updates
        }
    };

    const handleNotification = (notification) => {
        setNotifications(prev => [notification, ...prev].slice(0, 20));
        
        // Vibrate if available
        if (navigator.vibrate && notification.priority === 'high') {
            navigator.vibrate([100, 50, 100]);
        }
    };

    const quickAction = async (action) => {
        try {
            switch (action) {
                case 'claimAll':
                    await api.post('/api/rewards/claim-all');
                    break;
                case 'pauseAll':
                    await api.post('/api/bots/pause-all');
                    break;
                case 'resumeAll':
                    await api.post('/api/bots/resume-all');
                    break;
                case 'refreshAll':
                    await api.post('/api/bots/refresh-all');
                    break;
            }
            
            if (socket) {
                socket.emit('mobile:action', { action });
            }
        } catch (error) {
            console.error('Failed to execute action:', error);
        }
    };

    return (
        <div className="space-y-6 max-w-md mx-auto">
            {/* Status Bar */}
            <div className="bg-cyber-dark rounded-full px-6 py-2 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                    <span className="text-green-400">{connectionStatus}</span>
                </div>
                <div className="flex items-center space-x-4 text-gray-400">
                    <span>🔋 {systemInfo.battery}%</span>
                    <span>📶 {systemInfo.network}</span>
                </div>
            </div>

            {/* Bot Status Card */}
            <div className="glass-panel p-6 text-center">
                <div className={`w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center text-4xl ${
                    botStatus.isRunning
                        ? 'bg-green-900/30 border-2 border-green-500 animate-pulse'
                        : 'bg-red-900/30 border-2 border-red-500'
                }`}>
                    🤖
                </div>
                <h2 className="text-xl font-bold text-white mb-1">
                    {botStatus.isRunning ? 'Bot Running' : 'Bot Stopped'}
                </h2>
                <p className="text-gray-400 text-sm">
                    {botStatus.activeAccounts} active accounts
                </p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3">
                <div className="glass-panel p-4 text-center">
                    <span className="text-2xl">🎁</span>
                    <p className="text-xl font-bold text-cyber-cyan">{botStatus.totalRewards}</p>
                    <p className="text-xs text-gray-400">Rewards</p>
                </div>
                <div className="glass-panel p-4 text-center">
                    <span className="text-2xl">✅</span>
                    <p className="text-xl font-bold text-green-400">{botStatus.successRate}%</p>
                    <p className="text-xs text-gray-400">Success</p>
                </div>
                <div className="glass-panel p-4 text-center">
                    <span className="text-2xl">🧠</span>
                    <p className="text-xl font-bold text-purple-400">{botStatus.aiCalls || 0}</p>
                    <p className="text-xs text-gray-400">AI Calls</p>
                </div>
                <div className="glass-panel p-4 text-center">
                    <span className="text-2xl">💰</span>
                    <p className="text-xl font-bold text-yellow-400">
                        ${(botStatus.totalEarnings || 0).toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-400">Earned</p>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="glass-panel p-4">
                <h3 className="text-sm font-semibold text-gray-400 mb-3">⚡ Quick Actions</h3>
                <div className="grid grid-cols-2 gap-2">
                    <button
                        onClick={() => quickAction('claimAll')}
                        className="cyber-button-success py-3 text-sm"
                    >
                        🎁 Claim All
                    </button>
                    <button
                        onClick={() => quickAction('refreshAll')}
                        className="cyber-button py-3 text-sm"
                    >
                        🔄 Refresh
                    </button>
                    <button
                        onClick={() => quickAction('pauseAll')}
                        className="cyber-button py-3 text-sm"
                    >
                        ⏸ Pause
                    </button>
                    <button
                        onClick={() => quickAction('resumeAll')}
                        className="cyber-button py-3 text-sm"
                    >
                        ▶️ Resume
                    </button>
                </div>
            </div>

            {/* System Info */}
            <div className="glass-panel p-4">
                <h3 className="text-sm font-semibold text-gray-400 mb-3">📱 System</h3>
                <div className="space-y-3 text-sm">
                    <div>
                        <div className="flex justify-between mb-1">
                            <span className="text-gray-400">Storage</span>
                            <span className="text-white">{systemInfo.storage.used}GB / {systemInfo.storage.total}GB</span>
                        </div>
                        <div className="h-1.5 bg-cyber-dark rounded-full overflow-hidden">
                            <div
                                className="h-full bg-cyber-cyan rounded-full"
                                style={{ width: `${(systemInfo.storage.used / systemInfo.storage.total) * 100}%` }}
                            ></div>
                        </div>
                    </div>
                    <div>
                        <div className="flex justify-between mb-1">
                            <span className="text-gray-400">Memory</span>
                            <span className="text-white">{systemInfo.memory.used}GB / {systemInfo.memory.total}GB</span>
                        </div>
                        <div className="h-1.5 bg-cyber-dark rounded-full overflow-hidden">
                            <div
                                className="h-full bg-purple-400 rounded-full"
                                style={{ width: `${(systemInfo.memory.used / systemInfo.memory.total) * 100}%` }}
                            ></div>
                        </div>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-400">Temperature</span>
                        <span className="text-orange-400">{systemInfo.temperature}°C</span>
                    </div>
                </div>
            </div>

            {/* Recent Notifications */}
            <div className="glass-panel p-4">
                <h3 className="text-sm font-semibold text-gray-400 mb-3">🔔 Notifications</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                    {notifications.map((notif, index) => (
                        <div
                            key={index}
                            className={`p-2 rounded-lg text-xs ${
                                notif.priority === 'high'
                                    ? 'bg-red-900/20 border border-red-500/30'
                                    : 'bg-cyber-dark'
                            }`}
                        >
                            <div className="flex items-center space-x-2">
                                <span>{notif.icon || '📢'}</span>
                                <span className="text-white">{notif.message}</span>
                            </div>
                            <p className="text-gray-500 mt-1">{notif.time}</p>
                        </div>
                    ))}
                    {notifications.length === 0 && (
                        <p className="text-gray-500 text-center py-4">No notifications</p>
                    )}
                </div>
            </div>

            {/* Connection Status */}
            <div className="text-center text-xs text-gray-500 pb-4">
                <p>🟢 Connected to Spikey AI Server</p>
                <p>Session: {new Date().toLocaleString()}</p>
            </div>
        </div>
    );
}

export default MobileControl;