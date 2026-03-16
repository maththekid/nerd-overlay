const axios = require('axios');
const { appState } = require('./appState');
const { calculateRatio } = require('./helpers');

const API_BASE_URL = 'https://mush.com.br/api';

// Controle de requisições por jogador
const requestAttempts = {};

// Cache de requisições com TTL (Time To Live)
const requestCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

/**
 * Limpa cache expirado periodicamente
 */
setInterval(() => {
    const now = Date.now();
    let cleaned = 0;
    for (const [key, value] of requestCache.entries()) {
        if (now - value.timestamp > CACHE_TTL) {
            requestCache.delete(key);
            cleaned++;
        }
    }
    if (cleaned > 0) {
        console.log(`[API CLIENT] Cache limpo: ${cleaned} entradas removidas`);
    }
}, 60 * 1000); // Limpar a cada 1 minuto

/**
 * Busca dados de um jogador da API
 * Versão otimizada: sem filas, sem delays, requisições diretas e paralelas
 * @param {string} username - Nome do jogador
 */
async function fetchPlayerData(username) {
    const startTime = Date.now();
    
    // 1. Verificar cache primeiro (retorno imediato se encontrado)
    const cacheKey = `${username}_${appState.gameMode}_${appState.subMode}`;
    const cached = requestCache.get(cacheKey);
    
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        console.log(`[API CLIENT] Cache hit para ${username} (${Math.round((Date.now() - cached.timestamp) / 1000)}s)`);
        appState.rawPlayerCache[username] = cached.data;
        if (appState.mainWindow) {
            appState.mainWindow.webContents.send('lastNameList', appState.rawPlayerCache);
        }
        return;
    }
    
    // 2. Verificar limite de tentativas (máximo 2 tentativas por jogador)
    if (requestAttempts[username] >= 2) {
        console.log(`[API CLIENT] Limite atingido para ${username} (${requestAttempts[username]} tentativas)`);
        return;
    }

    // 3. Incrementar contador de tentativas
    requestAttempts[username] = (requestAttempts[username] || 0) + 1;
    console.log(`[API CLIENT] Buscando ${username} (tentativa ${requestAttempts[username]}/2)`);

    try {
        // 4. Fazer requisição direta (sem await desnecessário, sem fila)
        const { data } = await axios.get(`${API_BASE_URL}/player/${username}`, {
            timeout: 6000, // Timeout de 6s para evitar travamentos
            headers: {
                'Accept-Encoding': 'gzip, deflate' // Compressão para reduzir tráfego
            }
        });
        
        const responseTime = Date.now() - startTime;
        console.log(`[API CLIENT] Resposta para ${username} em ${responseTime}ms`);

        if (data?.success) {
            // 5. Processar dados do jogador
            const stats = data.response.stats;
            const gm = appState.gameMode; // bedwars
            
            // Verificar se o jogador está banido
            const isBanned = data.response.banned === true;

            // Para bedwars, os dados estão diretamente em stats.bedwars
            const gameStats = stats?.[gm] || {};
            const level = gameStats.level || 0;
            const levelBadge = gameStats.level_badge || { format: '&7[0]', hex_color: '#aaaaaa', symbol: '✫' };

            // Buscar winstreak geral (não solo)
            const winstreak = gameStats.winstreak || 0;

            // Buscar wins, losses, kills, deaths gerais (não solo)
            const wins = gameStats.wins || 0;
            const losses = gameStats.losses || 0;
            const kills = gameStats.kills || 0;
            const deaths = gameStats.deaths || 0;
            const finalKills = gameStats.final_kills || 0;
            const finalDeaths = gameStats.final_deaths || 0;

            // FKDR vem como número grande (ex: 40500), dividir por 100
            let fkdr = gameStats.fkdr || 0;
            if (fkdr > 0) {
                fkdr = (fkdr / 100).toFixed(2);
            } else {
                // Se não tem fkdr pronto, calcular manualmente
                fkdr = finalDeaths > 0 ? (finalKills / finalDeaths).toFixed(2) : finalKills.toFixed(2);
            }

            // KDR = kills / deaths
            const kdr = deaths > 0 ? (kills / deaths).toFixed(2) : kills.toFixed(2);

            // WLR = wins / losses
            const wlr = losses > 0 ? (wins / losses).toFixed(2) : wins.toFixed(2);

            // Skin hash para gerar URL da skin
            const skinHash = data.response.skin?.hash || '';
            const skinSlim = data.response.skin?.slim || false;
            const skinUrl = skinHash
                ? `https://visage.surgeplay.com/head/32/${skinHash}${skinSlim ? '?slim' : ''}`
                : `https://visage.surgeplay.com/head/32/${data.response.account.username}`;

            // Detectar possível sniper: losses / final_deaths > 1.5
            const isSniperSuspect = finalDeaths > 0 && (losses / finalDeaths) > 1.5;

            // 6. Salvar no cache do app
            appState.rawPlayerCache[username] = {
                name: data.response.account.username,
                img: skinUrl,
                fkdr: fkdr,
                wins: wins,
                losses: losses,
                kdr: kdr,
                wlr: wlr,
                level: level,
                level_badge: levelBadge,
                winstreak: winstreak,
                banned: isBanned,
                muted: data.response.muted || false,
                nicked: isBanned, // Se está banido mas no servidor, está usando /nick
                clan: data.response.clan || null,
                first_login: data.response.first_login || null,
                bans: data.response.ban_blacklist_count || 0,
                sniper: isSniperSuspect
            };

            // 7. Salvar no cache com TTL
            requestCache.set(cacheKey, {
                data: appState.rawPlayerCache[username],
                timestamp: Date.now()
            });

            console.log(`[API CLIENT] Dados processados para ${username}`);

            // 8. Enviar atualização IMEDIATAMENTE para o frontend
            if (appState.mainWindow) {
                appState.mainWindow.webContents.send('lastNameList', appState.rawPlayerCache);
            }
        } else {
            // 9. Resposta sem sucesso - verificar se é 404 (jogador não encontrado)
            if (data?.error_code === 404 && data?.response?.message === "Not Found") {
                console.log(`[API CLIENT] Jogador ${username} não encontrado (404) - possível /nick`);

                // Criar entrada para jogador nicked com skin de Steve
                appState.rawPlayerCache[username] = {
                    name: username,
                    img: 'https://visage.surgeplay.com/head/32/8667ba71b85a4004af54457a9734eed7', // Steve skin
                    fkdr: 0,
                    wins: 0,
                    losses: 0,
                    kdr: 0,
                    wlr: 0,
                    level: 0,
                    level_badge: { format: '&7[0]', hex_color: '#aaaaaa', symbol: '✫' },
                    winstreak: 0,
                    banned: false,
                    muted: false,
                    nicked: true,
                    clan: null,
                    first_login: null,
                    bans: 0,
                    sniper: false
                };

                // Enviar atualização IMEDIATAMENTE
                if (appState.mainWindow) {
                    appState.mainWindow.webContents.send('lastNameList', appState.rawPlayerCache);
                }
            } else {
                console.log(`[API CLIENT] Resposta sem sucesso para ${username}:`, JSON.stringify(data, null, 2));
            }
        }
    } catch (e) {
        // 10. Tratamento de erros: 404, 429, timeout
        if (e.response && e.response.status === 404) {
            console.log(`[API CLIENT] Jogador ${username} não encontrado (404) - possível /nick`);

            // Criar entrada para jogador nicked
            appState.rawPlayerCache[username] = {
                name: username,
                img: 'https://visage.surgeplay.com/head/32/8667ba71b85a4004af54457a9734eed7', // Steve skin
                fkdr: 0,
                wins: 0,
                losses: 0,
                kdr: 0,
                wlr: 0,
                level: 0,
                level_badge: { format: '&7[0]', hex_color: '#aaaaaa', symbol: '✫' },
                winstreak: 0,
                banned: false,
                muted: false,
                nicked: true,
                clan: null,
                first_login: null,
                bans: 0,
                sniper: false
            };

            // Enviar atualização IMEDIATAMENTE
            if (appState.mainWindow) {
                appState.mainWindow.webContents.send('lastNameList', appState.rawPlayerCache);
            }
        } else if (e.response && e.response.status === 429) {
            console.log(`[API CLIENT] Rate limit atingido para ${username}`);
            if (appState.mainWindow) {
                appState.mainWindow.webContents.send('rate-limit-error');
            }
        } else if (e.code === 'ECONNABORTED' || e.message.includes('timeout')) {
            // Timeout - adicionar jogador com dados "carregando"
            const responseTime = Date.now() - startTime;
            console.error(`[API CLIENT] Timeout para ${username} após ${responseTime}ms`);
            
            appState.rawPlayerCache[username] = {
                name: username,
                img: `https://visage.surgeplay.com/head/32/${username}`,
                fkdr: '...',
                wins: '...',
                losses: '...',
                kdr: '...',
                wlr: '...',
                level: '...',
                level_badge: { format: '&7[...]', hex_color: '#aaaaaa', symbol: '✫' },
                winstreak: '...',
                banned: false,
                muted: false,
                nicked: false,
                clan: null,
                first_login: null,
                bans: 0,
                sniper: false,
                loading: true
            };
            
            // Enviar atualização IMEDIATAMENTE
            if (appState.mainWindow) {
                appState.mainWindow.webContents.send('lastNameList', appState.rawPlayerCache);
            }
            
            // Tentar novamente após 2 segundos se ainda não atingiu o limite
            if (requestAttempts[username] < 2) {
                setTimeout(() => {
                    console.log(`[API CLIENT] Retry para ${username}...`);
                    fetchPlayerData(username);
                }, 2000);
            }
        } else {
            console.error(`[API CLIENT] Erro ao buscar ${username}:`, e.message);
        }
    }
}

async function fetchGameData(matchId) {
    try {
        const { data } = await axios.get(`${API_BASE_URL}/game/${matchId}`, {
            timeout: 5000
        });
        if (data?.success && data.response.initial_teams) {
            const teams = data.response.initial_teams;
            for (const team of teams) {
                const color = team.team_color;
                for (const player of team.players) {
                    appState.playerTeamColors[player.username] = color;
                }
            }
        }
    } catch (e) {
        console.error('Erro ao processar dados do jogo', e.message);
    }
}

async function fetchLeaderboards() {
    try {
        const game = appState.gameMode === 'skywars_r1' ? 'skywars' : 'bedwars';
        const { data } = await axios.get(`${API_BASE_URL}/leaderboard/${game}`, {
            timeout: 10000
        });
        if (data?.success && data.response?.records) {
            // Criar mapa de username -> posição
            const leaderboardMap = {};
            data.response.records.forEach(record => {
                const username = record.account?.username;
                const pos = record.pos;
                if (username && pos) {
                    leaderboardMap[username.toLowerCase()] = {
                        [game]: pos
                    };
                }
            });

            console.log(`[API CLIENT] Leaderboard ${game} carregada:`, Object.keys(leaderboardMap).length, 'jogadores');
            return leaderboardMap;
        }
    } catch (e) {
        console.error('Erro ao buscar leaderboard:', e.message);
    }
    return {};
}

// Função para limpar contador de requisições (chamada quando cache é limpo)
function clearRequestAttempts() {
    Object.keys(requestAttempts).forEach(key => delete requestAttempts[key]);
    requestCache.clear();
    console.log('[API CLIENT] Contador de requisições e cache limpos');
}

module.exports = { fetchPlayerData, fetchGameData, fetchLeaderboards, clearRequestAttempts, API_BASE_URL };