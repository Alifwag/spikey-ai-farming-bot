import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../utils/api';

function LiveStream({ socket, botStatus }) {
    const [streams, setStreams] = useState([]);
    const [activeStream, setActiveStream] = useState(null);
    const [streamFrame, setStreamFrame] = useState(null);
    const [isStreaming, setIsStreaming] = useState(false);
    const [streamQuality, setStreamQuality] = useState('medium');
    const [autoRefresh, setAutoRefresh] = useState(true);
    const canvasRef = useRef(null);
    const intervalRef = useRef(null);

    useEffect(() => {
        loadStreams();
        
        if (socket) {
            socket.on('stream:update', handleStreamUpdate);
            socket.on('stream:frame', handleStreamFrame);
            
            return () => {
                socket.off('stream:update');
                socket.off('stream:frame');
            };
        }
    }, [socket]);

    useEffect(() => {
        if (autoRefresh && activeStream) {
            intervalRef.current = setInterval(() => {
                fetchStreamFrame(activeStream);
            }, 1000);
        } else {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        }
        
        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        };
    }, [autoRefresh, activeStream]);

    const loadStreams = async () => {
        try {
            const response = await api.get('/api/bots/streams');
            setStreams(response.data || []);
        } catch (error) {
            console.error('Failed to load streams:', error);
        }
    };

    const handleStreamUpdate = (data) => {
        setStreams(prev => {
            const index = prev.findIndex(s => s.id === data.id);
            if (index >= 0) {
                const updated = [...prev];
                updated[index] = { ...updated[index], ...data };
                return updated;
            }
            return [...prev, data];
        });
    };

    const handleStreamFrame = (data) => {
        if (data.accountId === activeStream) {
            setStreamFrame(data);
            renderFrame(data);
        }
    };

    const startStream = async (accountId) => {
        try {
            setIsStreaming(true);
            await api.post('/api/bots/stream/start', { accountId });
            setActiveStream(accountId);
            
            if (socket) {
                socket.emit('stream:start', { accountId });
            }
        } catch (error) {
            console.error('Failed to start stream:', error);
            setIsStreaming(false);
        }
    };

    const stopStream = async () => {
        try {
            if (activeStream) {
                await api.post('/api/bots/stream/stop', { accountId: activeStream });
                
                if (socket) {
                    socket.emit('stream:stop', { accountId: activeStream });
                }
            }
            
            setActiveStream(null);
            setStreamFrame(null);
            setIsStreaming(false);
        } catch (error) {
            console.error('Failed to stop stream:', error);
        }
    };

    const fetchStreamFrame = async (accountId) => {
        try {
            const response = await api.get(`/api/bots/stream/frame/${accountId}`);
            if (response.data) {
                setStreamFrame(response.data);
                renderFrame(response.data);
            }
        } catch (error) {
            console.error('Failed to fetch stream frame:', error);
        }
    };

    const renderFrame = (data) => {
        if (!canvasRef.current || !data?.data) return;
        
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);
            
            // Add overlay info
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.fillRect(0, 0, canvas.width, 30);
            
            ctx.fillStyle = '#06b6d4';
            ctx.font = '12px "JetBrains Mono", monospace';
            ctx.fillText(`🟢 LIVE | ${data.timestamp || new Date().toLocaleTimeString()}`, 10, 20);
        };
        
        img.src = `data:image/jpeg;base64,${data.data}`;
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-cyan text-glow-cyan">
                    📺 Live Browser Stream
                </h2>
                <div className="flex items-center space-x-3">
                    <button
                        onClick={() => setAutoRefresh(!autoRefresh)}
                        className={`px-3 py-1 rounded-lg text-sm ${
                            autoRefresh ? 'bg-green-900 text-green-400' : 'bg-gray-800 text-gray-400'
                        }`}
                    >
                        {autoRefresh ? '🔄 Auto' : '⏸ Manual'}
                    </button>
                    {activeStream && (
                        <button
                            onClick={stopStream}
                            className="cyber-button-danger"
                        >
                            ⏹ Stop Stream
                        </button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Stream Display */}
                <div className="lg:col-span-2">
                    <div className="glass-panel overflow-hidden">
                        {activeStream ? (
                            <div className="relative">
                                <canvas
                                    ref={canvasRef}
                                    className="w-full h-auto bg-cyber-black"
                                    style={{ minHeight: '400px' }}
                                />
                                {!streamFrame && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-cyber-black/50">
                                        <div className="text-center">
                                            <div className="animate-spin text-4xl mb-4">⚡</div>
                                            <p className="text-gray-400">Loading stream...</p>
                                        </div>
                                    </div>
                                )}
                                <div className="absolute top-2 right-2 flex space-x-1">
                                    <span className="animate-pulse w-2 h-2 bg-red-500 rounded-full"></span>
                                    <span className="text-xs text-red-400">LIVE</span>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-center h-96 bg-cyber-dark">
                                <div className="text-center">
                                    <span className="text-6xl mb-4 block">📺</span>
                                    <p className="text-gray-400 mb-4">No active stream</p>
                                    <p className="text-gray-500 text-sm">
                                        Select a browser to start streaming
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Stream Controls */}
                    {activeStream && (
                        <div className="mt-4 flex items-center space-x-4 bg-cyber-darker rounded-lg p-4">
                            <button className="cyber-button text-sm">
                                📸 Screenshot
                            </button>
                            <button className="cyber-button text-sm">
                                🔍 Zoom In
                            </button>
                            <button className="cyber-button text-sm">
                                🔎 Zoom Out
                            </button>
                            <select
                                value={streamQuality}
                                onChange={(e) => setStreamQuality(e.target.value)}
                                className="cyber-input w-32 text-sm"
                            >
                                <option value="low">Low Quality</option>
                                <option value="medium">Medium</option>
                                <option value="high">High Quality</option>
                            </select>
                        </div>
                    )}
                </div>

                {/* Stream List */}
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-white">Active Browsers</h3>
                    
                    {streams.map((stream) => (
                        <div
                            key={stream.id}
                            className={`glass-panel p-4 cursor-pointer transition-all ${
                                activeStream === stream.id
                                    ? 'border-cyber-cyan shadow-neon-cyan'
                                    : 'hover:border-gray-600'
                            }`}
                            onClick={() => startStream(stream.id)}
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-white font-medium">
                                    Account {stream.accountId}
                                </span>
                                <span className={`w-2 h-2 rounded-full ${
                                    stream.isActive ? 'bg-green-500 animate-pulse' : 'bg-gray-500'
                                }`}></span>
                            </div>
                            
                            {stream.lastScreenshot && (
                                <div className="text-xs text-gray-400 space-y-1">
                                    <p>Last frame: {new Date(stream.lastScreenshot.timestamp).toLocaleTimeString()}</p>
                                    <p className="truncate">URL: {stream.lastScreenshot.url}</p>
                                </div>
                            )}
                            
                            <div className="mt-2 flex items-center justify-between text-xs">
                                <span className="text-gray-500">
                                    Frames: {stream.screenshotCount || 0}
                                </span>
                                <span className="text-gray-500">
                                    Viewers: {stream.viewers || 0}
                                </span>
                            </div>
                        </div>
                    ))}

                    {streams.length === 0 && (
                        <div className="glass-panel p-8 text-center">
                            <span className="text-4xl block mb-2">🔌</span>
                            <p className="text-gray-400">No active browsers</p>
                            <p className="text-gray-500 text-sm mt-1">
                                Start a bot to begin streaming
                            </p>
                        </div>
                    )}

                    {/* Stream Stats */}
                    <div className="glass-panel p-4">
                        <h4 className="text-sm font-semibold text-gray-400 mb-3">Stream Stats</h4>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-500">Active Streams:</span>
                                <span className="text-cyber-cyan">{streams.length}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500">Quality:</span>
                                <span className="text-purple-400 capitalize">{streamQuality}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500">Latency:</span>
                                <span className="text-green-400">~100ms</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default LiveStream;