import React, { useState, useEffect, useRef } from 'react';
import { api } from '../utils/api';

function AIThinking({ socket, botStatus }) {
    const [aiThoughts, setAiThoughts] = useState([]);
    const [currentThought, setCurrentThought] = useState(null);
    const [aiStats, setAiStats] = useState({
        activeModel: 'deepseek-v3',
        totalCalls: 0,
        avgConfidence: 0,
        tokensUsed: 0,
        avgResponseTime: 0
    });
    const [isProcessing, setIsProcessing] = useState(false);
    const [showDetails, setShowDetails] = useState(false);
    const terminalRef = useRef(null);
    const [terminalLines, setTerminalLines] = useState([]);

    useEffect(() => {
        if (socket) {
            socket.on('ai:thinking', handleAIThinking);
            socket.on('ai:stats', setAiStats);
            socket.on('ai:complete', handleAIComplete);
            
            return () => {
                socket.off('ai:thinking');
                socket.off('ai:stats');
                socket.off('ai:complete');
            };
        }
    }, [socket]);

    useEffect(() => {
        if (terminalRef.current) {
            terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
        }
    }, [terminalLines]);

    const handleAIThinking = (data) => {
        setIsProcessing(true);
        setCurrentThought(data);
        
        setTerminalLines(prev => [...prev, {
            type: 'thinking',
            message: `🧠 Analyzing: ${data.type || 'Unknown'} challenge...`,
            timestamp: new Date().toLocaleTimeString(),
            data
        }]);
    };

    const handleAIComplete = (data) => {
        setIsProcessing(false);
        setAiThoughts(prev => [data, ...prev].slice(0, 50));
        
        setTerminalLines(prev => [...prev, {
            type: data.success ? 'success' : 'error',
            message: data.success 
                ? `✅ Solved in ${data.timeTaken}ms (${(data.confidence * 100).toFixed(0)}% confidence)` 
                : `❌ Failed: ${data.error || 'Unknown error'}`,
            timestamp: new Date().toLocaleTimeString(),
            data
        }]);
    };

    const addTerminalLine = (message, type = 'info') => {
        setTerminalLines(prev => [...prev, {
            type,
            message,
            timestamp: new Date().toLocaleTimeString()
        }]);
    };

    const getConfidenceColor = (confidence) => {
        if (confidence >= 0.8) return 'text-green-400';
        if (confidence >= 0.6) return 'text-yellow-400';
        return 'text-red-400';
    };

    const getTerminalLineColor = (type) => {
        switch (type) {
            case 'success': return 'text-green-400';
            case 'error': return 'text-red-400';
            case 'thinking': return 'text-cyber-cyan';
            case 'warning': return 'text-yellow-400';
            default: return 'text-gray-400';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-purple text-glow-purple">
                    🧠 Spikey AI Thinking Panel
                </h2>
                <button
                    onClick={() => setShowDetails(!showDetails)}
                    className="cyber-button text-sm"
                >
                    {showDetails ? '📊 Simple View' : '🔬 Detailed View'}
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* AI Status Card */}
                <div className="space-y-4">
                    <div className="glass-panel p-6">
                        <h3 className="text-lg font-semibold text-white mb-4">🤖 AI Status</h3>
                        
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-gray-400">Model:</span>
                                <span className="text-cyber-cyan font-mono">{aiStats.activeModel}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-400">Status:</span>
                                <span className={`flex items-center ${isProcessing ? 'text-yellow-400' : 'text-green-400'}`}>
                                    <span className={`w-2 h-2 rounded-full mr-2 ${isProcessing ? 'bg-yellow-400 animate-pulse' : 'bg-green-400'}`}></span>
                                    {isProcessing ? 'Processing' : 'Idle'}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-400">Total Calls:</span>
                                <span className="text-white">{aiStats.totalCalls}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-400">Avg Confidence:</span>
                                <span className="text-purple-400">{(aiStats.avgConfidence * 100).toFixed(1)}%</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-400">Tokens Used:</span>
                                <span className="text-yellow-400">{aiStats.tokensUsed?.toLocaleString()}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-400">Avg Response:</span>
                                <span className="text-green-400">{aiStats.avgResponseTime}ms</span>
                            </div>
                        </div>
                    </div>

                    {/* Current Processing */}
                    {currentThought && (
                        <div className="glass-panel p-6 border-cyber-cyan/50 animate-pulse-border">
                            <h4 className="text-sm font-semibold text-cyber-cyan mb-3">
                                ⚡ Currently Processing
                            </h4>
                            <div className="space-y-2">
                                <p className="text-white">{currentThought.type}</p>
                                <div className="w-full bg-cyber-dark rounded-full h-2">
                                    <div 
                                        className="bg-gradient-to-r from-cyber-cyan to-cyber-purple h-2 rounded-full animate-pulse"
                                        style={{ width: '60%' }}
                                    ></div>
                                </div>
                                <p className="text-xs text-gray-400">
                                    Estimated: {currentThought.estimatedTime || '2-5'}s remaining
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* AI Thinking Terminal */}
                <div className="lg:col-span-2">
                    <div className="glass-panel overflow-hidden">
                        <div className="flex items-center justify-between p-4 border-b border-gray-800">
                            <h3 className="text-lg font-semibold text-white font-mono">
                                📟 AI Terminal
                            </h3>
                            <div className="flex space-x-2">
                                <span className="w-3 h-3 rounded-full bg-red-500"></span>
                                <span className="w-3 h-3 rounded-full bg-yellow-500"></span>
                                <span className="w-3 h-3 rounded-full bg-green-500"></span>
                            </div>
                        </div>
                        
                        <div 
                            ref={terminalRef}
                            className="p-4 h-96 overflow-y-auto font-mono text-sm bg-cyber-black/50"
                        >
                            <div className="text-gray-500 mb-2">
                                Spikey AI Terminal v1.0.0 | Connected to {aiStats.activeModel}
                            </div>
                            <div className="text-gray-500 mb-4">
                                {'─'.repeat(50)}
                            </div>
                            
                            {terminalLines.map((line, index) => (
                                <div key={index} className="mb-1">
                                    <span className="text-gray-600">[{line.timestamp}]</span>{' '}
                                    <span className={getTerminalLineColor(line.type)}>
                                        {line.message}
                                    </span>
                                </div>
                            ))}
                            
                            {isProcessing && (
                                <div className="flex items-center space-x-2 mt-2">
                                    <span className="animate-spin">⚡</span>
                                    <span className="text-cyber-cyan animate-pulse">
                                        Processing...
                                    </span>
                                    <span className="animate-pulse">_</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Thoughts */}
                    {showDetails && (
                        <div className="glass-panel p-6 mt-4">
                            <h3 className="text-lg font-semibold text-white mb-4">
                                📋 Recent AI Thoughts
                            </h3>
                            <div className="space-y-3 max-h-64 overflow-y-auto">
                                {aiThoughts.map((thought, index) => (
                                    <div 
                                        key={index}
                                        className="bg-cyber-dark rounded-lg p-3 border border-gray-700"
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-white font-medium">
                                                {thought.type || 'Unknown'}
                                            </span>
                                            <span className={getConfidenceColor(thought.confidence)}>
                                                {(thought.confidence * 100).toFixed(1)}%
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-gray-400">
                                            <span>Model: {thought.model || 'N/A'}</span>
                                            <span>Time: {thought.timeTaken || 0}ms</span>
                                            <span>Tokens: {thought.tokensUsed || 0}</span>
                                        </div>
                                        {thought.answer && (
                                            <p className="text-xs text-gray-300 mt-2 truncate">
                                                Answer: {thought.answer}
                                            </p>
                                        )}
                                    </div>
                                ))}
                                
                                {aiThoughts.length === 0 && (
                                    <p className="text-gray-500 text-center py-4">
                                        No AI thoughts recorded yet
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* AI Model Comparison */}
            {showDetails && (
                <div className="glass-panel p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">
                        📊 Model Performance
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-cyber-dark rounded-lg p-4">
                            <h4 className="text-cyber-cyan font-medium mb-2">DeepSeek V3</h4>
                            <div className="space-y-1 text-sm">
                                <div className="flex justify-between text-gray-400">
                                    <span>Success Rate:</span>
                                    <span className="text-green-400">94.2%</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                    <span>Avg Time:</span>
                                    <span>1.2s</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                    <span>Cost/1K tokens:</span>
                                    <span>$0.002</span>
                                </div>
                            </div>
                        </div>
                        <div className="bg-cyber-dark rounded-lg p-4">
                            <h4 className="text-purple-400 font-medium mb-2">Ollama Mistral</h4>
                            <div className="space-y-1 text-sm">
                                <div className="flex justify-between text-gray-400">
                                    <span>Success Rate:</span>
                                    <span className="text-green-400">88.5%</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                    <span>Avg Time:</span>
                                    <span>2.8s</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                    <span>Cost/1K tokens:</span>
                                    <span>FREE</span>
                                </div>
                            </div>
                        </div>
                        <div className="bg-cyber-dark rounded-lg p-4">
                            <h4 className="text-yellow-400 font-medium mb-2">Llama.cpp</h4>
                            <div className="space-y-1 text-sm">
                                <div className="flex justify-between text-gray-400">
                                    <span>Success Rate:</span>
                                    <span className="text-yellow-400">82.3%</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                    <span>Avg Time:</span>
                                    <span>5.1s</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                    <span>Cost/1K tokens:</span>
                                    <span>FREE</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AIThinking;