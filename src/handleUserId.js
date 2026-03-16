const { app, BrowserWindow, ipcMain } = require('electron');
const { execSync } = require('child_process');
const path = require('path');
const crypto = require('crypto');
const axios = require('axios');

let splashWindow = null;
let idWindow = null;
let errorWindow = null;
let pendingRetryAction = null;

function getSystemUUID() {
    try {
        const output = execSync('powershell -NoProfile -NonInteractive -Command "(Get-CimInstance Win32_ComputerSystemProduct).UUID"', { encoding: 'utf8', windowsHide: true });
        const uuid = output.trim();
        if (uuid.match(/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/i)) {
            return uuid;
        }
        throw new Error(`UUID invalido: ${uuid}`);
    } catch (error) {
        console.error('Erro ao obter UUID', error);
        return null;
    }
}

function getDiskSerial() {
    try {
        const output = execSync('powershell -NoProfile -NonInteractive -Command "(Get-CimInstance Win32_DiskDrive | Select-Object -First 1).SerialNumber"', { encoding: 'utf8', windowsHide: true });
        return output.trim();
    } catch (error) {
        return '';
    }
}

function createUserId() {
    const uuid = getSystemUUID();
    if (!uuid) return null;

    const diskSerial = getDiskSerial();
    const cpus = require('os').cpus().map(cpu => cpu.model).join('');

    const combined = `${uuid}-${diskSerial}-${cpus}`;
    const cleanId = combined.replace(/[^a-zA-Z0-9]/g, '');

    return crypto.createHash('sha256').update(cleanId).digest('hex').substring(0, 16).toUpperCase();
}

function createSplashWindow() {
    splashWindow = new BrowserWindow({
        width: 400,
        height: 300,
        frame: false,
        transparent: true,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload.js'),
            devTools: false
        }
    });

    splashWindow.loadFile(path.join(__dirname, '..', 'splash.html'));

    splashWindow.webContents.on('did-finish-load', () => {
        splashWindow.webContents.send('send-version-to-renderer', app.getVersion());
    });
}

function createIdWindow(id, remainingTime) {
    idWindow = new BrowserWindow({
        width: 320,
        height: 200,
        frame: false,
        transparent: true,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload.js'),
            devTools: false
        }
    });

    idWindow.loadFile(path.join(__dirname, '..', 'idWindow.html'));

    idWindow.once('ready-to-show', () => {
        idWindow.show();
        idWindow.webContents.send('send-id-to-renderer', id);
        idWindow.webContents.send('send-version-to-renderer', app.getVersion());
    });
}

function createErrorWindow(errorData, onRetry) {
    pendingRetryAction = onRetry;

    errorWindow = new BrowserWindow({
        width: 450,
        height: 250,
        frame: false,
        transparent: true,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload.js'),
            devTools: false
        }
    });

    errorWindow.loadFile(path.join(__dirname, '..', 'errorWindow.html'));

    errorWindow.once('ready-to-show', () => {
        errorWindow.show();
        errorWindow.webContents.send('error-data', {
            title: errorData.title,
            message: errorData.message,
            details: errorData.details,
            canRetry: !!pendingRetryAction
        });
    });
}

async function validateUserId() {
    // Permite uso irrestrito ignorando a API e o ID
    app.emit('create-main-window');
}

// IPC bindings for the error / id window management
ipcMain.on('minimize-id-window', () => {
    if (idWindow) idWindow.minimize();
});

ipcMain.on('close-error-window', () => {
    if (errorWindow) errorWindow.close();
    app.quit();
});

ipcMain.on('retry-action', () => {
    if (errorWindow) {
        errorWindow.close();
        errorWindow = null;
    }
    if (pendingRetryAction) {
        const action = pendingRetryAction;
        pendingRetryAction = null;
        action();
    }
});

// Since index.js imports this file first, we trigger it once app is ready
app.whenReady().then(() => {
    validateUserId();
});

module.exports = { validateUserId };
