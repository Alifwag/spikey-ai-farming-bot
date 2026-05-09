// client/src/App.jsx
import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard';
import AIThinking from './components/AIThinking';
import LiveStream from './components/LiveStream';
import RewardMonitor from './components/RewardMonitor';
import CooldownTracker from './components/CooldownTracker';
import AnalyticsPanel from './components/AnalyticsPanel';
import AccountManager from './components/AccountManager';
import BotControl from './components/BotControl';
import LogViewer from './components/LogViewer';
import ChallengeMonitor from './components/ChallengeMonitor';
import MobileControl from './components/MobileControl';
import { useSocket } from './hooks/useSocket';
import { api } from './utils/api';

function App() {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [isConnected, setIsConnected] = useState(false);
    const [botStatus, setBotStatus] = useState({
        isRunning: false,
        activeAccounts: 0,
        totalRewards: 0,
        successRate: 0,
        aiStatus: 'offline'
    });

    const socket = useSocket();

    useEffect(() => {
        if (socket) {
            setIsConnected(true);

            socket.on('bot:status', (data) => {
                setBotStatus(data);
            });

            socket.on('bot:error', (error) => {
                console.error('Bot error:', error);
            });

            return () => {
                socket.off('bot:status');
                socket.off('bot:error');
            };
        }
    }, [socket]);

    const tabs = [
        { id: 'dashboard', label: '📊 Dashboard', component: Dashboard },
        { id: 'rewards', label: '🎁 Rewards', component: RewardMonitor },
        { id: 'challenges', label: '🧩 Challenges', component: ChallengeMonitor },
        { id: 'cooldowns', label: '⏰ Cooldowns', component: CooldownTracker },
        { id: 'livestream', label: '📺 Live Stream', component: LiveStream },
        { id: 'ai', label: '🧠 AI Thinking', component: AIThinking },
        { id: 'analytics', label: '📈 Analytics', component: AnalyticsPanel },
        { id: 'accounts', label: '👥 Accounts', component: AccountManager },
        { id: 'control', label: '🎮 Control', component: BotControl },
        { id: 'logs', label: '📝 Logs', component: LogViewer },
        { id: 'mobile', label: '📱 Mobile', component: MobileControl }
    ];

    const ActiveComponent = tabs.find(tab => tab.id === activeTab)?.component || Dashboard;

    return (
        <div className="min-h-screen bg-gray-950 text-white">
            {/* Header */}
            <header className="bg-gray-900 border-b border-gray-800 px-6 py-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                            🤖 Spikey AI Farming Bot
                        </h1>
                        <span className={`px-3 py-1 rounded-full text-sm ${
                            botStatus.isRunning ? 'bg-green-900 text-green-400' : 'bg-red-900 text-red-400'
                        }`}>
                            {botStatus.isRunning ? '🟢 Running' : '🔴 Stopped'}
                        </span>
                    </div>
                    <div className="flex items-center space-x-4 text-sm">
                        <span className="text-gray-400">
                            Accounts: <span className="text-cyan-400">{botStatus.activeAccounts}</span>
                        </span>
                        <span className="text-gray-400">
                            Rewards: <span className="text-purple-400">{botStatus.totalRewards}</span>
                        </span>
                        <span className="text-gray-400">
                            Success: <span className="text-green-400">{botStatus.successRate}%</span>
                        </span>
                        <span className={`px-2 py-1 rounded ${
                            isConnected ? 'bg-green-900 text-green-400' : 'bg-red-900 text-red-400'
                        }`}>
                            {isConnected ? 'Connected' : 'Disconnected'}
                        </span>
                    </div>
                </div>
            </header>

            {/* Navigation */}
            <nav className="bg-gray-900 border-b border-gray-800 px-6 py-2 overflow-x-auto">
                <div className="flex space-x-2">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                activeTab === tab.id
                                    ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/25'
                                    : 'text-gray-400 hover:text-white hover:bg-gray-800'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </nav>

            {/* Main Content */}
            <main className="p-6">
                <ActiveComponent socket={socket} botStatus={botStatus} />
            </main>

            {/* Footer */}
            <footer className="bg-gray-900 border-t border-gray-800 px-6 py-3 text-center text-sm text-gray-500">
                Spikey AI Farming Bot v1.0.0 | Real-time AI-Powered Autonomous Reward System | {new Date().getFullYear()}
            </footer>
        </div>
    );
}

export default App;