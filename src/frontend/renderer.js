// Renderer principal - importa e orquestra os módulos
import {
  initSettingsModal,
  initPeekKeybind,
  initOpacityControl,
  initHighlightedPlayers,
  initAutoListToggle,
  initBorderlessToggle,
  initVisibleColumns,
} from './modules/settings.js';
import { initSearchModal } from './modules/searchModal.js';
import { initPlayerModal } from './modules/playerModal.js';
import { initUpdateModal, showUpdateModal } from './modules/updateModal.js';
import { handleGameMode, handleSubMode } from './modules/gameMode.js';
import {
  handleLogDetected,
  handleLogLost,
  handleUpdateProgress,
  handleUpdateError,
  handleLoadingElement,
  handleRateLimitError,
  handleApiError,
  handleTooManyPlayers,
  loadHtml,
  initProcessSelector,
} from './modules/handlers.js';
import { clearTable, initTableSettings, setVisibleColumns, updateLeaderboardMap } from './modules/table.js';

// Referência global para o modal de perfil
let playerModal = null;

document.addEventListener('DOMContentLoaded', async () => {
  // Registrar listeners PRIMEIRO para não perder eventos do main process
  initializeEventListeners();

  // Depois inicializar as configurações async
  try {
    await initTableSettings();
  } catch (error) {
    console.error('Erro ao inicializar configurações da tabela:', error);
  }

  initSettingsModal();
  initSearchModal();
  initUpdateModal();
  playerModal = initPlayerModal();
  initProcessSelector();
  initPeekKeybind();
  initOpacityControl();
  initHighlightedPlayers();
  initAutoListToggle();
  initBorderlessToggle();
  initVisibleColumns();
  setInterval(loadHtml, 300);
});

function initializeEventListeners() {
  // Prevenir drag de elementos
  document.addEventListener('dragstart', (event) => event.preventDefault());

  // Controles da janela
  document
    .getElementById('minimize-window-btn')
    .addEventListener('click', () => window.electronAPI.minimizeMainWindow());

  document
    .getElementById('close-window-btn')
    .addEventListener('click', () => window.electronAPI.closeMainWindow());

  // Eventos de log/conexão
  window.addEventListener('log-detected', handleLogDetected);
  window.addEventListener('log-lost', handleLogLost);
  window.addEventListener('leaderboard-ready', ({ detail }) => updateLeaderboardMap(detail));

  // Eventos de modo de jogo
  window.addEventListener('gameMode-change', handleGameMode);
  window.addEventListener('subMode-change', handleSubMode);

  // Recarregar colunas visíveis quando gameMode mudar
  window.addEventListener('gameMode-change', async ({ detail }) => {
    try {
      const columns = await window.electronAPI.getVisibleColumns(detail);
      setVisibleColumns(columns);
    } catch (error) {
      console.error('Erro ao recarregar colunas:', error);
    }
  });

  // Eventos de estado
  window.addEventListener('data-loading', handleLoadingElement);
  window.addEventListener('clear-table', clearTable);
  window.addEventListener('rate-limit-error', handleRateLimitError);
  window.addEventListener('api-error', handleApiError);
  window.addEventListener('too-many-players', handleTooManyPlayers);

  // Evento de mudança de colunas visíveis
  window.addEventListener('columns-changed', ({ detail }) => {
    if (detail) {
      setVisibleColumns(detail);
    }
  });

  // Evento para abrir modal de perfil (clique no nome do jogador)
  window.addEventListener('open-player-modal', ({ detail }) => {
    if (detail && playerModal) {
      playerModal.openModal(detail);
    }
  });

  // Eventos de keybind
  window.addEventListener('peek-keybind-change', ({ detail }) => {
    if (detail) {
      document.getElementById('peek-keybind-text').innerText = detail;
    }
  });

  // Eventos de versão
  window.addEventListener('version-received', ({ detail }) => {
    if (detail) {
      document.getElementById('version').innerText = `v${detail}`;
    }
  });

  // Eventos de atualização
  window.addEventListener('update-progress', handleUpdateProgress);
  window.addEventListener('update-error', handleUpdateError);
  window.addEventListener('show-update-modal', ({ detail }) => {
    if (detail) {
      showUpdateModal(detail);
    }
  });
}
