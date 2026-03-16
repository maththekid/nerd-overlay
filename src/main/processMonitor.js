const fs = require('fs');
const { appState } = require('./appState');
const { processWordLine } = require('./logParser');

let lastSize = 0;
let monitorInterval = null;
let logDetected = false;
let dllInjected = false;

function startProcessMonitor() {
    if (monitorInterval) clearInterval(monitorInterval);
    logDetected = false;
    dllInjected = false;
    
    // Resetar lastSize para o tamanho atual do arquivo
    // Isso evita processar mensagens antigas do log
    if (appState.logFilePath && fs.existsSync(appState.logFilePath)) {
        try {
            const stat = fs.statSync(appState.logFilePath);
            lastSize = stat.size;
            console.log('[PROCESS MONITOR] Iniciando do byte:', lastSize);
        } catch (e) {
            lastSize = 0;
        }
    } else {
        lastSize = 0;
    }

    monitorInterval = setInterval(() => {
        if (!appState.logFilePath || !fs.existsSync(appState.logFilePath)) return;

        try {
            // Se o log foi detectado pela primeira vez E a DLL já foi injetada, notifica o renderer
            if (!logDetected && dllInjected && appState.mainWindow) {
                logDetected = true;
                appState.mainWindow.webContents.send('log-detected', appState.logFilePath);
                console.log('Log do Minecraft detectado após injeção da DLL:', appState.logFilePath);
            }

            const stat = fs.statSync(appState.logFilePath);
            if (stat.size > lastSize) {
                const fd = fs.openSync(appState.logFilePath, 'r');
                const buffer = Buffer.alloc(stat.size - lastSize);
                fs.readSync(fd, buffer, 0, stat.size - lastSize, lastSize);
                fs.closeSync(fd);
                lastSize = stat.size;

                const lines = buffer.toString('utf8').split('\n');
                for (const line of lines) {
                    processWordLine(line);
                }
            } else if (stat.size < lastSize) {
                lastSize = stat.size; // Log rotated
            }
        } catch (e) {
            // Ignore access errors
        }
    }, 1000);
}

function stopProcessMonitor() {
    if (monitorInterval) {
        clearInterval(monitorInterval);
        monitorInterval = null;
    }
    logDetected = false;
    dllInjected = false;
    lastSize = 0;
}

function notifyDllInjected() {
    dllInjected = true;
    console.log('DLL injetada - monitor de log ativado');
}

module.exports = { startProcessMonitor, stopProcessMonitor, notifyDllInjected };
