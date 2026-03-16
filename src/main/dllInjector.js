const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');
const { notifyDllInjected } = require('./processMonitor');
const { detectClient } = require('./clientDetector');
const { appState } = require('./appState');

async function injectDll(pid) {
    try {
        const resourcesPath = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), '..');
        const injectorPath = path.join(resourcesPath, 'injector_silent.exe');
        const dllPath = path.join(resourcesPath, 'nerd_overlay.dll');

        console.log('=== DLL INJECTION DEBUG ===');
        console.log('isPackaged:', app.isPackaged);
        console.log('resourcesPath:', resourcesPath);
        console.log('injectorPath:', injectorPath);
        console.log('dllPath:', dllPath);
        console.log('injector exists:', fs.existsSync(injectorPath));
        console.log('dll exists:', fs.existsSync(dllPath));

        if (fs.existsSync(injectorPath) && fs.existsSync(dllPath)) {
            // Detectar tipo de cliente antes de injetar
            console.log('=== CLIENT DETECTION ===');
            const clientInfo = detectClient(pid);
            console.log('Cliente detectado:', clientInfo.name);
            console.log('Tipo:', clientInfo.type);
            console.log('Log path:', clientInfo.logPath);
            console.log('Log encontrado:', clientInfo.logFound);
            
            // Atualizar caminho do log no appState
            if (clientInfo.logFound) {
                appState.logFilePath = clientInfo.logPath;
                appState.clientType = clientInfo.type;
                appState.clientName = clientInfo.name;
                console.log('[DLL INJECTOR] Caminho do log atualizado para:', appState.logFilePath);
                
                // Notificar o frontend sobre o cliente detectado
                if (appState.mainWindow && !appState.mainWindow.isDestroyed()) {
                    appState.mainWindow.webContents.send('client-detected', clientInfo);
                }
            } else {
                console.warn('[DLL INJECTOR] ⚠️ Arquivo de log não encontrado! Usando caminho padrão.');
                // Manter o caminho padrão que já estava configurado
            }
            
            // Injector expects: injector.exe [PID] [DLL_PATH]
            execFile(injectorPath, [pid.toString(), dllPath], { windowsHide: true });
            
            // Notifica o monitor que a DLL foi injetada
            notifyDllInjected();
            
            return { 
                success: true, 
                code: 0,
                clientInfo: clientInfo
            };
        }
        return { success: false, code: 1, message: 'Injetor ou DLL não encontrados' };
    } catch (e) {
        console.error('DLL Injection error:', e);
        return { success: false, code: 1, message: e.message };
    }
}

module.exports = { injectDll };
