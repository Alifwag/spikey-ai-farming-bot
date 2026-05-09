import { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';

export function useSocket() {
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [connectionError, setConnectionError] = useState(null);
    const [reconnectAttempts, setReconnectAttempts] = useState(0);

    useEffect(() => {
        const newSocket = io(SOCKET_URL, {
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 10,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            timeout: 20000,
            autoConnect: true,
            forceNew: true
        });

        newSocket.on('connect', () => {
            console.log('Socket connected:', newSocket.id);
            setIsConnected(true);
            setConnectionError(null);
            setReconnectAttempts(0);
        });

        newSocket.on('disconnect', (reason) => {
            console.log('Socket disconnected:', reason);
            setIsConnected(false);
            
            if (reason === 'io server disconnect') {
                newSocket.connect();
            }
        });

        newSocket.on('connect_error', (error) => {
            console.error('Socket connection error:', error);
            setConnectionError(error);
            setReconnectAttempts(prev => prev + 1);
        });

        newSocket.on('reconnect', (attemptNumber) => {
            console.log('Socket reconnected after', attemptNumber, 'attempts');
            setIsConnected(true);
            setConnectionError(null);
        });

        newSocket.on('reconnect_attempt', (attemptNumber) => {
            console.log('Reconnect attempt:', attemptNumber);
            setReconnectAttempts(attemptNumber);
        });

        newSocket.on('reconnect_error', (error) => {
            console.error('Reconnect error:', error);
            setConnectionError(error);
        });

        newSocket.on('reconnect_failed', () => {
            console.error('Failed to reconnect');
            setConnectionError(new Error('Failed to reconnect after maximum attempts'));
        });

        setSocket(newSocket);

        return () => {
            if (newSocket) {
                newSocket.removeAllListeners();
                newSocket.close();
            }
        };
    }, []);

    const emit = useCallback((event, data) => {
        if (socket && isConnected) {
            socket.emit(event, data);
        } else {
            console.warn('Socket not connected, unable to emit:', event);
        }
    }, [socket, isConnected]);

    const subscribe = useCallback((event, handler) => {
        if (socket) {
            socket.on(event, handler);
            return () => socket.off(event, handler);
        }
        return () => {};
    }, [socket]);

    const reconnect = useCallback(() => {
        if (socket) {
            socket.connect();
        }
    }, [socket]);

    const disconnect = useCallback(() => {
        if (socket) {
            socket.disconnect();
        }
    }, [socket]);

    return {
        socket,
        isConnected,
        connectionError,
        reconnectAttempts,
        emit,
        subscribe,
        reconnect,
        disconnect
    };
}