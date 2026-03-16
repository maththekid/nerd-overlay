const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const { appState } = require('./main/appState');
const { createMainWindow } = require('./main/windowManager');
const { setupIpcHandlers, initializeSavedKeybind, cleanupWindowMonitoring } = require('./main/ipcHandlers');
const { startProcessMonitor } = require('./main/processMonitor');
const { startSettingsWatcher } = require('./main/settingsWatcher');
const { initUpdater } = require('./main/updater');
const { clearRequestAttempts } = require('./main/apiClient');
const { startHotkeyWatcher, stopHotkeyWatcher } = require('./main/hotkeyWatcher');

// ===== OTIMIZAÇÕES DE PERFORMANCE =====

// Habilitar aceleração de hardware
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-gpu-driver-bug-workarounds');

// Otimizações de memória
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512'); // Limitar heap do V8 a 512MB
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('disable-dev-shm-usage');

// Desabilitar recursos não utilizados
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

// Otimizações de rede
app.commandLine.appendSwitch('disable-http-cache');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

// Melhorar responsividade
app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder');

console.log('[PERFORMANCE] Otimizações de performance aplicadas');
console.log('[PERFORMANCE] Aceleração de hardware: HABILITADA');
console.log('[PERFORMANCE] Limite de memória V8: 512MB');

// ===== FIM DAS OTIMIZAÇÕES =====

// Ensure app data directory exists
const appDataPath = path.join(process.env.APPDATA, 'Nerd Overlay');
if (!fs.existsSync(appDataPath)) {
    fs.mkdirSync(appDataPath, { recursive: true });
}

// O logFilePath será definido automaticamente pelo clientDetector após a injeção da DLL
// Caminho padrão como fallback
appState.logFilePath = path.join(process.env.APPDATA, '.minecraft', 'logs', 'latest.log');

app.setName('Nerd Overlay');
app.setAppUserModelId('nerd-overlay');

app.on('create-main-window', () => {
    // Garantir que o cache está limpo ao criar a janela
    console.log('[APP] Inicializando aplicação - limpando cache');
    appState.rawPlayerCache = {};
    appState.playerTeamColors = {};
    appState.leaderboardPlayers = [];
    appState.lastNameList = null;
    appState.lastMatchId = null;
    appState.injectedPid = null;
    clearRequestAttempts();
    
    createMainWindow();
    setupIpcHandlers();
    
    // Inicializar keybind salvo após a janela estar pronta
    appState.mainWindow.once('ready-to-show', () => {
        initializeSavedKeybind();
    });
    
    startProcessMonitor();
    startSettingsWatcher();
    
    // Iniciar watcher de hotkey para capturar sinais da DLL
    startHotkeyWatcher();

    // Attempt initUpdater
    try {
        initUpdater(appState.mainWindow);
    } catch (e) {
        console.error('Updater not available in dev mode or failed to init');
    }
});

// Limpar cache antes de fechar a aplicação
app.on('before-quit', () => {
    console.log('[APP] before-quit - Limpando cache de jogadores');
    appState.rawPlayerCache = {};
    appState.playerTeamColors = {};
    appState.leaderboardPlayers = [];
    appState.lastNameList = null;
    appState.lastMatchId = null;
    appState.injectedPid = null;
    clearRequestAttempts();
    
    // Parar watcher de hotkey
    stopHotkeyWatcher();
    
    // Parar monitoramento de janela
    cleanupWindowMonitoring();
});

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (appState.mainWindow) {
            if (appState.mainWindow.isMinimized()) appState.mainWindow.restore();
            appState.mainWindow.focus();
        }
    });

    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') {
            app.quit();
        }
    });
}
