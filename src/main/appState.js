const settings = require('electron-settings');

const appState = {
    mainWindow: null, // assigned later by windowManager
    updating: false,
    isBlocked: false,
    isFocusable: true,
    injectedPid: null,

    rawPlayerCache: {},
    playerTeamColors: {},
    leaderboardPlayers: [],

    gameMode: settings.getSync('gameMode') || 'bedwars',
    subMode: settings.getSync('subMode') || 'overall',

    logFilePath: '',
    clientType: 'unknown', // Tipo do cliente detectado (forge, lunar, badlion, etc)
    clientName: 'Desconhecido', // Nome amigável do cliente
    settingsWatcher: null,
    savePositionTimeout: null,

    lastNameList: null,
    lastSendingToIndex: -1,
    lastGameMode: null,
    lastSubMode: null,
    lastMatchId: null,
    lastGameStartedIndex: -1,
    lastPlayingCommandIndex: -1,
    lastTooManyPlayersIndex: -1,
    teamColorsMatchId: null
};

module.exports = { appState };
