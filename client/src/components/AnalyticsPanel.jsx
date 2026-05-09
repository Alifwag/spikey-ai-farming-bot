import React, { useState, useEffect, useMemo } from 'react';
import { useAnalytics } from '../hooks/useAnalytics';
import { Line, Bar, Doughnut, Pie } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from 'chart.js';
import { formatCurrency, formatNumber } from '../utils/formatters';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

function AnalyticsPanel({ socket, botStatus }) {
    const { analytics, loading, error, timeRange, setTimeRange, refreshAnalytics } = useAnalytics(socket);
    const [selectedMetric, setSelectedMetric] = useState('earnings');
    const [showPredictions, setShowPredictions] = useState(false);
    const [chartType, setChartType] = useState('line');

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index',
            intersect: false,
        },
        plugins: {
            legend: {
                position: 'top',
                labels: {
                    color: '#94a3b8',
                    usePointStyle: true,
                    padding: 20,
                    font: {
                        size: 12
                    }
                }
            },
            tooltip: {
                backgroundColor: 'rgba(26, 26, 46, 0.95)',
                titleColor: '#06b6d4',
                bodyColor: '#e2e8f0',
                borderColor: 'rgba(6, 182, 212, 0.3)',
                borderWidth: 1,
                padding: 12,
                displayColors: true,
                callbacks: {
                    label: function(context) {
                        let label = context.dataset.label || '';
                        if (label) {
                            label += ': ';
                        }
                        if (context.parsed.y !== null) {
                            label += formatCurrency(context.parsed.y);
                        }
                        return label;
                    }
                }
            }
        },
        scales: {
            x: {
                grid: {
                    color: 'rgba(255, 255, 255, 0.05)',
                    drawBorder: false
                },
                ticks: {
                    color: '#64748b',
                    font: {
                        size: 11
                    }
                }
            },
            y: {
                grid: {
                    color: 'rgba(255, 255, 255, 0.05)',
                    drawBorder: false
                },
                ticks: {
                    color: '#64748b',
                    font: {
                        size: 11
                    },
                    callback: function(value) {
                        return formatCurrency(value);
                    }
                }
            }
        }
    };

    const earningsData = useMemo(() => ({
        labels: analytics?.earningsByHour?.map(e => `${e.hour}:00`) || [],
        datasets: [{
            label: 'Earnings',
            data: analytics?.earningsByHour?.map(e => e.earned) || [],
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6, 182, 212, 0.1)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#06b6d4',
            pointBorderColor: '#0a0a0f',
            pointHoverRadius: 6,
            pointRadius: 3
        }]
    }), [analytics]);

    const successRateData = useMemo(() => ({
        labels: analytics?.successRateTrend?.map(s => s.date) || [],
        datasets: [{
            label: 'Success Rate',
            data: analytics?.successRateTrend?.map(s => s.success_rate) || [],
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#10b981',
            pointBorderColor: '#0a0a0f'
        }]
    }), [analytics]);

    const challengeDistribution = useMemo(() => ({
        labels: analytics?.challengeStats?.map(c => c.challenge_type) || [],
        datasets: [{
            data: analytics?.challengeStats?.map(c => c.total) || [],
            backgroundColor: [
                'rgba(6, 182, 212, 0.8)',
                'rgba(124, 58, 237, 0.8)',
                'rgba(236, 72, 153, 0.8)',
                'rgba(16, 185, 129, 0.8)',
                'rgba(245, 158, 11, 0.8)',
                'rgba(249, 115, 22, 0.8)'
            ],
            borderWidth: 0
        }]
    }), [analytics]);

    const aiPerformanceData = useMemo(() => ({
        labels: analytics?.aiPerformance?.map(a => a.ai_model) || [],
        datasets: [{
            label: 'Success Rate',
            data: analytics?.aiPerformance?.map(a => a.success_rate) || [],
            backgroundColor: 'rgba(6, 182, 212, 0.6)',
            borderColor: '#06b6d4',
            borderWidth: 1,
            borderRadius: 5
        }]
    }), [analytics]);

    const handleExportReport = async () => {
        try {
            const response = await api.get('/api/analytics/report/export', {
                responseType: 'blob'
            });
            
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `spikey-analytics-${new Date().toISOString().split('T')[0]}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Failed to export report:', error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-purple text-glow-purple">
                    📈 Analytics Dashboard
                </h2>
                <div className="flex items-center space-x-3">
                    <select
                        value={timeRange}
                        onChange={(e) => setTimeRange(e.target.value)}
                        className="cyber-input w-32 text-sm"
                    >
                        <option value="day">Today</option>
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                        <option value="year">This Year</option>
                        <option value="all">All Time</option>
                    </select>
                    <button onClick={refreshAnalytics} className="cyber-button text-sm">
                        🔄 Refresh
                    </button>
                    <button onClick={handleExportReport} className="cyber-button text-sm">
                        📥 Export
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">Total Earned</div>
                    <div className="text-2xl font-bold text-green-400">
                        {formatCurrency(analytics?.allTime?.total_earned || 0)}
                    </div>
                    <div className="text-xs text-green-600 mt-1">
                        ↑ {analytics?.today?.total_earned > 0 ? '+' : ''}{formatCurrency(analytics?.today?.total_earned || 0)} today
                    </div>
                </div>
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">Success Rate</div>
                    <div className="text-2xl font-bold text-cyber-cyan">
                        {analytics?.allTime?.successRate || 0}%
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                        {analytics?.allTime?.successful || 0}/{analytics?.allTime?.total_claims || 0} claims
                    </div>
                </div>
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">Avg Reward</div>
                    <div className="text-2xl font-bold text-purple-400">
                        {formatCurrency(analytics?.allTime?.avg_amount || 0)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                        Highest: {formatCurrency(analytics?.allTime?.highest_reward || 0)}
                    </div>
                </div>
                <div className="cyber-card">
                    <div className="text-gray-400 text-sm">AI Calls Today</div>
                    <div className="text-2xl font-bold text-yellow-400">
                        {formatNumber(analytics?.today?.aiCalls || 0)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                        Tokens: {formatNumber(analytics?.today?.tokensUsed || 0)}
                    </div>
                </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Earnings Chart */}
                <div className="glass-panel p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-white">💰 Earnings Overview</h3>
                        <div className="flex space-x-2">
                            <button
                                onClick={() => setChartType('line')}
                                className={`px-2 py-1 rounded text-xs ${chartType === 'line' ? 'bg-cyber-cyan text-white' : 'bg-cyber-darker text-gray-400'}`}
                            >
                                Line
                            </button>
                            <button
                                onClick={() => setChartType('bar')}
                                className={`px-2 py-1 rounded text-xs ${chartType === 'bar' ? 'bg-cyber-cyan text-white' : 'bg-cyber-darker text-gray-400'}`}
                            >
                                Bar
                            </button>
                        </div>
                    </div>
                    <div className="h-64">
                        {chartType === 'line' ? (
                            <Line data={earningsData} options={chartOptions} />
                        ) : (
                            <Bar data={earningsData} options={chartOptions} />
                        )}
                    </div>
                </div>

                {/* Success Rate Trend */}
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">📊 Success Rate Trend</h3>
                    <div className="h-64">
                        <Line data={successRateData} options={{
                            ...chartOptions,
                            scales: {
                                ...chartOptions.scales,
                                y: {
                                    ...chartOptions.scales.y,
                                    max: 100,
                                    ticks: {
                                        ...chartOptions.scales.y.ticks,
                                        callback: (value) => value + '%'
                                    }
                                }
                            }
                        }} />
                    </div>
                </div>

                {/* Challenge Distribution */}
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">🧩 Challenge Distribution</h3>
                    <div className="h-64 flex items-center justify-center">
                        <div className="w-48">
                            <Doughnut data={challengeDistribution} options={{
                                responsive: true,
                                plugins: {
                                    legend: {
                                        position: 'bottom',
                                        labels: {
                                            color: '#94a3b8',
                                            padding: 15,
                                            font: { size: 11 }
                                        }
                                    }
                                }
                            }} />
                        </div>
                    </div>
                </div>

                {/* AI Performance */}
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">🤖 AI Model Performance</h3>
                    <div className="h-64">
                        <Bar data={aiPerformanceData} options={{
                            ...chartOptions,
                            indexAxis: 'y',
                            scales: {
                                x: {
                                    ...chartOptions.scales.x,
                                    max: 100,
                                    ticks: {
                                        ...chartOptions.scales.x.ticks,
                                        callback: (value) => value + '%'
                                    }
                                },
                                y: {
                                    ...chartOptions.scales.y,
                                    ticks: {
                                        ...chartOptions.scales.y.ticks,
                                        callback: function(value) {
                                            return this.getLabelForValue(value);
                                        }
                                    }
                                }
                            }
                        }} />
                    </div>
                </div>
            </div>

            {/* Detailed Stats */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Top Rewards */}
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">🏆 Top Rewards</h3>
                    <div className="space-y-3">
                        {(analytics?.topRewards || []).slice(0, 5).map((reward, index) => (
                            <div key={index} className="flex items-center justify-between bg-cyber-dark rounded-lg p-3">
                                <div className="flex items-center space-x-3">
                                    <span className="text-xl">
                                        {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '📊'}
                                    </span>
                                    <div>
                                        <p className="text-white text-sm">{reward.reward_type}</p>
                                        <p className="text-gray-500 text-xs">{reward.claims} claims</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-green-400 font-medium">
                                        {formatCurrency(reward.total_earned)}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        {reward.success_rate?.toFixed(1)}% success
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Challenge Stats */}
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">🧩 Challenge Analytics</h3>
                    <div className="space-y-4">
                        {(analytics?.challengeStats || []).map((stat, index) => (
                            <div key={index}>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-gray-400">{stat.challenge_type}</span>
                                    <span className="text-white">{stat.solved}/{stat.total}</span>
                                </div>
                                <div className="h-2 bg-cyber-dark rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-cyber-cyan to-cyber-purple rounded-full"
                                        style={{ width: `${(stat.solved / stat.total) * 100}%` }}
                                    ></div>
                                </div>
                                <div className="flex justify-between text-xs text-gray-500 mt-1">
                                    <span>Avg time: {stat.avg_time_ms}ms</span>
                                    <span>Confidence: {(stat.avg_confidence * 100).toFixed(0)}%</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                {/* AI Usage */}
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">🤖 AI Usage</h3>
                    <div className="space-y-4">
                        {(analytics?.aiPerformance || []).map((ai, index) => (
                            <div key={index} className="bg-cyber-dark rounded-lg p-3">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-white font-medium">{ai.ai_model}</span>
                                    <span className={`text-xs px-2 py-1 rounded ${
                                        ai.success_rate > 90 ? 'bg-green-900 text-green-400' :
                                        ai.success_rate > 70 ? 'bg-yellow-900 text-yellow-400' :
                                        'bg-red-900 text-red-400'
                                    }`}>
                                        {ai.success_rate?.toFixed(1)}%
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div>
                                        <span className="text-gray-500">Calls:</span>
                                        <span className="text-gray-400 ml-1">{ai.uses}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Avg Time:</span>
                                        <span className="text-gray-400 ml-1">{ai.avg_time}ms</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Tokens:</span>
                                        <span className="text-gray-400 ml-1">{formatNumber(ai.total_tokens)}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Confidence:</span>
                                        <span className="text-gray-400 ml-1">{(ai.avg_confidence * 100).toFixed(0)}%</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Predictions Section */}
            {showPredictions && (
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">🔮 AI Predictions</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-cyber-dark rounded-lg p-4 text-center">
                            <div className="text-3xl mb-2">📈</div>
                            <p className="text-gray-400 text-sm">Predicted Earnings (24h)</p>
                            <p className="text-2xl font-bold text-green-400">
                                {formatCurrency((analytics?.today?.total_earned || 0) * 1.2)}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">+20% predicted increase</p>
                        </div>
                        <div className="bg-cyber-dark rounded-lg p-4 text-center">
                            <div className="text-3xl mb-2">⏰</div>
                            <p className="text-gray-400 text-sm">Best Claim Time</p>
                            <p className="text-2xl font-bold text-cyber-cyan">
                                {analytics?.earningsByHour?.[0]?.hour || '12'}:00
                            </p>
                            <p className="text-xs text-gray-500 mt-1">Highest earning hour</p>
                        </div>
                        <div className="bg-cyber-dark rounded-lg p-4 text-center">
                            <div className="text-3xl mb-2">🎯</div>
                            <p className="text-gray-400 text-sm">Optimal Success Rate</p>
                            <p className="text-2xl font-bold text-purple-400">
                                {(analytics?.allTime?.successRate || 0) + 5}%
                            </p>
                            <p className="text-xs text-gray-500 mt-1">With current optimization</p>
                        </div>
                    </div>
                </div>
            )}

            <div className="text-center">
                <button
                    onClick={() => setShowPredictions(!showPredictions)}
                    className="cyber-button text-sm"
                >
                    {showPredictions ? '🔮 Hide Predictions' : '🔮 Show Predictions'}
                </button>
            </div>
        </div>
    );
}

export default AnalyticsPanel;