const fs = require('fs');
const path = require('path');
const { appState } = require('./appState');

function startSettingsWatcher() {
    const settingsPath = path.join(process.env.APPDATA, 'Nerd Overlay', 'settings.json');
    if (!fs.existsSync(settingsPath)) return;

    try {
        appState.settingsWatcher = fs.watch(settingsPath, { persistent: true }, (eventType) => {
            if (eventType === 'change') {
                // Read new settings logic
                // Currently just a placeholder because main.js didn't need it 
                // but we will keep the watcher structure to match the original
            }
        });
    } catch (e) {
        console.error('Settings watcher error:', e);
    }
}

module.exports = { startSettingsWatcher };
