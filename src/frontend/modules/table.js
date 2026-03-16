// Módulo de tabela de jogadores
import { renderPlayerLevel, winsColor, wlrColor, fkdrColor, wsColor, isFreshAccount } from '../utils.js';
import { getHighlightedPlayers } from './settings.js';
import { getCurrentGameMode } from './gameMode.js';

// Estado global para ordenação e colunas
let currentSort = { column: 'level', direction: 'desc' };
let currentData = null;
let visibleColumns = ['ws', 'fkdr', 'kdr', 'wlr', 'wins', 'losses'];
let leaderboardMap = {}; // { username: { bedwars?: pos, skywars?: pos } }

// Inicializa configurações da tabela
export async function initTableSettings() {
  try {
    const savedSort = await window.electronAPI.getTableSort();
    if (savedSort) {
      currentSort = savedSort;
    }
    const currentMode = getCurrentGameMode() || 'bedwars';
    const savedColumns = await window.electronAPI.getVisibleColumns(currentMode);
    if (savedColumns) {
      visibleColumns = savedColumns;
    }
    const leaderboard = await window.electronAPI.getLeaderboard();
    if (leaderboard) {
      leaderboardMap = leaderboard;
    }
  } catch (error) {
    console.error('Erro ao carregar configurações da tabela:', error);
  }
}

// Getters e Setters para configurações
export function getVisibleColumns() {
  return visibleColumns;
}

export function setVisibleColumns(columns) {
  visibleColumns = columns;
  // Não salva aqui porque já foi salvo pelo settings.js
  // Re-renderiza a tabela se houver dados (usa setTimeout para garantir que as funções já foram definidas)
  if (currentData) {
    setTimeout(() => {
      const containerElement = document.getElementById('container');
      if (containerElement) {
        containerElement.innerHTML = generateTableHTML(currentData);
        initializePlayerHeadListeners();
        initSortListeners();
        adjustWindowSizeToTable();
      }
    }, 0);
  }
}

export function updateLeaderboardMap(data) {
  if (data) {
    leaderboardMap = data;
  }
}

export function getCurrentSort() {
  return currentSort;
}

// Event delegation para clique nos nomes de jogadores
document.addEventListener('click', (e) => {
  const playerName = e.target.closest('.player-name.clickable');
  if (playerName) {
    const name = playerName.dataset.playerName;
    if (name) {
      window.dispatchEvent(new CustomEvent('open-player-modal', { detail: name }));
    }
  }
});

// Verifica se uma coluna está visível (considerando o gameMode)
function isColumnVisible(column, gameMode = null) {
  // FKDR só existe no BedWars
  if (column === 'fkdr' && gameMode === 'skywars_r1') {
    return false;
  }
  return visibleColumns.includes(column);
}

export function generateTableHTML(data) {
  currentData = data;
  const sortedList = sortPlayerList([...data.playerList], currentSort.column, currentSort.direction);

  const isCustomSort = currentSort.column !== 'level';
  const getSortClass = (column) => {
    if (currentSort.column === column) {
      return currentSort.direction === 'desc' ? 'sort-desc' : 'sort-asc';
    }
    return '';
  };

  // Gerar headers baseado nas colunas visíveis e gameMode
  let headers = '';

  if (isColumnVisible('ws', data.gameMode)) {
    headers += `<th class="sortable ${getSortClass('winstreak')}" data-sort="winstreak">WS</th>`;
  }
  if (isColumnVisible('fkdr', data.gameMode)) {
    headers += `<th class="sortable ${getSortClass('fkdr')}" data-sort="fkdr">FKDR</th>`;
  }
  if (isColumnVisible('kdr', data.gameMode)) {
    headers += `<th class="sortable ${getSortClass('kdr')}" data-sort="kdr">KDR</th>`;
  }
  if (isColumnVisible('wlr', data.gameMode)) {
    headers += `<th class="sortable ${getSortClass('wlr')}" data-sort="wlr">WLR</th>`;
  }
  if (isColumnVisible('wins', data.gameMode)) {
    headers += `<th class="sortable ${getSortClass('wins')}" data-sort="wins">WINS</th>`;
  }
  if (isColumnVisible('losses', data.gameMode)) {
    headers += `<th class="sortable ${getSortClass('losses')}" data-sort="losses">LOSSES</th>`;
  }

  return `
    <table id="table">
      <thead>
        <tr>
          <th id="players">
            <span id="players-wrapper">
              ${data.playerList.length}
              ${data.playerList.length === 1 ? 'JOGADOR' : 'JOGADORES'}
              ${isCustomSort ? '<span id="reset-sort" title="Voltar para ordenação por level">↺</span>' : ''}
            </span>
          </th>
          ${headers}
        </tr>
      </thead>
      <tbody>
        ${sortedList.map((player) => generateTableRowHTML(player, data.gameMode)).join('')}
      </tbody>
    </table>
  `;
}

function sortPlayerList(list, column, direction) {
  // Verificar se há jogadores com times
  const hasTeams = list.some((player) => player.team_color);

  if (hasTeams) {
    // Calcular soma da stat por time (cor)
    const sumStatByColor = {};
    list.forEach((player) => {
      if (player.team_color) {
        const colorHex = player.team_color.hex;
        let val = player[column];
        if (val === '-') val = 0;
        if (typeof val === 'string') val = parseFloat(val) || 0;
        sumStatByColor[colorHex] = (sumStatByColor[colorHex] || 0) + val;
      }
    });

    return list.sort((a, b) => {
      // PRIORIDADE MÁXIMA: Jogadores com badge [nicked] vêm SEMPRE primeiro
      if (a.nicked && !b.nicked) return -1;
      if (!a.nicked && b.nicked) return 1;

      // Jogadores com time vêm primeiro
      if (a.team_color && !b.team_color) return -1;
      if (!a.team_color && b.team_color) return 1;

      // Ambos sem time: ordenar pela stat individual
      if (!a.team_color && !b.team_color) {
        let valA = a[column];
        let valB = b[column];
        if (valA === '-') valA = 0;
        if (valB === '-') valB = 0;
        if (typeof valA === 'string') valA = parseFloat(valA) || 0;
        if (typeof valB === 'string') valB = parseFloat(valB) || 0;
        return direction === 'desc' ? valB - valA : valA - valB;
      }

      // Ambos com time: ordenar por soma do time, depois agrupar, depois individual
      const sumA = sumStatByColor[a.team_color.hex];
      const sumB = sumStatByColor[b.team_color.hex];

      // Primeiro: times com maior soma da stat
      if (sumA !== sumB) {
        return direction === 'desc' ? sumB - sumA : sumA - sumB;
      }

      // Segundo: manter jogadores do mesmo time juntos
      if (a.team_color.hex !== b.team_color.hex) {
        return a.team_color.hex.localeCompare(b.team_color.hex);
      }

      // Terceiro: dentro do time, ordenar pela stat individual
      let valA = a[column];
      let valB = b[column];
      if (valA === '-') valA = 0;
      if (valB === '-') valB = 0;
      if (typeof valA === 'string') valA = parseFloat(valA) || 0;
      if (typeof valB === 'string') valB = parseFloat(valB) || 0;
      return direction === 'desc' ? valB - valA : valA - valB;
    });
  }

  // Sem times: ordenação normal
  return list.sort((a, b) => {
    // PRIORIDADE MÁXIMA: Jogadores com badge [nicked] vêm SEMPRE primeiro
    if (a.nicked && !b.nicked) return -1;
    if (!a.nicked && b.nicked) return 1;

    let valA = a[column];
    let valB = b[column];

    if (valA === '-') valA = 0;
    if (valB === '-') valB = 0;

    if (typeof valA === 'string') valA = parseFloat(valA) || 0;
    if (typeof valB === 'string') valB = parseFloat(valB) || 0;

    if (direction === 'desc') {
      return valB - valA;
    }
    return valA - valB;
  });
}

function generateTableRowHTML(player, gameMode) {
  // Verificar se o jogador está na lista de destacados
  const highlightedPlayers = getHighlightedPlayers();
  const isHighlighted = highlightedPlayers.some((p) => p.toLowerCase() === player.name.toLowerCase());
  const rowClass = isHighlighted ? 'highlighted-row' : '';

  // Gerar colunas baseado nas colunas visíveis e gameMode
  let columns = '';

  if (isColumnVisible('ws', gameMode)) {
    columns += `<td style="color: ${wsColor(player.winstreak)};">${player.winstreak}</td>`;
  }
  if (isColumnVisible('fkdr', gameMode)) {
    columns += `<td style="color: ${fkdrColor(player.fkdr)};">${player.fkdr}</td>`;
  }
  if (isColumnVisible('kdr', gameMode)) {
    columns += `<td style="color: ${fkdrColor(player.kdr)};">${player.kdr}</td>`;
  }
  if (isColumnVisible('wlr', gameMode)) {
    columns += `<td style="color: ${wlrColor(player.wlr)};">${player.wlr}</td>`;
  }
  if (isColumnVisible('wins', gameMode)) {
    const winsValue = typeof player.wins === 'number' ? player.wins.toLocaleString('pt-BR') : player.wins;
    columns += `<td style="color: ${winsColor(player.wins)};">${winsValue}</td>`;
  }
  if (isColumnVisible('losses', gameMode)) {
    const lossesValue = typeof player.losses === 'number' ? player.losses.toLocaleString('pt-BR') : player.losses;
    columns += `<td>${lossesValue}</td>`;
  }

  return `
    <tr class="${rowClass}">
      <td class="basic-info-container">
        <div class="basic-info-wrapper">
          <div class="player-head-wrapper">
            <img src="${player.img}" class="player-head" style="opacity:0;" onerror="this.style.opacity='1';this.nextElementSibling?.remove();" />
            <div class="skeleton"></div>
          </div>
          ${player.team_color
            ? `<span style="color:${player.team_color.hex};" class="team-color">[${player.team_color.initial}]</span>`
            : ''}
          ${renderPlayerLevel(player.level_badge.format)}
          <span class="player-name clickable" data-player-name="${player.name}">${player.name}</span>
        </div>
        ${player.clan ? `<span style="color: ${player.clan.tag_color};">[${player.clan.tag}]</span>` : ''}
        ${player.nicked ? '<span class="nicked">[nicked]</span>' : ''}
        ${player.bans
          ? `<span style="color:#dc4a4a;" class="careful icon-tooltip" data-tooltip="${
              player.bans
            } ban${player.bans > 1 ? 's' : ''} no servidor">#${player.bans}</span>`
          : ''}
        ${player.sniper ? '<span class="sniper icon-tooltip" data-tooltip="Possível sniper (losses/final_deaths > 1.5)">☠️</span>' : ''}
        ${player.muted ? '<span class="muted icon-tooltip" data-tooltip="Jogador mutado">&#128263;</span>' : ''}
        ${isFreshAccount(player.first_login)
          ? '<span class="careful icon-tooltip" data-tooltip="Conta criada hoje">⚠️</span>'
          : ''}
        ${(() => {
          const lb = leaderboardMap[player.name.toLowerCase()];
          if (!lb) return '';
          const parts = [];
          if (lb.bedwars) parts.push(`#${lb.bedwars} BedWars`);
          if (lb.skywars) parts.push(`#${lb.skywars} SkyWars`);
          return parts.length
            ? `<span class="leaderboard-trophy icon-tooltip" data-tooltip="${parts.join(' | ')}">🏆</span>`
            : '';
        })()}
      </td>
      ${columns}
    </tr>
  `;
}

export function initSortListeners() {
  const sortableHeaders = document.querySelectorAll('.sortable');
  sortableHeaders.forEach((header) => {
    header.addEventListener('click', () => {
      const column = header.dataset.sort;

      if (currentSort.column === column) {
        currentSort.direction = currentSort.direction === 'desc' ? 'asc' : 'desc';
      } else {
        currentSort.column = column;
        currentSort.direction = 'desc';
      }

      // Persistir ordenação
      window.electronAPI.setTableSort(currentSort);

      if (currentData) {
        const containerElement = document.getElementById('container');
        containerElement.innerHTML = generateTableHTML(currentData);
        initializePlayerHeadListeners();
        initSortListeners();
      }
    });
  });

  const resetBtn = document.getElementById('reset-sort');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      currentSort = { column: 'level', direction: 'desc' };
      // Persistir ordenação padrão
      window.electronAPI.setTableSort(currentSort);

      if (currentData) {
        const containerElement = document.getElementById('container');
        containerElement.innerHTML = generateTableHTML(currentData);
        initializePlayerHeadListeners();
        initSortListeners();
      }
    });
  }
}

export function initializePlayerHeadListeners() {
  const playerHeadElements = document.querySelectorAll('.player-head');
  playerHeadElements.forEach((playerHead) => {
    // Se a imagem já está carregada (cached), mostra imediatamente
    if (playerHead.complete && playerHead.naturalHeight !== 0) {
      playerHead.style.opacity = '1';
      const skeleton = playerHead.nextElementSibling;
      if (skeleton && skeleton.classList.contains('skeleton')) {
        skeleton.remove();
      }
    } else {
      // Adiciona listener para quando carregar
      playerHead.addEventListener('load', function () {
        this.style.opacity = '1';
        const skeleton = this.nextElementSibling;
        if (skeleton && skeleton.classList.contains('skeleton')) {
          skeleton.remove();
        }
      });
      
      // Adiciona listener para erro de carregamento
      playerHead.addEventListener('error', function () {
        console.error('[TABLE] Erro ao carregar imagem:', this.src);
        this.style.opacity = '1';
        const skeleton = this.nextElementSibling;
        if (skeleton && skeleton.classList.contains('skeleton')) {
          skeleton.remove();
        }
      });
    }
  });
}

export function adjustWindowSizeToTable() {
  const table = document.getElementById('table');
  if (table) {
    // Temporariamente remover width: 100% para calcular largura real do conteúdo
    const originalWidth = table.style.width;
    table.style.width = 'auto';

    const width = table.scrollWidth + 10;
    const height = table.scrollHeight + 10 + 33;

    // Restaurar width: 100% para preencher o espaço
    table.style.width = originalWidth;

    window.electronAPI.adjustWindowSize({ width, height });
  }
}

export function clearTable() {
  // Remove apenas o tbody (linhas de jogadores)
  const tbodyElement = document.querySelector('tbody');
  if (tbodyElement) tbodyElement.remove();

  // Atualiza o contador de jogadores no header
  const playerCountElement = document.getElementById('players');
  if (playerCountElement) {
    playerCountElement.innerHTML = `
      <span id="players-wrapper">
        0 JOGADORES
      </span>
    `;
  }

  // Remove mensagem anterior se existir
  const existingMessage = document.getElementById('press-j-message');
  if (existingMessage) existingMessage.remove();
}
