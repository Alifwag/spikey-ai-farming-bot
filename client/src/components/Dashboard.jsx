// client/src/components/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import { Line, Doughnut } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from 'chart.js';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

function Dashboard({ socket, botStatus }) {
    const [realtimeData, setRealtimeData] = useState({
        rewards: [],
        challenges: [],
        cooldowns: [],
        performance: []
    });

    const [stats, setStats] = useState({
        totalRewardsToday: 0,
        totalValueToday: 0,
        activeCooldowns: 0,
        aiCallsToday: 0,
        tokensUsed: 0,
        avgSolveTime: 0
    });

    useEffect(() => {
        if (socket) {
            socket.on('realtime:update', (data) => {
                setRealtimeData(data);
            });

            socket.on('stats:update', setStats);

            return () => {
                socket.off('realtime:update');
                socket.off('stats:update');
            };
        }
    }, [socket]);

    const rewardChartData = {
        labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
        datasets: [{
            label: 'Rewards',
            data: [12, 19, 3, 5, 2, 8],
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6, 182, 212, 0.1)',
            fill: true,
            tension: 0.4
        }]
    };

    const successRateData = {
        labels: ['Successful', 'Failed', 'Pending'],
        datasets: [{
            data: [75, 15, 10],
            backgroundColor: ['#10b981', '#ef4444', '#f59e0b'],
            borderWidth: 0
        }]
    };

    return (
        <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800 hover:border-cyan-500/50 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-sm">Total Rewards Today</p>
                            <p className="text-3xl font-bold text-cyan-400 mt-2">{stats.totalRewardsToday}</p>
                        </div>
                        <span className="text-4xl">🎁</span>
                    </div>
                </div>

                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800 hover:border-purple-500/50 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-sm">Total Value</p>
                            <p className="text-3xl font-bold text-purple-400 mt-2">${stats.totalValueToday}</p>
                        </div>
                        <span className="text-4xl">💎</span>
                    </div>
                </div>

                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800 hover:border-green-500/50 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-sm">Success Rate</p>
                            <p className="text-3xl font-bold text-green-400 mt-2">{botStatus.successRate}%</p>
                        </div>
                        <span className="text-4xl">✅</span>
                    </div>
                </div>

                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800 hover:border-yellow-500/50 transition-all">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-sm">AI Calls Today</p>
                            <p className="text-3xl font-bold text-yellow-400 mt-2">{stats.aiCallsToday}</p>
                        </div>
                        <span className="text-4xl">🧠</span>
                    </div>
                </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
                    <h3 className="text-lg font-semibold text-white mb-4">📈 Reward Activity</h3>
                    <Line data={rewardChartData} options={{
                        responsive: true,
                        plugins: {
                            legend: { display: false }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                grid: { color: 'rgba(255,255,255,0.1)' },
                                ticks: { color: '#9ca3af' }
                            },
                            x: {
                                grid: { color: 'rgba(255,255,255,0.1)' },
                                ticks: { color: '#9ca3af' }
                            }
                        }
                    }} />
                </div>

                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
                    <h3 className="text-lg font-semibold text-white mb-4">🎯 Challenge Success Rate</h3>
                    <div className="w-64 mx-auto">
                        <Doughnut data={successRateData} options={{
                            responsive: true,
                            plugins: {
                                legend: {
                                    position: 'bottom',
                                    labels: { color: '#9ca3af' }
                                }
                            }
                        }} />
                    </div>
                </div>
            </div>

            {/* Real-time Activity */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
                <h3 className="text-lg font-semibold text-white mb-4">🔴 Live Activity Feed</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                    {realtimeData.rewards?.map((activity, index) => (
                        <div key={index} className="flex items-center space-x-3 p-3 bg-gray-800/50 rounded-lg">
                            <span className="text-2xl">{activity.icon}</span>
                            <div className="flex-1">
                                <p className="text-white text-sm">{activity.message}</p>
                                <p className="text-gray-500 text-xs">{activity.timestamp}</p>
                            </div>
                            <span className={`px-2 py-1 rounded text-xs ${
                                activity.status === 'success' ? 'bg-green-900 text-green-400' :
                                activity.status === 'failed' ? 'bg-red-900 text-red-400' :
                                'bg-yellow-900 text-yellow-400'
                            }`}>
                                {activity.status}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* AI Performance */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
                    <h4 className="text-sm text-gray-400 mb-2">Average Solve Time</h4>
                    <p className="text-2xl font-bold text-cyan-400">{stats.avgSolveTime}ms</p>
                </div>
                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
                    <h4 className="text-sm text-gray-400 mb-2">Tokens Used Today</h4>
                    <p className="text-2xl font-bold text-purple-400">{stats.tokensUsed.toLocaleString()}</p>
                </div>
                <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
                    <h4 className="text-sm text-gray-400 mb-2">Active Cooldowns</h4>
                    <p className="text-2xl font-bold text-yellow-400">{stats.activeCooldowns}</p>
                </div>
            </div>
        </div>
    );
}

export default Dashboard;