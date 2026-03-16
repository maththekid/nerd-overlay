// Módulo de handlers de eventos
import { INITIAL_MESSAGE_HTML } from '../constants.js';
import { showError } from './notification.js';
import {
  generateTableHTML,
  initSortListeners,
  initializePlayerHeadListeners,
  adjustWindowSizeToTable,
  clearTable,
} from './table.js';

// ============================================================================
// PROCESS SELECTOR STATE
// ============================================================================

let cachedProcesses = [];
let selectedPid = null;

function setState(stateId) {
  document.querySelectorAll('.injection-state').forEach((s) => s.classList.add('hidden'));
  const el = document.getElementById(stateId);
  if (el) el.classList.remove('hidden');
}

function showProcessSelector() {
  const containerElement = document.getElementById('container');
  if (!containerElement) return;

  containerElement.innerHTML = INITIAL_MESSAGE_HTML;
  setState('process-selector');
  selectedPid = null;

  attachProcessSelectorListeners();
  loadProcesses();
  window.electronAPI.setFocusable(true);
}

function attachProcessSelectorListeners() {
  document.getElementById('refresh-processes')?.addEventListener('click', () => {
    selectedPid = null;
    const injectBtn = document.getElementById('inject-btn');
    if (injectBtn) injectBtn.disabled = true;
    loadProcesses();
  });

  document.getElementById('inject-btn')?.addEventListener('click', handleInject);
  document.getElementById('back-to-selector')?.addEventListener('click', showProcessSelector);

  document.getElementById('fix-defender-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('fix-defender-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Aguardando permissão...';
    }
    const success = await window.electronAPI.fixDefenderExclusion();
    if (success) {
      if (btn) btn.textContent = 'Exclusão adicionada!';
      // Auto-retry injection after 1s
      setTimeout(() => handleInject(), 1000);
    } else {
      if (btn) {
        btn.textContent = 'Corrigir Windows Defender';
        btn.disabled = false;
      }
    }
  });
}

async function loadProcesses() {
  const processListEl = document.getElementById('process-list');
  if (!processListEl) return;

  processListEl.innerHTML =
    '<div class="process-loading">Carregando<span class="waiting-dots"></span></div>';

  cachedProcesses = await window.electronAPI.getProcessList();
  renderProcessList(cachedProcesses);
}

function renderProcessList(processes) {
  const processListEl = document.getElementById('process-list');
  if (!processListEl) return;

  if (processes.length === 0) {
    processListEl.innerHTML =
      '<div class="process-empty">Nenhum processo encontrado</div>';
    return;
  }

  processListEl.innerHTML = processes
    .map(
      (proc) => `
    <div class="process-item ${proc.pid === selectedPid ? 'selected' : ''}" data-pid="${proc.pid}">
      <div class="process-info">
        <span class="process-title">${proc.title || proc.name}</span>
        <span class="process-name">${proc.name}</span>
      </div>
    </div>
  `,
    )
    .join('');

  processListEl.querySelectorAll('.process-item').forEach((item) => {
    item.addEventListener('click', () => {
      processListEl.querySelectorAll('.process-item').forEach((i) => i.classList.remove('selected'));
      item.classList.add('selected');
      selectedPid = parseInt(item.dataset.pid);
      const injectBtn = document.getElementById('inject-btn');
      if (injectBtn) injectBtn.disabled = false;
    });

    item.addEventListener('dblclick', () => {
      selectedPid = parseInt(item.dataset.pid);
      handleInject();
    });
  });
}

async function handleInject() {
  if (!selectedPid) return;

  setState('injecting');
  try {
    const result = await window.electronAPI.injectIntoProcess(selectedPid);

    if (result.code === 0 || result.code === 3) {
      setState('dll-injected');
      // First register the listener for future lines, then pull already-buffered lines
      startDebugLogListener();
      const buffered = await window.electronAPI.getBufferedDebugLogs();
      for (const line of buffered) appendDebugLogLine(line);
      window.electronAPI.setFocusable(false);
    } else {
      const statusEl = document.getElementById('injection-status');
      if (statusEl) statusEl.textContent = result.message || 'Erro desconhecido';
      setState('injection-error');
    }
  } catch (error) {
    const statusEl = document.getElementById('injection-status');
    if (statusEl) statusEl.textContent = error.message || 'Erro interno';
    setState('injection-error');
  }
}

function startDebugLogListener() {
  window.addEventListener('debug-log-line', handleDebugLogLine);
}

function stopDebugLogListener() {
  window.removeEventListener('debug-log-line', handleDebugLogLine);
  window.electronAPI.stopDebugLogWatcher();
}

function appendDebugLogLine(text) {
  const container = document.getElementById('debug-log-container');
  if (!container) return;

  const line = document.createElement('p');
  line.className = 'debug-log-line';
  line.textContent = text;
  container.appendChild(line);

  while (container.children.length > 20) {
    container.removeChild(container.firstChild);
  }
}

function handleDebugLogLine({ detail }) {
  appendDebugLogLine(detail);
}

// ============================================================================
// PROCESS SELECTOR INIT
// ============================================================================

export function initProcessSelector() {
  // Verifica se DLL já está injetada (overlay reaberta com jogo rodando)
  window.electronAPI.checkDllInjected().then((status) => {
    if (status.injected) {
      setState('ready-message');
      const logPathEl = document.getElementById('log-path');
      if (logPathEl && status.logPath) {
        logPathEl.textContent = formatLogPath(status.logPath);
        logPathEl.title = status.logPath;
      }
      return;
    }
    showProcessSelector();
  });

  // Quando processo morre → volta ao seletor
  window.addEventListener('process-died', showProcessSelector);
}

export function formatLogPath(path) {
  let formatted = path.replace(/\//g, '\\');

  const userProfile = formatted.match(/^([A-Z]:\\Users\\[^\\]+)/i);
  if (userProfile) {
    const appDataRoaming = userProfile[1] + '\\AppData\\Roaming';
    const appDataLocal = userProfile[1] + '\\AppData\\Local';

    if (formatted.startsWith(appDataRoaming)) {
      formatted = formatted.replace(appDataRoaming, '%APPDATA%');
    } else if (formatted.startsWith(appDataLocal)) {
      formatted = formatted.replace(appDataLocal, '%LOCALAPPDATA%');
    } else if (formatted.startsWith(userProfile[1])) {
      formatted = formatted.replace(userProfile[1], '%USERPROFILE%');
    }
  }

  return formatted;
}

export function handleLogDetected({ detail }) {
  // Delay transition so remaining debug log lines have time to be polled and displayed
  setTimeout(() => {
    stopDebugLogListener();

    // Esconde todos os estados de injeção
    const injectionStates = document.querySelectorAll('.injection-state');
    injectionStates.forEach((state) => state.classList.add('hidden'));

    // Mostra o estado "pronto"
    const readyMessage = document.getElementById('ready-message');
    const logPathElement = document.getElementById('log-path');

    if (readyMessage) readyMessage.classList.remove('hidden');
    if (logPathElement && detail) {
      logPathElement.textContent = formatLogPath(detail);
      logPathElement.title = detail;
    }

    console.log('Arquivo de log detectado:', detail);
  }, 1000);
}

export function handleLogLost() {
  // Se já estamos no seletor de processo, não faz nada
  const selector = document.getElementById('process-selector');
  if (selector && !selector.classList.contains('hidden')) return;

  showProcessSelector();
  console.log('Conexão com Minecraft perdida');
}

export function handleUpdateProgress({ detail }) {
  const percent = Math.round(detail);
  const containerElement = document.getElementById('container');

  let updateSection = document.getElementById('update-section');

  if (!updateSection) {
    containerElement.innerHTML = `
      <section id="update-section">
        <p id="update-text">Baixando atualização<span id="update-dots"></span></p>
        <div id="progress-container">
          <div id="progress-bar"></div>
        </div>
        <p id="progress-percent">0%</p>
      </section>
    `;
    updateSection = document.getElementById('update-section');
  }

  const progressBar = document.getElementById('progress-bar');
  const progressPercent = document.getElementById('progress-percent');

  if (progressBar) progressBar.style.width = `${percent}%`;
  if (progressPercent) progressPercent.textContent = `${percent}%`;

  if (percent >= 100) {
    const updateText = document.getElementById('update-text');
    if (updateText) updateText.textContent = 'Instalando atualização...';
  }
}

export function handleUpdateError() {
  showError('Erro ao baixar atualização', 'Verifique sua conexão e tente novamente mais tarde.', 8000);
}

export function handleLoadingElement(event) {
  const isLoading = event.detail;
  const containerElement = document.getElementById('container');
  const loadingElement = document.getElementById('loading-container');

  if (isLoading && !loadingElement) {
    containerElement.insertAdjacentHTML(
      'beforeend',
      `<div id="loading-container">
        <p>Carregando jogadores<span id="dots"></span></p>
      </div>`
    );
  } else if (!isLoading && loadingElement) {
    loadingElement.remove();
  }
}

export function handleRateLimitError() {
  clearTable();
  const tableElement = document.getElementById('table');
  if (tableElement) tableElement.remove();

  const containerElement = document.getElementById('container');
  let seconds = 45;

  // Mostra mensagem inline com contador
  const messageElement = document.createElement('section');
  messageElement.id = 'initial-message';
  messageElement.innerHTML = `
    <div class="rate-limit-message">
      <p class="rate-limit-title">⚠ Muitas requisições</p>
      <p class="rate-limit-desc">Limite da API atingido (60 req/min)</p>
      <p class="rate-limit-timer">Aguarde <span class="countdown">${seconds}</span> segundos</p>
    </div>
  `;
  containerElement.insertAdjacentElement('beforeend', messageElement);

  const countdownElement = messageElement.querySelector('.countdown');
  const intervalId = setInterval(() => {
    seconds--;
    countdownElement.textContent = seconds;

    if (seconds <= 0) {
      clearInterval(intervalId);
      // Restaura mensagem correta baseada no estado atual
      restoreReadyMessage(containerElement);
    }
  }, 1000);
}

export function handleApiError({ detail }) {
  clearTable();
  const tableElement = document.getElementById('table');
  if (tableElement) tableElement.remove();

  const containerElement = document.getElementById('container');

  // Mostra mensagem de erro genérica
  const messageElement = document.createElement('section');
  messageElement.id = 'initial-message';
  messageElement.innerHTML = `
    <div class="api-error-message">
      <p class="api-error-title">✕ Erro ao buscar dados</p>
      <p class="api-error-desc">${detail?.message || 'Não foi possível carregar os jogadores.'}</p>
      <p class="api-error-hint">Pressione <span class="key">J</span> novamente para tentar.</p>
    </div>
  `;
  containerElement.insertAdjacentElement('beforeend', messageElement);

  // Remove a mensagem após 8 segundos e volta para mensagem inicial
  setTimeout(() => {
    if (messageElement.parentNode) {
      restoreReadyMessage(containerElement);
    }
  }, 8000);
}

// Função auxiliar para restaurar a mensagem "Pressione J"
function restoreReadyMessage(containerElement) {
  containerElement.innerHTML = `
    <section id="initial-message">
      <div id="ready-message" class="injection-state">
        <p class="ready-text">Pressione <span class="key">J</span> dentro do jogo para listar os jogadores!</p>
      </div>
    </section>
  `;
}

// Popup de muitos jogadores
let tooManyPlayersPopup = null;
let tooManyPlayersTimeout = null;

export function handleTooManyPlayers({ detail }) {
  // Remove popup anterior se existir
  if (tooManyPlayersPopup) {
    tooManyPlayersPopup.remove();
    tooManyPlayersPopup = null;
  }
  if (tooManyPlayersTimeout) {
    clearTimeout(tooManyPlayersTimeout);
    tooManyPlayersTimeout = null;
  }

  // Cria o popup
  tooManyPlayersPopup = document.createElement('div');
  tooManyPlayersPopup.id = 'too-many-players-popup';
  tooManyPlayersPopup.innerHTML = `
    <p>Lobby ignorado - <span class="count">${detail.count}</span> jogadores (máx: <span class="max">${detail.max}</span>)</p>
    <p class="sub">Necessário para não exceder o limite da API</p>
  `;
  document.body.appendChild(tooManyPlayersPopup);

  // Força reflow para animar
  tooManyPlayersPopup.offsetHeight;
  tooManyPlayersPopup.classList.add('show');

  // Remove após 5 segundos
  tooManyPlayersTimeout = setTimeout(() => {
    if (tooManyPlayersPopup) {
      tooManyPlayersPopup.classList.remove('show');
      setTimeout(() => {
        if (tooManyPlayersPopup) {
          tooManyPlayersPopup.remove();
          tooManyPlayersPopup = null;
        }
      }, 300);
    }
    tooManyPlayersTimeout = null;
  }, 5000);
}

// Armazena os dados anteriores para comparação
let previousData = null;

// Limpar previousData quando receber evento de clear-table
window.addEventListener('clear-table', () => {
  console.log('[LOAD HTML] Limpando previousData');
  previousData = null;
});

// Função auxiliar para comparar dados e verificar se houve mudança
function hasDataChanged(newData, oldData) {
  if (!oldData) return true;
  
  // Compara o JSON stringificado para detectar qualquer mudança
  return JSON.stringify(newData) !== JSON.stringify(oldData);
}

export async function loadHtml() {
  try {
    const data = await window.electronAPI.getTableData();
    
    if (!data || !data.playerList || data.playerList.length === 0) {
      // Se não há dados mas havia antes, limpa a tabela
      if (previousData && previousData.playerList && previousData.playerList.length > 0) {
        const containerElement = document.getElementById('container');
        if (containerElement) {
          containerElement.innerHTML = '';
          previousData = null;
          window.electronAPI.frontendLog('[LOAD HTML] Tabela limpa - sem dados');
        }
      }
      return;
    }

    // Verifica se os dados mudaram antes de re-renderizar
    if (!hasDataChanged(data, previousData)) {
      return; // Dados não mudaram, não precisa re-renderizar
    }

    const containerElement = document.getElementById('container');
    if (!containerElement) {
      window.electronAPI.frontendLog('[LOAD HTML] ERRO: Container element não encontrado!');
      return;
    }
    
    window.electronAPI.frontendLog('[LOAD HTML] Renderizando tabela com', data.playerList.length, 'jogadores');
    
    // Atualiza os dados anteriores
    previousData = JSON.parse(JSON.stringify(data));
    
    // generateTableHTML já atualiza currentData internamente
    containerElement.innerHTML = generateTableHTML(data);

    initializePlayerHeadListeners();
    initSortListeners();
    adjustWindowSizeToTable();
    
    window.electronAPI.frontendLog('[LOAD HTML] Tabela renderizada com sucesso!');
  } catch (error) {
    window.electronAPI.frontendLog('[LOAD HTML] ERRO:', error.message, error.stack);
  }
}
