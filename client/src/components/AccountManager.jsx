import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';

function AccountManager({ socket, botStatus }) {
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingAccount, setEditingAccount] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        username: '',
        password: '',
        priority: 1,
        proxyConfig: ''
    });
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);

    useEffect(() => {
        loadAccounts();
        
        if (socket) {
            socket.on('account:added', handleAccountAdded);
            socket.on('account:updated', handleAccountUpdated);
            socket.on('account:removed', handleAccountRemoved);
            
            return () => {
                socket.off('account:added');
                socket.off('account:updated');
                socket.off('account:removed');
            };
        }
    }, [socket]);

    const loadAccounts = async () => {
        setLoading(true);
        try {
            const response = await api.get('/api/accounts');
            setAccounts(response.data || []);
        } catch (error) {
            console.error('Failed to load accounts:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAccountAdded = (account) => {
        setAccounts(prev => [account, ...prev]);
        showSuccess('Account added successfully');
    };

    const handleAccountUpdated = (account) => {
        setAccounts(prev => prev.map(a => a.id === account.id ? { ...a, ...account } : a));
        showSuccess('Account updated successfully');
    };

    const handleAccountRemoved = (accountId) => {
        setAccounts(prev => prev.filter(a => a.id !== accountId));
        showSuccess('Account removed successfully');
    };

    const showSuccess = (message) => {
        setSuccessMessage(message);
        setTimeout(() => setSuccessMessage(null), 3000);
    };

    const handleAddAccount = async (e) => {
        e.preventDefault();
        setError(null);
        
        try {
            const response = await api.post('/api/accounts', formData);
            
            if (socket) {
                socket.emit('account:add', formData);
            }
            
            setShowAddModal(false);
            resetForm();
            loadAccounts();
        } catch (error) {
            setError(error.response?.data?.message || 'Failed to add account');
        }
    };

    const handleUpdateAccount = async (e) => {
        e.preventDefault();
        setError(null);
        
        try {
            await api.put(`/api/accounts/${editingAccount.id}`, formData);
            
            if (socket) {
                socket.emit('account:update', { id: editingAccount.id, ...formData });
            }
            
            setEditingAccount(null);
            resetForm();
            loadAccounts();
        } catch (error) {
            setError(error.response?.data?.message || 'Failed to update account');
        }
    };

    const handleRemoveAccount = async (accountId) => {
        if (!confirm('Are you sure you want to remove this account?')) return;
        
        try {
            await api.delete(`/api/accounts/${accountId}`);
            
            if (socket) {
                socket.emit('account:remove', { accountId });
            }
            
            loadAccounts();
        } catch (error) {
            console.error('Failed to remove account:', error);
        }
    };

    const handleStartBot = async (accountId) => {
        try {
            await api.post('/api/bots/start', { accountId });
            showSuccess('Bot started for account');
        } catch (error) {
            console.error('Failed to start bot:', error);
        }
    };

    const handleStopBot = async (accountId) => {
        try {
            await api.post('/api/bots/stop', { accountId });
            showSuccess('Bot stopped for account');
        } catch (error) {
            console.error('Failed to stop bot:', error);
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            email: '',
            username: '',
            password: '',
            priority: 1,
            proxyConfig: ''
        });
        setError(null);
    };

    const openEditModal = (account) => {
        setEditingAccount(account);
        setFormData({
            name: account.name || '',
            email: account.email || '',
            username: account.username || '',
            password: '',
            priority: account.priority || 1,
            proxyConfig: account.proxyConfig || ''
        });
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'active': return 'cyber-badge-success';
            case 'inactive': return 'cyber-badge-warning';
            case 'banned': return 'cyber-badge-danger';
            case 'error': return 'cyber-badge-danger';
            default: return 'cyber-badge';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyber-cyan text-glow-cyan">
                    👥 Account Manager
                </h2>
                <button
                    onClick={() => setShowAddModal(true)}
                    className="cyber-button"
                >
                    ➕ Add Account
                </button>
            </div>

            {/* Success Message */}
            {successMessage && (
                <div className="bg-green-900/30 border border-green-500/30 rounded-lg p-4 text-green-400 animate-fade-in">
                    ✅ {successMessage}
                </div>
            )}

            {/* Accounts Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {accounts.map((account) => (
                    <div key={account.id} className="glass-panel p-6 hover:border-cyber-cyan/30 transition-all">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full bg-cyber-blue flex items-center justify-center">
                                    <span className="text-cyber-cyan font-bold text-lg">
                                        {account.name?.charAt(0)?.toUpperCase() || '?'}
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-white font-medium">{account.name}</h3>
                                    <p className="text-gray-500 text-xs">{account.email || 'No email'}</p>
                                </div>
                            </div>
                            <span className={getStatusColor(account.status)}>
                                {account.status}
                            </span>
                        </div>

                        <div className="space-y-2 text-sm mb-4">
                            <div className="flex justify-between">
                                <span className="text-gray-400">Username:</span>
                                <span className="text-white">{account.username || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Priority:</span>
                                <span className="text-yellow-400">{account.priority}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Sessions:</span>
                                <span className="text-cyber-cyan">{account.maxSessions || 1}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Has Session:</span>
                                <span className={account.hasSession ? 'text-green-400' : 'text-red-400'}>
                                    {account.hasSession ? '✅' : '❌'}
                                </span>
                            </div>
                        </div>

                        <div className="flex space-x-2">
                            <button
                                onClick={() => openEditModal(account)}
                                className="cyber-button flex-1 text-xs"
                            >
                                ✏️ Edit
                            </button>
                            {account.status === 'active' ? (
                                <button
                                    onClick={() => handleStopBot(account.id)}
                                    className="cyber-button-danger flex-1 text-xs"
                                >
                                    ⏹ Stop
                                </button>
                            ) : (
                                <button
                                    onClick={() => handleStartBot(account.id)}
                                    className="cyber-button-success flex-1 text-xs"
                                >
                                    ▶️ Start
                                </button>
                            )}
                            <button
                                onClick={() => handleRemoveAccount(account.id)}
                                className="px-3 py-2 rounded-lg bg-red-900/30 text-red-400 hover:bg-red-900/50 text-xs"
                            >
                                🗑️
                            </button>
                        </div>
                    </div>
                ))}

                {accounts.length === 0 && !loading && (
                    <div className="col-span-full glass-panel p-12 text-center">
                        <span className="text-6xl block mb-4">👥</span>
                        <p className="text-gray-400 text-lg">No accounts added yet</p>
                        <p className="text-gray-500 mt-2">Add your first account to get started</p>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="cyber-button mt-4"
                        >
                            ➕ Add Account
                        </button>
                    </div>
                )}
            </div>

            {/* Add/Edit Modal */}
            {(showAddModal || editingAccount) && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
                    <div className="glass-panel p-6 w-full max-w-md mx-4 animate-fade-in">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-bold text-white">
                                {editingAccount ? '✏️ Edit Account' : '➕ Add Account'}
                            </h3>
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    setEditingAccount(null);
                                    resetForm();
                                }}
                                className="text-gray-400 hover:text-white text-2xl"
                            >
                                ✕
                            </button>
                        </div>

                        {error && (
                            <div className="bg-red-900/30 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm mb-4">
                                {error}
                            </div>
                        )}

                        <form onSubmit={editingAccount ? handleUpdateAccount : handleAddAccount} className="space-y-4">
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Name *</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="cyber-input"
                                    required
                                    placeholder="Account name"
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Email</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="cyber-input"
                                    placeholder="email@example.com"
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Username</label>
                                <input
                                    type="text"
                                    value={formData.username}
                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                    className="cyber-input"
                                    placeholder="Username"
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">
                                    Password {editingAccount ? '(leave blank to keep current)' : '*'}
                                </label>
                                <input
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="cyber-input"
                                    placeholder="Password"
                                    required={!editingAccount}
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Priority</label>
                                <select
                                    value={formData.priority}
                                    onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) })}
                                    className="cyber-input"
                                >
                                    <option value="1">High</option>
                                    <option value="2">Medium</option>
                                    <option value="3">Low</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-1">Proxy (optional)</label>
                                <input
                                    type="text"
                                    value={formData.proxyConfig}
                                    onChange={(e) => setFormData({ ...formData, proxyConfig: e.target.value })}
                                    className="cyber-input"
                                    placeholder="http://user:pass@host:port"
                                />
                            </div>
                            <div className="flex space-x-3">
                                <button type="submit" className="cyber-button-success flex-1">
                                    {editingAccount ? '💾 Update' : '➕ Add'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddModal(false);
                                        setEditingAccount(null);
                                        resetForm();
                                    }}
                                    className="cyber-button flex-1"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AccountManager;