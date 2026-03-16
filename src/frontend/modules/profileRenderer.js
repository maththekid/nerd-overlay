// Módulo compartilhado para renderização de perfis de jogadores
import { renderPlayerLevel, wsColor, fkdrColor, wlrColor, winsColor } from '../utils.js';

// Função para formatar tempo de jogo (segundos para horas)
export function formatPlayTime(seconds) {
  if (!seconds || seconds === 0) return '-';
  const totalHours = Math.floor(seconds / 3600);
  return `${totalHours.toLocaleString('pt-BR')}h`;
}

// Função para calcular ratio
export function calculateRatio(a, b) {
  if (!a || a === 0) return '0.00';
  if (!b || b === 0) return a.toFixed(2);
  return (a / b).toFixed(2);
}

// Função para formatar número
export function formatNumber(num) {
  if (num === undefined || num === null) return '0';
  return num.toLocaleString('pt-BR');
}

// Função para formatar data com 'hoje' e 'ontem'
export function formatDate(dateString) {
  if (!dateString) return '-';

  const date = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Compara apenas ano, mês e dia
  const isSameDay = (d1, d2) =>
    d1.getDate() === d2.getDate() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getFullYear() === d2.getFullYear();

  if (isSameDay(date, today)) {
    return 'Hoje';
  } else if (isSameDay(date, yesterday)) {
    return 'Ontem';
  } else {
    return date.toLocaleDateString('pt-BR');
  }
}

// Submodos do BedWars
const bwSubmodes = [
  { id: 'overall', name: 'Geral', prefix: '', playTimeKey: 'bedwars' },
  { id: 'solo', name: 'Solo', prefix: 'solo_', playTimeKey: 'bedwars_solo' },
  { id: 'doubles', name: 'Duplas', prefix: 'doubles_', playTimeKey: 'bedwars_doubles' },
  { id: '3v3v3v3', name: 'Trios', prefix: '3v3v3v3_', playTimeKey: 'bedwars_3v3v3v3' },
  { id: '4v4v4v4', name: 'Quartetos', prefix: '4v4v4v4_', playTimeKey: 'bedwars_4v4v4v4' },
  { id: '4s', name: '4s', prefix: '4s_', playTimeKey: 'bedwars_4s' },
  { id: 'mega', name: 'Mega', prefix: 'mega_', playTimeKey: 'bedwars_mega' },
  { id: '1v1', name: '1v1', prefix: '1v1_', playTimeKey: 'bedwars_1v1' },
  { id: '2v2', name: '2v2', prefix: '2v2_', playTimeKey: 'bedwars_2v2' },
  { id: '3v3', name: '3v3', prefix: '3v3_', playTimeKey: 'bedwars_3v3' },
  { id: '4v4', name: '4v4', prefix: '4v4_', playTimeKey: 'bedwars_4v4' },
];

// Submodos do SkyWars
const swSubmodes = [
  { id: 'overall', name: 'Geral', prefix: '', playTimeKey: 'skywars' },
  { id: 'solo', name: 'Solo', prefix: '_solo', playTimeKey: 'skywars_solo' },
  { id: 'team', name: 'Duplas', prefix: '_team', playTimeKey: 'skywars_team' },
  { id: '1v1', name: '1v1', prefix: '_1v1', playTimeKey: 'skywars_1v1' },
  { id: '2v2', name: '2v2', prefix: '_2v2', playTimeKey: 'skywars_2v2' },
];

// Renderiza o perfil do jogador em um container
export function renderPlayerProfile(player, container, idPrefix = '') {
  const {
    account,
    skin,
    clan,
    muted,
    banned,
    ban_blacklist_count,
    first_login,
    last_login,
    connected,
    stats,
    best_tag,
    discord,
  } = player;

  const skinUrl = skin
    ? `https://visage.surgeplay.com/bust/100/${skin.hash}${skin.slim ? '?slim' : ''}`
    : `https://visage.surgeplay.com/bust/100/${account.username}`;

  const firstLoginDate = formatDate(first_login);
  const lastLoginDate = connected ? '-' : formatDate(last_login);

  const bedwarsStats = stats?.bedwars || {};
  const skywarsStats = stats?.skywars_r1 || {};
  const playTimeStats = stats?.play_time || {};

  // Função para pegar stats do submodo BedWars
  const getBwStats = (prefix) => {
    if (prefix === '') {
      return {
        wins: bedwarsStats.wins,
        losses: bedwarsStats.losses,
        final_kills: bedwarsStats.final_kills,
        final_deaths: bedwarsStats.final_deaths,
        kills: bedwarsStats.kills,
        deaths: bedwarsStats.deaths,
        games_played: bedwarsStats.games_played,
        winstreak: bedwarsStats.winstreak,
        max_winstreak: bedwarsStats.max_winstreak,
      };
    }
    return {
      wins: bedwarsStats[`${prefix}wins`],
      losses: bedwarsStats[`${prefix}losses`],
      final_kills: bedwarsStats[`${prefix}final_kills`],
      final_deaths: bedwarsStats[`${prefix}final_deaths`],
      kills: bedwarsStats[`${prefix}kills`],
      deaths: bedwarsStats[`${prefix}deaths`],
      games_played: bedwarsStats[`${prefix}games_played`],
      winstreak: bedwarsStats[`${prefix}winstreak`],
      max_winstreak: bedwarsStats[`${prefix}max_winstreak`],
    };
  };

  // Função para pegar stats do submodo SkyWars
  const getSwStats = (suffix) => {
    if (suffix === '') {
      return {
        wins: skywarsStats.wins,
        losses: skywarsStats.losses,
        kills: skywarsStats.kills,
        deaths: skywarsStats.deaths,
        games_played: skywarsStats.games_played,
        winstreak: skywarsStats.winstreak,
        max_winstreak: skywarsStats.max_winstreak,
      };
    }
    return {
      wins: skywarsStats[`wins${suffix}`],
      losses: skywarsStats[`losses${suffix}`],
      kills: skywarsStats[`kills${suffix}`],
      deaths: skywarsStats[`deaths${suffix}`],
      games_played: skywarsStats[`games_played${suffix}`],
      winstreak: skywarsStats[`winstreak${suffix}`],
      max_winstreak: skywarsStats[`max_winstreak${suffix}`],
    };
  };

  // Calcular ratios gerais
  const bwFkdr = calculateRatio(bedwarsStats.final_kills, bedwarsStats.final_deaths);
  const bwWlr = calculateRatio(bedwarsStats.wins, bedwarsStats.losses);
  const bwKdr = calculateRatio(bedwarsStats.kills, bedwarsStats.deaths);
  const swKdr = calculateRatio(skywarsStats.kills, skywarsStats.deaths);
  const swWlr = calculateRatio(skywarsStats.wins, skywarsStats.losses);

  // IDs únicos para cada modal
  const bwPlaytimeId = `${idPrefix}bw-playtime`;
  const swPlaytimeId = `${idPrefix}sw-playtime`;
  const bwGridId = `${idPrefix}bw-stats-grid`;
  const swGridId = `${idPrefix}sw-stats-grid`;
  const bwTabsGame = `${idPrefix}bw`;
  const swTabsGame = `${idPrefix}sw`;

  container.innerHTML = `
    <div class="player-profile">
      <!-- Header do perfil -->
      <div class="profile-header">
        <div class="profile-skin-wrapper">
          <img src="${skinUrl}" class="profile-skin" alt="Skin">
          <div class="profile-skin-skeleton"></div>
        </div>
        <div class="profile-main-info">
          <h2 class="profile-name">
            ${account.username}
            ${clan ? `<span class="clan-tag" style="color: ${clan.tag_color}">[${clan.tag}]</span>` : ''}
          </h2>
          <div class="profile-status ${connected ? 'online' : 'offline'}">
            <span class="status-dot ${connected ? 'online' : 'offline'}"></span>
            ${connected ? 'Online' : 'Offline'}
          </div>
          <div class="profile-account-type">${
            account.type?.toLowerCase() === 'premium' ? 'Original' : 'Pirata'
          }</div>
          <div class="profile-badges">
            ${
              best_tag?.name
                ? `<span class="badge best-tag" style="color: ${
                    best_tag.color || '#55ff55'
                  }">${best_tag.name.toUpperCase()}</span>`
                : ''
            }
            ${banned ? '<span class="badge banned-player">BANIDO</span>' : ''}
            ${muted ? '<span class="badge muted">MUTADO</span>' : ''}
            ${
              ban_blacklist_count > 0
                ? `<span class="badge banned">${ban_blacklist_count} BAN(S)</span>`
                : ''
            }
          </div>
        </div>
      </div>

      <div class="profile-info">
        <div class="profile-info-grid">
          <div class="profile-info-item">
            <span class="label">Primeiro login</span>
            <span class="value">${firstLoginDate}</span>
          </div>
          <div class="profile-info-item">
            <span class="label">Clan</span>
            <span class="value">${
              clan ? `<span style="color: ${clan.tag_color}">${clan.name.toUpperCase()}</span>` : '-'
            }</span>
          </div>
          <div class="profile-info-item">
            <span class="label">Último login</span>
            <span class="value">${lastLoginDate}</span>
          </div>
          <div class="profile-info-item">
            <span class="label">Discord</span>
            <span class="value discord-wrapper">${
              discord?.name
                ? `<span class="discord-copyable" data-discord="${discord.name}" title="Clique para copiar"><span class="discord-name">${discord.name}</span><span class="copy-icon">📋</span></span>`
                : '-'
            }</span>
          </div>
          <div class="profile-info-item">
            <span class="label">Tipo</span>
            <span class="value">${
              account.type?.toLowerCase() === 'premium' ? 'Original' : 'Pirata'
            }</span>
          </div>
          <div class="profile-info-item">
            <span class="label">Tempo de jogo</span>
            <span class="value">${formatPlayTime(playTimeStats.all)}</span>
          </div>
        </div>
      </div>

      <!-- Stats BedWars -->
      <div class="profile-stats">
        <div class="stats-section" data-game="bedwars">
          <div class="stats-header">
            <img src="./assets/images/icons/bed.png" alt="BedWars">
            <h3>BedWars</h3>
            <div class="stats-level">
              ${
                bedwarsStats.level_badge
                  ? renderPlayerLevel(bedwarsStats.level_badge.format)
                  : `<span style="color: #888;">Nível ${bedwarsStats.level || 0}</span>`
              }
            </div>
            <div class="stats-playtime">
              <span class="playtime-label">⏱️</span>
              <span class="playtime-value" id="${bwPlaytimeId}">${formatPlayTime(
    playTimeStats.bedwars
  )}</span>
            </div>
          </div>
          <div class="submode-tabs" data-game="${bwTabsGame}">
            ${bwSubmodes
              .map(
                (m) =>
                  `<button class="submode-tab ${m.id === 'overall' ? 'active' : ''}" data-submode="${
                    m.id
                  }" data-prefix="${m.prefix}" data-playtime-key="${m.playTimeKey}">${m.name}</button>`
              )
              .join('')}
          </div>
          <div class="stats-grid" id="${bwGridId}">
            <div class="stat-item">
              <span class="stat-label">Vitórias</span>
              <span class="stat-value" style="color: ${winsColor(
                bedwarsStats.wins
              )}" data-stat="wins">${formatNumber(bedwarsStats.wins)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Derrotas</span>
              <span class="stat-value" data-stat="losses">${formatNumber(bedwarsStats.losses)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">WLR</span>
              <span class="stat-value" style="color: ${wlrColor(
                parseFloat(bwWlr)
              )}" data-stat="wlr">${bwWlr}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">FKDR</span>
              <span class="stat-value" style="color: ${fkdrColor(
                parseFloat(bwFkdr)
              )}" data-stat="fkdr">${bwFkdr}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Final Kills</span>
              <span class="stat-value" data-stat="final_kills">${formatNumber(
                bedwarsStats.final_kills
              )}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Final Deaths</span>
              <span class="stat-value" data-stat="final_deaths">${formatNumber(
                bedwarsStats.final_deaths
              )}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">KDR</span>
              <span class="stat-value" data-stat="kdr">${bwKdr}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Partidas</span>
              <span class="stat-value" data-stat="games_played">${formatNumber(
                bedwarsStats.games_played
              )}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Winstreak</span>
              <span class="stat-value" style="color: ${wsColor(
                bedwarsStats.winstreak
              )}" data-stat="winstreak">${formatNumber(bedwarsStats.winstreak)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Maior WS</span>
              <span class="stat-value" style="color: ${wsColor(
                bedwarsStats.max_winstreak
              )}" data-stat="max_winstreak">${formatNumber(bedwarsStats.max_winstreak)}</span>
            </div>
          </div>
        </div>

        <!-- Stats SkyWars -->
        <div class="stats-section" data-game="skywars">
          <div class="stats-header">
            <img src="./assets/images/icons/skywars.png" alt="SkyWars">
            <h3>SkyWars</h3>
            <div class="stats-level">
              ${
                skywarsStats.level_badge
                  ? renderPlayerLevel(skywarsStats.level_badge.format)
                  : `<span style="color: #888;">Nível ${skywarsStats.level || 0}</span>`
              }
            </div>
            <div class="stats-playtime">
              <span class="playtime-label">⏱️</span>
              <span class="playtime-value" id="${swPlaytimeId}">${formatPlayTime(
    playTimeStats.skywars
  )}</span>
            </div>
          </div>
          <div class="submode-tabs" data-game="${swTabsGame}">
            ${swSubmodes
              .map(
                (m) =>
                  `<button class="submode-tab ${m.id === 'overall' ? 'active' : ''}" data-submode="${
                    m.id
                  }" data-suffix="${m.prefix}" data-playtime-key="${m.playTimeKey}">${m.name}</button>`
              )
              .join('')}
          </div>
          <div class="stats-grid" id="${swGridId}">
            <div class="stat-item">
              <span class="stat-label">Vitórias</span>
              <span class="stat-value" style="color: ${winsColor(
                skywarsStats.wins
              )}" data-stat="wins">${formatNumber(skywarsStats.wins)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Derrotas</span>
              <span class="stat-value" data-stat="losses">${formatNumber(skywarsStats.losses)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">WLR</span>
              <span class="stat-value" style="color: ${wlrColor(
                parseFloat(swWlr)
              )}" data-stat="wlr">${swWlr}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">KDR</span>
              <span class="stat-value" style="color: ${fkdrColor(
                parseFloat(swKdr)
              )}" data-stat="kdr">${swKdr}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Kills</span>
              <span class="stat-value" data-stat="kills">${formatNumber(skywarsStats.kills)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Deaths</span>
              <span class="stat-value" data-stat="deaths">${formatNumber(skywarsStats.deaths)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Partidas</span>
              <span class="stat-value" data-stat="games_played">${formatNumber(
                skywarsStats.games_played
              )}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Winstreak</span>
              <span class="stat-value" style="color: ${wsColor(
                skywarsStats.winstreak
              )}" data-stat="winstreak">${formatNumber(skywarsStats.winstreak)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Maior WS</span>
              <span class="stat-value" style="color: ${wsColor(
                skywarsStats.max_winstreak
              )}" data-stat="max_winstreak">${formatNumber(skywarsStats.max_winstreak)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Adicionar eventos das tabs de submodos BedWars
  const bwTabs = container.querySelectorAll(`.submode-tabs[data-game="${bwTabsGame}"] .submode-tab`);
  bwTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      bwTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const prefix = tab.dataset.prefix;
      const playTimeKey = tab.dataset.playtimeKey;
      const stats = getBwStats(prefix);
      const grid = document.getElementById(bwGridId);
      const wlr = calculateRatio(stats.wins, stats.losses);
      const fkdr = calculateRatio(stats.final_kills, stats.final_deaths);
      const kdr = calculateRatio(stats.kills, stats.deaths);

      // Atualizar tempo de jogo do submodo
      const bwPlaytime = document.getElementById(bwPlaytimeId);
      bwPlaytime.textContent = formatPlayTime(playTimeStats[playTimeKey]);

      const winsEl = grid.querySelector('[data-stat="wins"]');
      winsEl.textContent = formatNumber(stats.wins);
      winsEl.style.color = winsColor(stats.wins);

      grid.querySelector('[data-stat="losses"]').textContent = formatNumber(stats.losses);

      const wlrEl = grid.querySelector('[data-stat="wlr"]');
      wlrEl.textContent = wlr;
      wlrEl.style.color = wlrColor(parseFloat(wlr));

      const fkdrEl = grid.querySelector('[data-stat="fkdr"]');
      fkdrEl.textContent = fkdr;
      fkdrEl.style.color = fkdrColor(parseFloat(fkdr));

      grid.querySelector('[data-stat="final_kills"]').textContent = formatNumber(stats.final_kills);
      grid.querySelector('[data-stat="final_deaths"]').textContent = formatNumber(stats.final_deaths);
      grid.querySelector('[data-stat="kdr"]').textContent = kdr;
      grid.querySelector('[data-stat="games_played"]').textContent = formatNumber(stats.games_played);

      const wsEl = grid.querySelector('[data-stat="winstreak"]');
      wsEl.textContent = formatNumber(stats.winstreak);
      wsEl.style.color = wsColor(stats.winstreak);

      const maxWsEl = grid.querySelector('[data-stat="max_winstreak"]');
      maxWsEl.textContent = formatNumber(stats.max_winstreak);
      maxWsEl.style.color = wsColor(stats.max_winstreak);
    });
  });

  // Adicionar eventos das tabs de submodos SkyWars
  const swTabs = container.querySelectorAll(`.submode-tabs[data-game="${swTabsGame}"] .submode-tab`);
  swTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      swTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const suffix = tab.dataset.suffix;
      const playTimeKey = tab.dataset.playtimeKey;
      const stats = getSwStats(suffix);
      const grid = document.getElementById(swGridId);
      const wlr = calculateRatio(stats.wins, stats.losses);
      const kdr = calculateRatio(stats.kills, stats.deaths);

      // Atualizar tempo de jogo do submodo
      const swPlaytime = document.getElementById(swPlaytimeId);
      swPlaytime.textContent = formatPlayTime(playTimeStats[playTimeKey]);

      const winsEl = grid.querySelector('[data-stat="wins"]');
      winsEl.textContent = formatNumber(stats.wins);
      winsEl.style.color = winsColor(stats.wins);

      grid.querySelector('[data-stat="losses"]').textContent = formatNumber(stats.losses);

      const wlrEl = grid.querySelector('[data-stat="wlr"]');
      wlrEl.textContent = wlr;
      wlrEl.style.color = wlrColor(parseFloat(wlr));

      const kdrEl = grid.querySelector('[data-stat="kdr"]');
      kdrEl.textContent = kdr;
      kdrEl.style.color = fkdrColor(parseFloat(kdr));

      grid.querySelector('[data-stat="kills"]').textContent = formatNumber(stats.kills);
      grid.querySelector('[data-stat="deaths"]').textContent = formatNumber(stats.deaths);
      grid.querySelector('[data-stat="games_played"]').textContent = formatNumber(stats.games_played);

      const wsEl = grid.querySelector('[data-stat="winstreak"]');
      wsEl.textContent = formatNumber(stats.winstreak);
      wsEl.style.color = wsColor(stats.winstreak);

      const maxWsEl = grid.querySelector('[data-stat="max_winstreak"]');
      maxWsEl.textContent = formatNumber(stats.max_winstreak);
      maxWsEl.style.color = wsColor(stats.max_winstreak);
    });
  });

  // Adicionar evento de copiar discord (com debounce)
  const discordElement = container.querySelector('.discord-copyable');
  if (discordElement) {
    let isCopying = false;
    const originalHTML = discordElement.innerHTML;

    discordElement.addEventListener('click', async () => {
      if (isCopying) return;
      isCopying = true;

      const discordName = discordElement.dataset.discord;
      try {
        await navigator.clipboard.writeText(discordName);
        discordElement.innerHTML = 'Copiado!';
        discordElement.classList.add('copied');
        setTimeout(() => {
          discordElement.innerHTML = originalHTML;
          discordElement.classList.remove('copied');
          isCopying = false;
        }, 1500);
      } catch (err) {
        console.error('Erro ao copiar:', err);
        isCopying = false;
      }
    });
  }

  // Listener para carregar a skin e remover skeleton
  const skinImg = container.querySelector('.profile-skin');
  if (skinImg) {
    skinImg.addEventListener('load', function () {
      this.nextElementSibling?.remove();
      this.style.opacity = '1';
    });
  }
}
