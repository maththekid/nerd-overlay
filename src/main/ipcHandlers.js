const { app, ipcMain, globalShortcut } = require('electron');
const path = require('path');
const settings = require('electron-settings');
const { appState } = require('./appState');
const { injectDll } = require('./dllInjector');
const { fetchLeaderboards } = require('./apiClient');
const { checkForUpdates, downloadUpdate } = require('./updater');
const { writeHotkeyConfig } = require('./hotkeyWatcher');
const { startWindowStateMonitoring, stopWindowStateMonitoring } = require('./windowStateDetector');

// Estado do keybind
let currentHotkey = null;
let globalShortcutEnabled = true; // Controla se o globalShortcut está ativo

function setupIpcHandlers() {
    // Window controls
    ipcMain.on('close-main-window', () => {
        console.log('[APP] Fechando aplicação - limpando cache de jogadores');
        // Limpar cache de jogadores
        appState.rawPlayerCache = {};
        appState.playerTeamColors = {};
        appState.leaderboardPlayers = [];
        appState.lastNameList = null;
        appState.lastMatchId = null;
        appState.injectedPid = null;
        
        // Garantir que o estado de loading seja limpo
        if (appState.mainWindow && !appState.mainWindow.isDestroyed()) {
            appState.mainWindow.webContents.send('data-loading', false);
            appState.mainWindow.webContents.send('clear-table');
        }
        
        console.log('[APP] Cache limpo - encerrando aplicação');
        app.quit();
    });
    ipcMain.on('minimize-main-window', () => appState.mainWindow?.minimize());
    ipcMain.on('adjust-window-size', (event, dimensions) => {
        if (appState.mainWindow && dimensions) {
            appState.mainWindow.setSize(dimensions.width, dimensions.height);
        }
    });

    // Interaction controls
    ipcMain.on('set-focusable', (event, isFocusable) => {
        if (appState.mainWindow) {
            appState.mainWindow.setFocusable(isFocusable);
            appState.mainWindow.setSkipTaskbar(true);
        }
    });

    // Settings IPC
    ipcMain.on('set-opacity', (event, opacity) => settings.setSync('opacity', opacity));
    ipcMain.handle('get-opacity', () => settings.getSync('opacity'));

    ipcMain.on('set-auto-list-players', (event, val) => settings.setSync('autoListPlayers', val));
    ipcMain.handle('get-auto-list-players', () => settings.getSync('autoListPlayers'));

    ipcMain.on('set-borderless-fullscreen', (event, val) => settings.setSync('borderlessFullscreen', val));
    ipcMain.handle('get-borderless-fullscreen', () => settings.getSync('borderlessFullscreen'));

    ipcMain.on('set-table-sort', (event, val) => settings.setSync('tableSort', val));
    ipcMain.handle('get-table-sort', () => settings.getSync('tableSort'));

    ipcMain.on('set-visible-columns', (event, data) => settings.setSync(`visibleColumns.${data.gameMode}`, data.columns));
    ipcMain.handle('get-visible-columns', (event, gameMode) => settings.getSync(`visibleColumns.${gameMode}`));

    ipcMain.on('set-highlighted-players', (event, players) => settings.setSync('highlightedPlayers', players));
    ipcMain.handle('get-highlighted-players', () => settings.getSync('highlightedPlayers'));

    ipcMain.on('update-gameMode', (event, mode) => {
        appState.gameMode = mode;
        settings.setSync('gameMode', mode);
        appState.mainWindow.webContents.send('send-gameMode-to-renderer', mode);
        if (appState.mainWindow) appState.mainWindow.webContents.send('clear-table');
    });

    ipcMain.on('update-subMode', (event, mode) => {
        appState.subMode = mode;
        settings.setSync('subMode', mode);
        appState.mainWindow.webContents.send('send-subMode-to-renderer', mode);
        if (appState.mainWindow) appState.mainWindow.webContents.send('clear-table');
    });

    // Keybind IPC
    ipcMain.on('set-peek-keybind', (event, hotkey) => {
        currentHotkey = hotkey;
        settings.setSync('peek', hotkey);
        
        console.log('[KEYBIND] Configurando hotkey:', hotkey);
        
        // Escrever configuração para a DLL ler
        writeHotkeyConfig(hotkey);
        
        // Registrar com globalShortcut
        try {
            globalShortcut.unregisterAll();
            globalShortcut.register(hotkey, () => {
                console.log('[KEYBIND] Hotkey ativado via globalShortcut');
                if (appState.mainWindow) {
                    if (appState.mainWindow.isVisible()) {
                        if (appState.mainWindow.isFocused()) {
                            appState.mainWindow.hide();
                        } else {
                            appState.mainWindow.focus();
                        }
                    } else {
                        appState.mainWindow.show();
                    }
                }
            });
            console.log('[KEYBIND] globalShortcut registrado:', hotkey);
        } catch (e) {
            console.error('[KEYBIND] Erro ao registrar globalShortcut:', e);
        }
        
        if (appState.mainWindow) {
            appState.mainWindow.webContents.send('peek-keybind-change', hotkey);
        }
    });

    ipcMain.on('unregister-peek-keybind', () => {
        currentHotkey = null;
        globalShortcut.unregisterAll();
        settings.setSync('peek', null);
    });

    ipcMain.on('reset-peek-keybind', () => {
        const defaultHotkey = 'CONTROL + F';
        currentHotkey = defaultHotkey;
        settings.setSync('peek', defaultHotkey);
        
        // Registrar com globalShortcut
        try {
            globalShortcut.unregisterAll();
            globalShortcut.register(defaultHotkey, () => {
                if (appState.mainWindow) {
                    if (appState.mainWindow.isVisible()) appState.mainWindow.hide();
                    else appState.mainWindow.show();
                }
            });
        } catch (e) {
            console.error('[KEYBIND] Erro ao registrar globalShortcut:', e);
        }
        
        if (appState.mainWindow) {
            appState.mainWindow.webContents.send('peek-keybind-change', defaultHotkey);
        }
    });

    // Processes / Injector IPC
    const { execSync } = require('child_process');
    const { detectClientType, ClientNames } = require('./clientDetector');
    
    ipcMain.handle('get-process-list', () => {
        console.log('[PROCESS LIST] Iniciando busca por processos javaw.exe...');
        
        // Método 1: Tentar com WMIC (mais detalhado)
        try {
            console.log('[PROCESS LIST] Tentando método WMIC...');
            const output = execSync('wmic process where "name=\'javaw.exe\'" get ProcessId,WorkingSetSize,CommandLine /format:csv', { 
                encoding: 'utf8',
                maxBuffer: 10 * 1024 * 1024, // 10MB buffer
                timeout: 5000,
                windowsHide: true
            }).toString();
            
            console.log('[PROCESS LIST] WMIC output recebido, processando...');
            const lines = output.trim().split('\n').filter(line => line.trim() && !line.startsWith('Node'));
            const processes = [];

            for (const line of lines) {
                const parts = line.split(',');
                if (parts.length >= 3) {
                    const commandLine = parts[1] || '';
                    const pid = parts[2] || '';
                    const memoryBytes = parseInt(parts[3]) || 0;
                    
                    if (pid && !isNaN(parseInt(pid))) {
                        // Detectar tipo de cliente
                        const clientType = detectClientType(parseInt(pid));
                        const clientName = ClientNames[clientType] || 'Minecraft';
                        
                        // Extrair informações úteis da linha de comando
                        let title = clientName;
                        
                        // Detectar se é Minecraft pelo caminho
                        if (commandLine.includes('.minecraft')) {
                            // Tentar extrair versão
                            const versionMatch = commandLine.match(/versions[\\\/]([\d.]+)/);
                            if (versionMatch) {
                                title += ` ${versionMatch[1]}`;
                            }
                        }
                        
                        // Converter memória para MB
                        const memoryMB = Math.round(memoryBytes / (1024 * 1024));
                        
                        processes.push({ 
                            name: 'javaw.exe',
                            pid: pid.trim(),
                            title: `${title} - ${memoryMB}MB`,
                            clientType: clientType,
                            memory: memoryMB
                        });
                        
                        console.log(`[PROCESS LIST] Processo encontrado: PID ${pid.trim()}, Cliente: ${clientName}, Memória: ${memoryMB}MB`);
                    }
                }
            }
            
            // Ordenar por uso de memória (maior primeiro - geralmente é o Minecraft)
            processes.sort((a, b) => b.memory - a.memory);
            
            console.log(`[PROCESS LIST] WMIC: ${processes.length} processo(s) javaw.exe encontrado(s)`);
            if (processes.length > 0) {
                return processes;
            }
            
            // Se WMIC não encontrou nada, tentar PowerShell
            console.log('[PROCESS LIST] WMIC não retornou processos, tentando PowerShell...');
        } catch (e) {
            console.error('[PROCESS LIST] Erro no método WMIC:', e.message);
            console.log('[PROCESS LIST] Tentando método PowerShell...');
        }
        
        // Método 2: PowerShell (alternativa ao WMIC)
        try {
            const psCommand = `Get-Process -Name javaw -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64,Path | ConvertTo-Json`;
            const output = execSync(`powershell -NoProfile -Command "${psCommand}"`, {
                encoding: 'utf8',
                timeout: 5000,
                windowsHide: true
            }).toString();
            
            console.log('[PROCESS LIST] PowerShell output recebido, processando...');
            
            let psProcesses = [];
            try {
                const parsed = JSON.parse(output);
                psProcesses = Array.isArray(parsed) ? parsed : [parsed];
            } catch (e) {
                console.error('[PROCESS LIST] Erro ao parsear JSON do PowerShell:', e.message);
            }
            
            const processes = [];
            for (const proc of psProcesses) {
                if (proc && proc.Id) {
                    const pid = proc.Id;
                    const memoryBytes = proc.WorkingSet64 || 0;
                    const memoryMB = Math.round(memoryBytes / (1024 * 1024));
                    
                    // Detectar tipo de cliente
                    const clientType = detectClientType(pid);
                    const clientName = ClientNames[clientType] || 'Minecraft';
                    
                    processes.push({
                        name: 'javaw.exe',
                        pid: pid.toString(),
                        title: `${clientName} - ${memoryMB}MB`,
                        clientType: clientType,
                        memory: memoryMB
                    });
                    
                    console.log(`[PROCESS LIST] Processo encontrado: PID ${pid}, Cliente: ${clientName}, Memória: ${memoryMB}MB`);
                }
            }
            
            // Ordenar por uso de memória
            processes.sort((a, b) => b.memory - a.memory);
            
            console.log(`[PROCESS LIST] PowerShell: ${processes.length} processo(s) javaw.exe encontrado(s)`);
            if (processes.length > 0) {
                return processes;
            }
            
            console.log('[PROCESS LIST] PowerShell não retornou processos, tentando tasklist...');
        } catch (e) {
            console.error('[PROCESS LIST] Erro no método PowerShell:', e.message);
            console.log('[PROCESS LIST] Tentando método tasklist...');
        }
        
        // Método 3: Fallback simples com tasklist
        try {
            const output = execSync('tasklist /FI "IMAGENAME eq javaw.exe" /NH /FO CSV', {
                encoding: 'utf8',
                timeout: 5000,
                windowsHide: true
            }).toString();
            
            console.log('[PROCESS LIST] Tasklist output recebido, processando...');
            const lines = output.trim().split('\n');
            const processes = [];

            for (const line of lines) {
                const parts = line.split('","');
                if (parts.length >= 2) {
                    const name = parts[0].replace(/"/g, '');
                    const pid = parts[1].replace(/"/g, '');
                    if (name.toLowerCase() === 'javaw.exe') {
                        // Tentar detectar cliente mesmo sem linha de comando completa
                        const clientType = detectClientType(parseInt(pid));
                        const clientName = ClientNames[clientType] || 'Minecraft';
                        
                        processes.push({ 
                            name, 
                            pid,
                            title: `${clientName} (PID: ${pid})`,
                            clientType: clientType,
                            memory: 0
                        });
                        
                        console.log(`[PROCESS LIST] Processo encontrado: PID ${pid}, Cliente: ${clientName}`);
                    }
                }
            }
            
            console.log(`[PROCESS LIST] Tasklist: ${processes.length} processo(s) javaw.exe encontrado(s)`);
            return processes;
        } catch (e) {
            console.error('[PROCESS LIST] Erro no método tasklist:', e.message);
            console.log('[PROCESS LIST] Nenhum método funcionou, retornando lista vazia');
            return [];
        }
    });

    ipcMain.handle('check-dll-injected', () => {
        return { success: true };
    });

    ipcMain.handle('get-leaderboard', fetchLeaderboards);

    ipcMain.handle('inject-into-process', async (event, pid) => {
        const result = await injectDll(pid);
        
        // Se a injeção foi bem-sucedida, iniciar monitoramento do estado da janela
        if (result.success) {
            appState.injectedPid = pid;
            console.log('[WINDOW DETECTOR] Iniciando monitoramento para PID:', pid);
            
            startWindowStateMonitoring(pid, (windowState) => {
                handleWindowStateChange(windowState);
            });
        }
        
        return result;
    });

    // Updater IPC
    ipcMain.handle('check-for-updates', () => {
        checkForUpdates();
    });

    // Table data IPC for polling
    ipcMain.handle('get-table-data', () => {
        const playerCount = Object.keys(appState.rawPlayerCache || {}).length;
        console.log('[IPC HANDLER] get-table-data chamado - jogadores no cache:', playerCount);
        
        if (playerCount > 0) {
            console.log('[IPC HANDLER] Jogadores:', Object.keys(appState.rawPlayerCache).join(', '));
        }
        
        const data = {
            playerList: Object.values(appState.rawPlayerCache || {}),
            gameMode: appState.gameMode
        };
        return data;
    });

    ipcMain.on('download-update', () => {
        downloadUpdate();
    });

    // Fix Windows Defender - missing handler
    ipcMain.handle('fix-defender-exclusion', async () => {
        try {
            const appPath = app.isPackaged ? path.dirname(app.getPath('exe')) : app.getAppPath();
            const resPath = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), '..');
            const command = `powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', 'Add-MpPreference -ExclusionPath ''${appPath}''; Add-MpPreference -ExclusionPath ''${resPath}''' -Verb RunAs -Wait"`;

            const { execSync } = require('child_process');
            execSync(command, { windowsHide: true });
            return true;
        } catch (e) {
            console.error('Erro ao adicionar exclusão no Windows Defender:', e);
            return false;
        }
    });

    // Debug log handlers
    ipcMain.handle('get-buffered-debug-logs', () => {
        // Retorna array vazio por enquanto - o log watcher não está implementado
        return [];
    });

    ipcMain.on('stop-debug-log-watcher', () => {
        // Handler vazio - o log watcher não está implementado
    });

    // Frontend log handler - para debug
    ipcMain.on('frontend-log', (event, ...args) => {
        console.log('[FRONTEND]', ...args);
    });
    
    // Client info handler - retorna informações do cliente detectado
    ipcMain.handle('get-client-info', () => {
        return {
            type: appState.clientType,
            name: appState.clientName,
            logPath: appState.logFilePath
        };
    });

}

// Função para inicializar keybind salvo
function initializeSavedKeybind() {
    const savedHotkey = settings.getSync('peek');
    if (savedHotkey) {
        console.log('[KEYBIND] Inicializando keybind salvo:', savedHotkey);
        currentHotkey = savedHotkey;
        
        // Registrar com globalShortcut
        try {
            globalShortcut.register(savedHotkey, () => {
                if (appState.mainWindow) {
                    if (appState.mainWindow.isVisible()) {
                        if (appState.mainWindow.isFocused()) {
                            appState.mainWindow.hide();
                        } else {
                            appState.mainWindow.focus();
                        }
                    } else {
                        appState.mainWindow.show();
                    }
                }
            });
            globalShortcutEnabled = true;
            console.log('[KEYBIND] globalShortcut inicializado:', savedHotkey);
        } catch (e) {
            console.error('[KEYBIND] Erro ao inicializar globalShortcut:', e);
        }
        
        // Enviar para o renderer
        if (appState.mainWindow) {
            appState.mainWindow.webContents.send('peek-keybind-change', savedHotkey);
        }
    } else {
        // Usar keybind padrão
        const defaultHotkey = 'CONTROL + F';
        console.log('[KEYBIND] Nenhum keybind salvo, usando padrão:', defaultHotkey);
        currentHotkey = defaultHotkey;
        settings.setSync('peek', defaultHotkey);
        
        try {
            globalShortcut.register(defaultHotkey, () => {
                if (appState.mainWindow) {
                    if (appState.mainWindow.isVisible()) appState.mainWindow.hide();
                    else appState.mainWindow.show();
                }
            });
            globalShortcutEnabled = true;
        } catch (e) {
            console.error('[KEYBIND] Erro ao registrar keybind padrão:', e);
        }
        
        if (appState.mainWindow) {
            appState.mainWindow.webContents.send('peek-keybind-change', defaultHotkey);
        }
    }
}

/**
 * Gerencia mudanças no estado da janela do Minecraft
 * Desabilita globalShortcut em fullscreen, habilita em windowed/borderless
 */
function handleWindowStateChange(windowState) {
    if (typeof windowState === 'string') {
        windowState = { state: windowState, focused: false };
    }
    
    console.log('[WINDOW DETECTOR] Estado atual:', windowState);
    
    // Enviar estado para o renderer (para debug/UI)
    if (appState.mainWindow && !appState.mainWindow.isDestroyed()) {
        appState.mainWindow.webContents.send('minecraft-window-state', windowState);
    }
    
    // Gerenciar globalShortcut baseado no estado
    if (windowState.state === 'fullscreen') {
        // Em fullscreen, desabilitar globalShortcut (DLL vai capturar)
        if (globalShortcutEnabled && currentHotkey) {
            console.log('[KEYBIND] Minecraft em fullscreen - desabilitando globalShortcut');
            globalShortcut.unregister(currentHotkey);
            globalShortcutEnabled = false;
        }
    } else if (windowState.state === 'windowed' || windowState.state === 'borderless') {
        // Em windowed/borderless, habilitar globalShortcut
        if (!globalShortcutEnabled && currentHotkey) {
            console.log('[KEYBIND] Minecraft em', windowState.state, '- habilitando globalShortcut');
            try {
                globalShortcut.register(currentHotkey, () => {
                    if (appState.mainWindow) {
                        if (appState.mainWindow.isVisible()) {
                            if (appState.mainWindow.isFocused()) {
                                appState.mainWindow.hide();
                            } else {
                                appState.mainWindow.focus();
                            }
                        } else {
                            appState.mainWindow.show();
                        }
                    }
                });
                globalShortcutEnabled = true;
            } catch (e) {
                console.error('[KEYBIND] Erro ao reabilitar globalShortcut:', e);
            }
        }
    }
}

/**
 * Para o monitoramento e limpa recursos
 */
function cleanupWindowMonitoring() {
    stopWindowStateMonitoring();
    if (currentHotkey) {
        globalShortcut.unregister(currentHotkey);
    }
    globalShortcutEnabled = false;
}

module.exports = { setupIpcHandlers, initializeSavedKeybind, cleanupWindowMonitoring };
