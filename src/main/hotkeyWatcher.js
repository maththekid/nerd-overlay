const fs = require('fs');
const path = require('path');
const { appState } = require('./appState');

let hotkeyWatcher = null;
let signalFilePath = null;
let configFilePath = null;
let lastSignalTime = 0;

// Inicializar watcher de hotkey
function startHotkeyWatcher() {
    // Definir caminhos dos arquivos
    const appDataPath = path.join(process.env.APPDATA, 'Nerd Overlay');
    signalFilePath = path.join(appDataPath, 'hotkey_signal.txt');
    configFilePath = path.join(appDataPath, 'hotkey_config.txt');
    
    // Garantir que o diretório existe
    if (!fs.existsSync(appDataPath)) {
        fs.mkdirSync(appDataPath, { recursive: true });
    }
    
    // Limpar arquivo de sinal se existir
    if (fs.existsSync(signalFilePath)) {
        try {
            fs.unlinkSync(signalFilePath);
        } catch (e) {
            console.error('[HOTKEY WATCHER] Erro ao limpar arquivo de sinal:', e);
        }
    }
    
    console.log('[HOTKEY WATCHER] Iniciando monitoramento de hotkey');
    console.log('[HOTKEY WATCHER] Arquivo de sinal:', signalFilePath);
    console.log('[HOTKEY WATCHER] Arquivo de config:', configFilePath);
    
    // Monitorar o diretório para detectar quando o arquivo de sinal é criado
    try {
        hotkeyWatcher = fs.watch(appDataPath, { persistent: true }, (eventType, filename) => {
            if (filename === 'hotkey_signal.txt' && eventType === 'rename') {
                // Arquivo foi criado ou deletado
                if (fs.existsSync(signalFilePath)) {
                    handleHotkeySignal();
                }
            }
        });
        
        console.log('[HOTKEY WATCHER] Watcher iniciado com sucesso');
    } catch (e) {
        console.error('[HOTKEY WATCHER] Erro ao iniciar watcher:', e);
    }
}

// Processar sinal de hotkey da DLL
function handleHotkeySignal() {
    const now = Date.now();
    
    // Debounce: ignorar sinais muito próximos (< 500ms)
    if (now - lastSignalTime < 500) {
        return;
    }
    
    lastSignalTime = now;
    
    console.log('[HOTKEY WATCHER] Sinal de hotkey detectado!');
    
    // Deletar o arquivo de sinal imediatamente
    try {
        fs.unlinkSync(signalFilePath);
    } catch (e) {
        console.error('[HOTKEY WATCHER] Erro ao deletar arquivo de sinal:', e);
    }
    
    // Alternar visibilidade da janela
    if (appState.mainWindow) {
        if (appState.mainWindow.isVisible()) {
            if (appState.mainWindow.isFocused()) {
                console.log('[HOTKEY WATCHER] Ocultando janela');
                appState.mainWindow.hide();
            } else {
                console.log('[HOTKEY WATCHER] Focando janela');
                appState.mainWindow.focus();
            }
        } else {
            console.log('[HOTKEY WATCHER] Mostrando janela');
            appState.mainWindow.show();
        }
    }
}

// Escrever configuração de hotkey para a DLL ler
function writeHotkeyConfig(hotkey) {
    if (!configFilePath) {
        const appDataPath = path.join(process.env.APPDATA, 'Nerd Overlay');
        configFilePath = path.join(appDataPath, 'hotkey_config.txt');
    }
    
    try {
        // Converter hotkey para formato que a DLL entende
        // Formato: MODIFIER+KEY (ex: CTRL+F) ou apenas KEY (ex: P)
        // Normalizar o formato removendo espaços
        const normalizedHotkey = hotkey.replace(/\s+/g, '');
        
        const config = {
            hotkey: normalizedHotkey,
            timestamp: Date.now()
        };
        
        fs.writeFileSync(configFilePath, JSON.stringify(config, null, 2), 'utf8');
        console.log('[HOTKEY WATCHER] Configuração de hotkey escrita:', normalizedHotkey);
    } catch (e) {
        console.error('[HOTKEY WATCHER] Erro ao escrever configuração:', e);
    }
}

// Parar watcher
function stopHotkeyWatcher() {
    if (hotkeyWatcher) {
        hotkeyWatcher.close();
        hotkeyWatcher = null;
        console.log('[HOTKEY WATCHER] Watcher parado');
    }
}

module.exports = {
    startHotkeyWatcher,
    stopHotkeyWatcher,
    writeHotkeyConfig
};
