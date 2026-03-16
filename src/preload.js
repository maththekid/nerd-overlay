const { contextBridge, ipcRenderer } = require('electron/renderer');

// Helper para dispatch de eventos customizados
function dispatchCustomEvent(type, detail = null) {
  window.dispatchEvent(new CustomEvent(type, { detail }));
}

function exposeElectronAPI() {
  const electronAPI = {
    // Window controls
    closeMainWindow: () => ipcRenderer.send('close-main-window'),
    minimizeMainWindow: () => ipcRenderer.send('minimize-main-window'),
    minimizeIdWindow: () => ipcRenderer.send('minimize-id-window'),

    // Window management
    adjustWindowSize: (dimensions) => ipcRenderer.send('adjust-window-size', dimensions),
    setFocusable: (isFocusable) => ipcRenderer.send('set-focusable', isFocusable),

    // Game mode
    updateGameMode: (gameMode) => ipcRenderer.send('update-gameMode', gameMode),
    updateSubMode: (subMode) => ipcRenderer.send('update-subMode', subMode),

    // Keybinds
    setPeekKeybind: (hotkey) => ipcRenderer.send('set-peek-keybind', hotkey),
    unregisterPeekKeybind: () => ipcRenderer.send('unregister-peek-keybind'),
    resetPeekKeybind: () => ipcRenderer.send('reset-peek-keybind'),

    // Opacity
    setOpacity: (opacity) => ipcRenderer.send('set-opacity', opacity),
    getOpacity: () => ipcRenderer.invoke('get-opacity'),

    // Updates
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
    downloadUpdate: () => ipcRenderer.send('download-update'),

    // Highlighted players
    setHighlightedPlayers: (players) => ipcRenderer.send('set-highlighted-players', players),
    getHighlightedPlayers: () => ipcRenderer.invoke('get-highlighted-players'),

    // DLL Injection
    getProcessList: () => ipcRenderer.invoke('get-process-list'),
    injectIntoProcess: (pid) => ipcRenderer.invoke('inject-into-process', pid),
    checkDllInjected: () => ipcRenderer.invoke('check-dll-injected'),
    fixDefenderExclusion: () => ipcRenderer.invoke('fix-defender-exclusion'),
    stopDebugLogWatcher: () => ipcRenderer.send('stop-debug-log-watcher'),
    getBufferedDebugLogs: () => ipcRenderer.invoke('get-buffered-debug-logs'),

    // Auto List Players
    setAutoListPlayers: (enabled) => ipcRenderer.send('set-auto-list-players', enabled),
    getAutoListPlayers: () => ipcRenderer.invoke('get-auto-list-players'),

    // Borderless Fullscreen
    setBorderlessFullscreen: (enabled) => ipcRenderer.send('set-borderless-fullscreen', enabled),
    getBorderlessFullscreen: () => ipcRenderer.invoke('get-borderless-fullscreen'),

    // Table Settings (ordenação e colunas visíveis)
    setTableSort: (sort) => ipcRenderer.send('set-table-sort', sort),
    getTableSort: () => ipcRenderer.invoke('get-table-sort'),
    setVisibleColumns: (gameMode, columns) =>
      ipcRenderer.send('set-visible-columns', { gameMode, columns }),
    getVisibleColumns: (gameMode) => ipcRenderer.invoke('get-visible-columns', gameMode),

    // Error Window
    closeErrorWindow: () => ipcRenderer.send('close-error-window'),
    retryAction: () => ipcRenderer.send('retry-action'),

    // Logging
    log: (message) => ipcRenderer.send('log', message),
    frontendLog: (...args) => ipcRenderer.send('frontend-log', ...args),

    // Leaderboard
    getLeaderboard: () => ipcRenderer.invoke('get-leaderboard'),
    getTableData: () => ipcRenderer.invoke('get-table-data'),
    
    // Client Info
    getClientInfo: () => ipcRenderer.invoke('get-client-info'),
  };

  contextBridge.exposeInMainWorld('electronAPI', electronAPI);
}

function setupIpcRendererListeners() {
  const listeners = [
    {
      channel: 'send-id-to-renderer',
      handler: (event, id) => dispatchCustomEvent('id-received', id),
    },
    {
      channel: 'log-detected',
      handler: (event, logPath) => dispatchCustomEvent('log-detected', logPath),
    },
    {
      channel: 'log-lost',
      handler: () => dispatchCustomEvent('log-lost'),
    },
    {
      channel: 'send-gameMode-to-renderer',
      handler: (event, gameMode) => dispatchCustomEvent('gameMode-change', gameMode),
    },
    {
      channel: 'send-subMode-to-renderer',
      handler: (event, subMode) => dispatchCustomEvent('subMode-change', subMode),
    },
    {
      channel: 'peek-keybind-change',
      handler: (event, keybind) => dispatchCustomEvent('peek-keybind-change', keybind),
    },
    {
      channel: 'data-loading',
      handler: (event, isLoading) => dispatchCustomEvent('data-loading', isLoading),
    },
    {
      channel: 'clear-table',
      handler: () => dispatchCustomEvent('clear-table'),
    },
    {
      channel: 'rate-limit-error',
      handler: () => dispatchCustomEvent('rate-limit-error'),
    },
    {
      channel: 'api-error',
      handler: (event, data) => dispatchCustomEvent('api-error', data),
    },
    {
      channel: 'send-version-to-renderer',
      handler: (event, version) => dispatchCustomEvent('version-received', version),
    },
    {
      channel: 'show-update-modal',
      handler: (event, info) => dispatchCustomEvent('show-update-modal', info),
    },
    {
      channel: 'update-progress',
      handler: (event, percent) => dispatchCustomEvent('update-progress', percent),
    },
    {
      channel: 'update-error',
      handler: () => dispatchCustomEvent('update-error'),
    },
    {
      channel: 'too-many-players',
      handler: (event, data) => dispatchCustomEvent('too-many-players', data),
    },
    {
      channel: 'process-died',
      handler: () => dispatchCustomEvent('process-died'),
    },
    {
      channel: 'leaderboard-ready',
      handler: (event, data) => dispatchCustomEvent('leaderboard-ready', data),
    },
    {
      channel: 'debug-log-line',
      handler: (event, line) => dispatchCustomEvent('debug-log-line', line),
    },
    {
      channel: 'error-data',
      handler: (event, data) => dispatchCustomEvent('error-data', data),
    },
    {
      channel: 'lastNameList',
      handler: (event, data) => dispatchCustomEvent('lastNameList', data),
    },
    {
      channel: 'client-detected',
      handler: (event, clientInfo) => dispatchCustomEvent('client-detected', clientInfo),
    },
    {
      channel: 'minecraft-window-state',
      handler: (event, windowState) => dispatchCustomEvent('minecraft-window-state', windowState),
    },
  ];

  // Registra todos os listeners de uma vez
  listeners.forEach(({ channel, handler }) => {
    ipcRenderer.on(channel, handler);
  });
}

function initialize() {
  exposeElectronAPI();
  setupIpcRendererListeners();

  // Prevenir arrasto de texto em todo o app
  window.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('dragstart', (e) => {
      e.preventDefault();
      return false;
    });
  });
}

initialize();
