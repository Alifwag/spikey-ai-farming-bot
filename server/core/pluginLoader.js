const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

class PluginLoader {
    constructor() {
        this.plugins = new Map();
        this.pluginDir = path.join(__dirname, '../plugins');
        this.hooks = {
            beforeReward: [],
            afterReward: [],
            beforeChallenge: [],
            afterChallenge: [],
            onError: [],
            onSuccess: []
        };
    }

    async loadPlugins() {
        logger.info('Loading plugins...');
        
        try {
            if (!fs.existsSync(this.pluginDir)) {
                fs.mkdirSync(this.pluginDir, { recursive: true });
                logger.info('Plugins directory created');
                return;
            }

            const pluginFiles = fs.readdirSync(this.pluginDir)
                .filter(file => file.endsWith('.js'));

            for (const file of pluginFiles) {
                try {
                    const pluginPath = path.join(this.pluginDir, file);
                    const Plugin = require(pluginPath);
                    const plugin = new Plugin();
                    
                    if (this.validatePlugin(plugin)) {
                        await plugin.initialize();
                        this.plugins.set(plugin.name, plugin);
                        this.registerHooks(plugin);
                        logger.info(`Plugin loaded: ${plugin.name} v${plugin.version}`);
                    }
                } catch (error) {
                    logger.error(`Failed to load plugin ${file}:`, error);
                }
            }

            logger.info(`Loaded ${this.plugins.size} plugins`);
        } catch (error) {
            logger.error('Error loading plugins:', error);
        }
    }

    validatePlugin(plugin) {
        const required = ['name', 'version', 'initialize', 'execute'];
        
        for (const prop of required) {
            if (!plugin[prop]) {
                logger.warn(`Plugin missing required property: ${prop}`);
                return false;
            }
        }
        
        return true;
    }

    registerHooks(plugin) {
        if (plugin.hooks) {
            Object.entries(plugin.hooks).forEach(([hook, handler]) => {
                if (this.hooks[hook]) {
                    this.hooks[hook].push({
                        plugin: plugin.name,
                        handler
                    });
                }
            });
        }
    }

    async executeHook(hookName, data) {
        const hooks = this.hooks[hookName] || [];
        
        for (const hook of hooks) {
            try {
                const result = await hook.handler(data);
                if (result !== undefined) {
                    data = result;
                }
            } catch (error) {
                logger.error(`Hook ${hookName} failed for plugin ${hook.plugin}:`, error);
            }
        }
        
        return data;
    }

    async executePlugin(pluginName, data) {
        const plugin = this.plugins.get(pluginName);
        
        if (!plugin) {
            logger.warn(`Plugin not found: ${pluginName}`);
            return null;
        }

        try {
            if (!plugin.enabled) {
                logger.info(`Plugin ${pluginName} is disabled`);
                return null;
            }
            
            return await plugin.execute(data);
        } catch (error) {
            logger.error(`Plugin ${pluginName} execution failed:`, error);
            return null;
        }
    }

    getPlugins() {
        const plugins = [];
        
        for (const [name, plugin] of this.plugins) {
            plugins.push({
                name: plugin.name,
                version: plugin.version,
                enabled: plugin.enabled,
                description: plugin.description
            });
        }
        
        return plugins;
    }

    enablePlugin(pluginName) {
        const plugin = this.plugins.get(pluginName);
        if (plugin) {
            plugin.enabled = true;
            logger.info(`Plugin enabled: ${pluginName}`);
            return true;
        }
        return false;
    }

    disablePlugin(pluginName) {
        const plugin = this.plugins.get(pluginName);
        if (plugin) {
            plugin.enabled = false;
            logger.info(`Plugin disabled: ${pluginName}`);
            return true;
        }
        return false;
    }

    async reloadPlugins() {
        logger.info('Reloading plugins...');
        this.plugins.clear();
        this.clearHooks();
        await this.loadPlugins();
    }

    clearHooks() {
        Object.keys(this.hooks).forEach(key => {
            this.hooks[key] = [];
        });
    }
}

const pluginLoader = new PluginLoader();

async function loadPlugins() {
    await pluginLoader.loadPlugins();
}

module.exports = { PluginLoader, pluginLoader, loadPlugins };