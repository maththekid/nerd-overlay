const { appState } = require('./appState');
const { fetchPlayerData, fetchGameData, clearRequestAttempts } = require('./apiClient');

function processWordLine(line) {
    if (!appState.mainWindow) return;

    // Detectar mensagens da DLL NerdOverlay
    if (line.includes('[NerdOverlay/INFO]')) {
        // Extrair lista de jogadores: "Jogadores no lobby (X): nick1, nick2, nick3"
        const playersMatch = line.match(/Jogadores no lobby \((\d+)\): (.+)/);
        if (playersMatch) {
            const expectedCount = parseInt(playersMatch[1]);
            const rawPlayerList = playersMatch[2];
            
            // DEBUG: Logar informações sobre a linha recebida
            console.log(`[LOG PARSER] Linha recebida (${line.length} caracteres)`);
            console.log(`[LOG PARSER] Esperado: ${expectedCount} jogadores`);
            console.log(`[LOG PARSER] Lista bruta: "${rawPlayerList.substring(0, 200)}${rawPlayerList.length > 200 ? '...' : ''}"`);
            
            // Aceita qualquer caractere exceto vírgula (separador) e remove espaços em branco nas pontas
            const playerNames = rawPlayerList.split(',').map(n => n.trim()).filter(n => n.length > 0);

            console.log(`[LOG PARSER] Jogadores parseados: ${playerNames.length}/${expectedCount}`);
            
            // ALERTA: Se o número de jogadores não bate, a mensagem pode estar truncada
            if (playerNames.length < expectedCount) {
                console.warn(`[LOG PARSER] ⚠️ AVISO: Mensagem possivelmente truncada!`);
                console.warn(`[LOG PARSER] Esperado ${expectedCount} jogadores, mas só foram parseados ${playerNames.length}`);
                console.warn(`[LOG PARSER] Tamanho da linha: ${line.length} caracteres`);
                console.warn(`[LOG PARSER] Tamanho da lista: ${rawPlayerList.length} caracteres`);
                console.warn(`[LOG PARSER] Jogadores detectados: ${playerNames.join(', ')}`);
            }

            // Criar Set com os nomes dos jogadores atuais para comparação rápida
            const currentPlayers = new Set(playerNames);
            const cachedPlayers = Object.keys(appState.rawPlayerCache);

            // Remover jogadores que não estão mais na lista
            let removedCount = 0;
            cachedPlayers.forEach(username => {
                if (!currentPlayers.has(username)) {
                    delete appState.rawPlayerCache[username];
                    removedCount++;
                }
            });

            if (removedCount > 0) {
                console.log(`[CACHE] ${removedCount} jogador(es) removido(s)`);
                appState.mainWindow.webContents.send('lastNameList', appState.rawPlayerCache);
            }

            // Buscar dados apenas dos jogadores novos (que não estão no cache)
            let newPlayersCount = 0;
            playerNames.forEach((username) => {
                if (!appState.rawPlayerCache[username]) {
                    fetchPlayerData(username);
                    newPlayersCount++;
                }
            });

            if (newPlayersCount > 0) {
                console.log(`[API] Buscando dados de ${newPlayersCount} novos jogadores`);
            }
            
            console.log(`[RESUMO] Total: ${playerNames.length} | Novos: ${newPlayersCount} | Removidos: ${removedCount}`);
            return;
        }
    }

    // Check "(nick) entrou na sala"
    const joinMatch = line.match(/([\w+@#$%^&*!?.-]+) entrou na sala/);
    if (joinMatch) {
        const username = joinMatch[1];
        const cleanUsername = username.replace(/[^a-zA-Z0-9_-]+$/, '');
        
        // Só busca dados se ainda não estiver no cache
        if (!appState.rawPlayerCache[cleanUsername]) {
            fetchPlayerData(cleanUsername);
        }
        return;
    }

    // Check "(nick) saiu da sala"
    const leaveMatch = line.match(/([\w+@#$%^&*!?.-]+) saiu da sala/);
    if (leaveMatch) {
        const username = leaveMatch[1];
        const cleanUsername = username.replace(/[^a-zA-Z0-9_-]+$/, '');

        if (appState.rawPlayerCache[cleanUsername]) {
            delete appState.rawPlayerCache[cleanUsername];
            appState.mainWindow.webContents.send('lastNameList', appState.rawPlayerCache);
        }
        return;
    }

    // Check match start "Enviando para"
    const sendingMatch = line.match(/Enviando para ([\w+@#$%^&*!?.-]+)\.\.\./);
    if (sendingMatch) {
        const matchId = sendingMatch[1];
        if (matchId !== appState.lastMatchId) {
            appState.lastMatchId = matchId;
            fetchGameData(matchId);
        }
        return;
    }

    if (line.includes('O jogo iniciou!')) {
        console.log('[JOGO INICIOU] Limpando cache');
        appState.rawPlayerCache = {};
        clearRequestAttempts();
        appState.mainWindow.webContents.send('clear-table');
    }
}

module.exports = { processWordLine };
