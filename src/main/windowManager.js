const { BrowserWindow, app } = require('electron');
const path = require('path');
const settings = require('electron-settings');
const { appState } = require('./appState');

function createMainWindow() {
    const windowPosition = settings.getSync('windowPosition');
    const width = windowPosition?.width || 800;
    const height = windowPosition?.height || 600;

    appState.mainWindow = new BrowserWindow({
        width,
        height,
        autoHideMenuBar: true,
        frame: false,
        transparent: true,
        fullscreenable: true,
        focusable: settings.getSync('focusable') !== false,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload.js'),
            devTools: false,
            // Otimizações de performance
            nodeIntegration: false,
            contextIsolation: true,
            enableRemoteModule: false,
            // Aceleração de hardware
            hardwareAcceleration: true,
            // Reduzir uso de memória
            backgroundThrottling: true,
            // Desabilitar recursos não utilizados
            webgl: false,
            plugins: false,
            // Cache otimizado
            partition: 'persist:overlay'
        },
        // Otimizações adicionais
        show: false, // Não mostrar até estar pronto
        backgroundColor: '#00000000', // Transparente
        hasShadow: false, // Sem sombra para economizar recursos
        skipTaskbar: true
    });

    if (windowPosition && windowPosition.x && windowPosition.y) {
        appState.mainWindow.setPosition(windowPosition.x, windowPosition.y);
    }

    appState.mainWindow.loadFile(path.join(__dirname, '..', 'overlay.html'));

    appState.mainWindow.once('ready-to-show', () => {
        appState.mainWindow.show();
        appState.mainWindow.setSkipTaskbar(true);
        appState.mainWindow.setAlwaysOnTop(true, 'screen-saver');
        appState.mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

        appState.mainWindow.webContents.send('send-gameMode-to-renderer', appState.gameMode);
        appState.mainWindow.webContents.send('send-subMode-to-renderer', appState.subMode);
        appState.mainWindow.webContents.send('send-version-to-renderer', app.getVersion());
        
        // Otimizações de performance após carregar
        optimizePerformance();
    });

    // Debounce para salvar posição (evitar muitas escritas)
    let savePositionTimeout = null;
    appState.mainWindow.on('move', () => {
        if (savePositionTimeout) clearTimeout(savePositionTimeout);
        savePositionTimeout = setTimeout(() => {
            const [x, y] = appState.mainWindow.getPosition();
            const [w, h] = appState.mainWindow.getSize();
            settings.setSync('windowPosition', { x, y, width: w, height: h });
        }, 500); // Salva apenas 500ms após parar de mover
    });

    // Limpar cache quando a janela for fechada
    appState.mainWindow.on('closed', () => {
        console.log('[WINDOW] Janela fechada - limpando cache');
        if (savePositionTimeout) clearTimeout(savePositionTimeout);
        appState.rawPlayerCache = {};
        appState.playerTeamColors = {};
        appState.leaderboardPlayers = [];
        appState.lastNameList = null;
        appState.lastMatchId = null;
        appState.injectedPid = null;
        appState.mainWindow = null;
    });

    return appState.mainWindow;
}

/**
 * Otimizações de performance para reduzir uso de memória e CPU
 */
function optimizePerformance() {
    if (!appState.mainWindow || appState.mainWindow.isDestroyed()) return;
    
    const webContents = appState.mainWindow.webContents;
    
    // Limpar cache periodicamente (a cada 5 minutos)
    setInterval(() => {
        if (webContents && !webContents.isDestroyed()) {
            webContents.session.clearCache().then(() => {
                console.log('[PERFORMANCE] Cache limpo');
            }).catch(() => {});
        }
    }, 5 * 60 * 1000);
    
    // Coletar garbage quando a janela estiver oculta
    appState.mainWindow.on('hide', () => {
        if (webContents && !webContents.isDestroyed()) {
            // Forçar coleta de lixo após 1 segundo
            setTimeout(() => {
                if (global.gc) {
                    global.gc();
                    console.log('[PERFORMANCE] Garbage collection executado');
                }
            }, 1000);
        }
    });
    
    // Reduzir taxa de atualização quando não estiver em foco
    appState.mainWindow.on('blur', () => {
        if (webContents && !webContents.isDestroyed()) {
            webContents.setFrameRate(30); // 30 FPS quando não está em foco
        }
    });
    
    appState.mainWindow.on('focus', () => {
        if (webContents && !webContents.isDestroyed()) {
            webContents.setFrameRate(60); // 60 FPS quando está em foco
        }
    });
    
    console.log('[PERFORMANCE] Otimizações aplicadas');
}

module.exports = { createMainWindow };
