const { autoUpdater } = require('electron-updater');

function initUpdater(mainWindow) {
    autoUpdater.autoDownload = false;

    autoUpdater.on('checking-for-update', () => {
        // notify UI
    });

    autoUpdater.on('update-available', (info) => {
        if (mainWindow) {
            mainWindow.webContents.send('show-update-modal', info);
        }
    });

    autoUpdater.on('download-progress', (progressObj) => {
        if (mainWindow) {
            mainWindow.webContents.send('update-progress', progressObj.percent);
        }
    });

    autoUpdater.on('update-downloaded', () => {
        autoUpdater.quitAndInstall();
    });

    autoUpdater.on('error', (err) => {
        console.error('Update error:', err);
    });
}

function checkForUpdates() {
    autoUpdater.checkForUpdates();
}

function downloadUpdate() {
    autoUpdater.downloadUpdate();
}

module.exports = { initUpdater, checkForUpdates, downloadUpdate };
