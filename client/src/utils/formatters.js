/**
 * Format duration in milliseconds to human readable string
 */
export function formatDuration(ms) {
    if (!ms || ms < 0) return '0s';
    
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) {
        return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
        return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${seconds % 60}s`;
    } else {
        return `${seconds}s`;
    }
}

/**
 * Format cooldown time remaining
 */
export function formatCooldown(seconds) {
    if (!seconds || seconds <= 0) return 'Ready';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    const parts = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
    
    return parts.join(' ');
}

/**
 * Format number with abbreviations
 */
export function formatNumber(num) {
    if (num === null || num === undefined) return '0';
    
    if (num >= 1000000000) {
        return (num / 1000000000).toFixed(1) + 'B';
    } else if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    
    return num.toLocaleString();
}

/**
 * Format currency
 */
export function formatCurrency(amount, currency = 'USD') {
    if (amount === null || amount === undefined) return '$0.00';
    
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 4
    }).format(amount);
}

/**
 * Format percentage
 */
export function formatPercentage(value, decimals = 1) {
    if (value === null || value === undefined) return '0%';
    
    return (value * 1).toFixed(decimals) + '%';
}

/**
 * Format date to relative time
 */
export function formatRelativeTime(date) {
    if (!date) return 'N/A';
    
    const now = new Date();
    const target = new Date(date);
    const diff = now - target;
    
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 30) return target.toLocaleDateString();
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
}

/**
 * Format date to readable string
 */
export function formatDate(date, format = 'short') {
    if (!date) return 'N/A';
    
    const target = new Date(date);
    
    switch (format) {
        case 'time':
            return target.toLocaleTimeString();
        case 'date':
            return target.toLocaleDateString();
        case 'datetime':
            return target.toLocaleString();
        case 'iso':
            return target.toISOString();
        case 'short':
        default:
            return target.toLocaleDateString() + ' ' + target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
}

/**
 * Format file size
 */
export function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    
    return (bytes / Math.pow(1024, i)).toFixed(1) + ' ' + sizes[i];
}

/**
 * Format confidence score
 */
export function formatConfidence(confidence) {
    if (confidence === null || confidence === undefined) return 'N/A';
    
    const percent = (confidence * 100).toFixed(1);
    
    if (confidence >= 0.9) return { text: percent + '%', color: 'text-green-400', icon: '🟢' };
    if (confidence >= 0.7) return { text: percent + '%', color: 'text-yellow-400', icon: '🟡' };
    if (confidence >= 0.5) return { text: percent + '%', color: 'text-orange-400', icon: '🟠' };
    return { text: percent + '%', color: 'text-red-400', icon: '🔴' };
}

/**
 * Truncate string with ellipsis
 */
export function truncateString(str, maxLength = 50) {
    if (!str) return '';
    if (str.length <= maxLength) return str;
    return str.substring(0, maxLength - 3) + '...';
}

/**
 * Format token count
 */
export function formatTokens(tokens) {
    if (!tokens) return '0';
    return formatNumber(tokens);
}

/**
 * Format response time
 */
export function formatResponseTime(ms) {
    if (!ms) return 'N/A';
    
    if (ms < 1000) return ms + 'ms';
    return (ms / 1000).toFixed(2) + 's';
}

/**
 * Format success rate
 */
export function formatSuccessRate(successes, total) {
    if (!total || total === 0) return 'N/A';
    return ((successes / total) * 100).toFixed(1) + '%';
}

/**
 * Get status color class
 */
export function getStatusColor(status) {
    const colors = {
        active: 'text-green-400',
        running: 'text-green-400',
        success: 'text-green-400',
        claimed: 'text-green-400',
        solved: 'text-green-400',
        
        pending: 'text-yellow-400',
        waiting: 'text-yellow-400',
        processing: 'text-yellow-400',
        cooldown: 'text-yellow-400',
        
        failed: 'text-red-400',
        error: 'text-red-400',
        stopped: 'text-red-400',
        crashed: 'text-red-400',
        
        idle: 'text-gray-400',
        unknown: 'text-gray-400'
    };
    
    return colors[status?.toLowerCase()] || 'text-gray-400';
}