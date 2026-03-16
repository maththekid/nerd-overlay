// Módulo de configurações (modal de settings)
import { getCurrentGameMode } from './gameMode.js';
import { showNotification } from './notification.js';

// Estado global para saber se está editando keybind
let isEditingKeybind = false;

export function initSettingsModal() {
  const settingsButton = document.getElementById('settings-button');
  const closeModalIcon = document.getElementById('close-settings-modal-icon');
  const settingsModalContainer = document.getElementById('settings-modal-container');

  function openModal() {
    settingsModalContainer.classList.remove('modal-closing');
    settingsModalContainer.classList.add('modal-open');
    window.electronAPI.setFocusable(true);
  }

  function closeModal() {
    settingsModalContainer.classList.add('modal-closing');
    window.electronAPI.setFocusable(false);
    setTimeout(() => {
      settingsModalContainer.classList.remove('modal-open', 'modal-closing');
    }, 120);
  }

  function handleBackdropClick(event) {
    if (event.target === settingsModalContainer) closeModal();
  }

  function handleKeydown(event) {
    if (
      event.key === 'Escape' &&
      settingsModalContainer.classList.contains('modal-open') &&
      !isEditingKeybind
    ) {
      closeModal();
    }
  }

  settingsButton.addEventListener('click', openModal);
  closeModalIcon.addEventListener('click', closeModal);
  settingsModalContainer.addEventListener('click', handleBackdropClick);
  window.addEventListener('keydown', handleKeydown);
}

export function initPeekKeybind() {
  const peekKeybindTextElement = document.getElementById('peek-keybind-text');
  const feedbackElement = document.getElementById('keybind-feedback');
  const resetButton = document.getElementById('reset-keybind-btn');

  // Teclas que não devem ser usadas sozinhas (sem modificador)
  const problematicSingleKeys = ['Escape', 'Tab', 'Delete', 'Insert', 'PrintScreen'];
  let feedbackTimeout = null;
  let currentKeybind = null;
  let pendingKeybind = null;

  /**
   * Mapeia event.code para o formato Accelerator do Electron.
   * Usa event.code (tecla física) ao invés de event.key para evitar
   * problemas com caracteres alterados por Shift (ex: Shift+1 = !, mas queremos "1").
   */
  function mapToAcceleratorKey(code) {
    // Letras: KeyA → A
    if (code.startsWith('Key')) return code.slice(3);
    // Dígitos: Digit1 → 1
    if (code.startsWith('Digit')) return code.slice(5);
    // Function keys: F1-F24
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) return code;

    // Numpad
    if (code.startsWith('Numpad')) {
      const id = code.slice(6);
      if (/^[0-9]$/.test(id)) return `num${id}`;
      const numpadMap = {
        Decimal: 'numdec', Add: 'numadd', Subtract: 'numsub',
        Multiply: 'nummult', Divide: 'numdiv', Enter: 'Return',
      };
      return numpadMap[id] || null;
    }

    // Teclas especiais mapeadas para os nomes do Electron
    const specialMap = {
      Space: 'Space', Enter: 'Return', Backspace: 'Backspace',
      Delete: 'Delete', Insert: 'Insert', Tab: 'Tab',
      CapsLock: 'Capslock', NumLock: 'Numlock', ScrollLock: 'Scrolllock',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
      PrintScreen: 'PrintScreen',
      Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
      Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`',
      Comma: ',', Period: '.', Slash: '/',
      IntlBackslash: '\\', IntlRo: '/',
    };
    return specialMap[code] || null;
  }

  /**
   * Extrai os modificadores REAIS do evento de teclado.
   * Estes são os ÚNICOS modificadores que o Electron aceita no globalShortcut.
   */
  function getModifiers(event) {
    const mods = [];
    if (event.ctrlKey) mods.push('Control');
    if (event.shiftKey) mods.push('Shift');
    if (event.altKey) mods.push('Alt');
    if (event.metaKey) mods.push('Super');
    return mods;
  }

  function isModifierOnly(key) {
    return ['Control', 'Shift', 'Alt', 'Meta'].includes(key);
  }

  function isProblematicKeybind(modifiers, key) {
    if (modifiers.includes('Alt') && key === 'F4') return true;
    if (modifiers.includes('Control') && modifiers.includes('Alt') && key === 'Delete') return true;
    if (modifiers.length === 0 && problematicSingleKeys.includes(key)) return true;
    return false;
  }

  function showFeedback(message, type) {
    if (feedbackTimeout) clearTimeout(feedbackTimeout);

    feedbackElement.textContent = message;
    feedbackElement.className = type;
    feedbackElement.style.opacity = '1';

    feedbackTimeout = setTimeout(() => {
      feedbackElement.style.opacity = '0';
      setTimeout(() => {
        feedbackElement.textContent = '';
        feedbackElement.className = '';
      }, 200);
    }, 2000);
  }

  resetButton.addEventListener('click', () => {
    window.electronAPI.resetPeekKeybind();
    currentKeybind = 'CONTROL + F';
    showFeedback('✓ Padrão', 'success');
  });

  peekKeybindTextElement.addEventListener('click', clickHandler);

  window.addEventListener('peek-keybind-change', ({ detail }) => {
    if (detail) currentKeybind = detail;
  });

  function clickHandler() {
    isEditingKeybind = true;
    window.electronAPI.unregisterPeekKeybind();
    pendingKeybind = null;

    peekKeybindTextElement.classList.add('peek-keybind-text-active');
    peekKeybindTextElement.innerText = '...';

    peekKeybindTextElement.removeEventListener('click', clickHandler);
    window.addEventListener('keydown', keydownHandler);
  }

  function resetState() {
    isEditingKeybind = false;
    peekKeybindTextElement.classList.remove('peek-keybind-text-active');
    pendingKeybind = null;
    window.removeEventListener('keydown', keydownHandler);
    peekKeybindTextElement.addEventListener('click', clickHandler);
  }

  function keydownHandler(event) {
    event.preventDefault();

    // Escape: salva o combo pendente ou cancela
    if (event.key === 'Escape') {
      if (pendingKeybind) {
        window.electronAPI.setPeekKeybind(pendingKeybind);
        currentKeybind = pendingKeybind;
        peekKeybindTextElement.innerText = pendingKeybind;
        showFeedback('✓ Salvo', 'success');
      } else {
        // Nenhum combo capturado — restaura anterior
        peekKeybindTextElement.innerText = currentKeybind || 'CONTROL + F';
        if (currentKeybind) window.electronAPI.setPeekKeybind(currentKeybind);
      }
      resetState();
      return;
    }

    // Se o usuário pressionou apenas um modificador (Ctrl, Shift, Alt, Meta),
    // mostra o que está segurando e aguarda a tecla principal
    if (isModifierOnly(event.key)) {
      const mods = getModifiers(event);
      if (mods.length > 0) {
        peekKeybindTextElement.innerText = mods.join(' + ').toUpperCase() + ' + ...';
      }
      return;
    }

    // Tecla não-modificadora pressionada — captura o combo completo
    const modifiers = getModifiers(event);
    const electronKey = mapToAcceleratorKey(event.code);

    if (!electronKey) return; // Tecla desconhecida, ignora

    if (isProblematicKeybind(modifiers, electronKey)) {
      showFeedback('⚠ Combinação inválida', 'warning');
      return;
    }

    const parts = [...modifiers, electronKey];
    pendingKeybind = parts.join(' + ').toUpperCase();
    peekKeybindTextElement.innerText = pendingKeybind;
  }
}

export async function initOpacityControl() {
  const slider = document.getElementById('opacity-slider');
  const valueDisplay = document.getElementById('opacity-value');

  function applyOpacity(opacity) {
    document.documentElement.style.setProperty('--app-bg-opacity', opacity / 100);
  }

  try {
    const savedOpacity = await window.electronAPI.getOpacity();
    slider.value = savedOpacity;
    valueDisplay.textContent = `${savedOpacity}%`;
    applyOpacity(savedOpacity);
  } catch (error) {
    console.error('Erro ao carregar opacidade:', error.message);
    slider.value = 20;
    valueDisplay.textContent = '20%';
    applyOpacity(20);
  }

  slider.addEventListener('input', (event) => {
    const opacity = event.target.value;
    valueDisplay.textContent = `${opacity}%`;
    applyOpacity(opacity);
    window.electronAPI.setOpacity(parseInt(opacity));
  });
}

// Auto List Players toggle
export async function initAutoListToggle() {
  const toggle = document.getElementById('auto-list-toggle');

  // Carregar estado salvo
  try {
    const autoList = await window.electronAPI.getAutoListPlayers();
    toggle.checked = autoList;
  } catch (error) {
    console.error('Erro ao carregar auto-list:', error.message);
    toggle.checked = true;
  }

  toggle.addEventListener('change', () => {
    window.electronAPI.setAutoListPlayers(toggle.checked);
  });
}

// Borderless Fullscreen toggle
export async function initBorderlessToggle() {
  const toggle = document.getElementById('borderless-toggle');
  const loader = document.getElementById('borderless-loader');
  let isProcessing = false;

  // Carregar estado salvo
  try {
    const borderless = await window.electronAPI.getBorderlessFullscreen();
    toggle.checked = borderless;
  } catch (error) {
    console.error('Erro ao carregar borderless:', error.message);
    toggle.checked = false;
  }

  toggle.addEventListener('change', () => {
    if (isProcessing) return;
    isProcessing = true;

    // Mostra loader e desabilita toggle
    loader.classList.remove('hidden');
    toggle.disabled = true;

    window.electronAPI.setBorderlessFullscreen(toggle.checked);

    // Aguarda a DLL aplicar (ela verifica a cada 2s)
    setTimeout(() => {
      loader.classList.add('hidden');
      toggle.disabled = false;
      isProcessing = false;
    }, 2000);
  });
}

// Lista de jogadores destacados em memória
let highlightedPlayers = [];

export function getHighlightedPlayers() {
  return highlightedPlayers;
}

export async function initHighlightedPlayers() {
  const input = document.getElementById('highlighted-player-input');
  const addBtn = document.getElementById('add-highlighted-btn');
  const listContainer = document.getElementById('highlighted-players-list');
  const searchInput = document.getElementById('highlighted-search-input');
  let searchQuery = '';

  // Carregar jogadores salvos
  try {
    highlightedPlayers = await window.electronAPI.getHighlightedPlayers();
    renderHighlightedPlayers();
  } catch (error) {
    console.error('Erro ao carregar jogadores destacados:', error.message);
    highlightedPlayers = [];
  }

  function renderHighlightedPlayers() {
    const filteredPlayers = searchQuery
      ? highlightedPlayers.filter((player) => player.toLowerCase().includes(searchQuery.toLowerCase()))
      : highlightedPlayers;

    // Atualizar contador
    const countElement = document.querySelector('.highlighted-count');
    if (countElement) {
      const countText = searchQuery
        ? `${filteredPlayers.length} de ${highlightedPlayers.length}`
        : `${highlightedPlayers.length} nick${highlightedPlayers.length !== 1 ? 's' : ''}`;
      countElement.textContent = countText;
    }

    listContainer.innerHTML = filteredPlayers
      .map(
        (player) => `
        <div class="highlighted-player-tag" data-player="${player}">
          <span>${player}</span>
          <button class="remove-highlighted-btn" title="Remover">×</button>
        </div>
      `,
      )
      .join('');

    if (filteredPlayers.length === 0 && highlightedPlayers.length > 0) {
      listContainer.innerHTML =
        '<p style="color: #666; font-size: 0.7rem; text-align: center; margin: 0.5rem 0;">Nenhum nick encontrado</p>';
    }

    // Adicionar listeners de remoção
    listContainer.querySelectorAll('.remove-highlighted-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const tag = e.target.closest('.highlighted-player-tag');
        const playerName = tag.dataset.player;
        removePlayer(playerName, true); // Mostrar notificação
      });
    });

    // Adicionar listeners para copiar nick ao clicar
    listContainer.querySelectorAll('.highlighted-player-tag span').forEach((span) => {
      span.addEventListener('click', (e) => {
        const tag = e.target.closest('.highlighted-player-tag');
        const playerName = tag.dataset.player;
        navigator.clipboard
          .writeText(playerName)
          .then(() => {
            showNotification({
              type: 'success',
              title: 'Nick copiado!',
              message: playerName,
              duration: 1500,
            });
          })
          .catch((err) => {
            console.error('Erro ao copiar nick:', err);
          });
      });
    });
  }

  function addPlayer(inputValue, showSuccessNotification = false) {
    // Separar por vírgula ou espaço
    const names = inputValue.split(/[,\s]+/).filter((n) => n.trim());
    if (names.length === 0) return { added: 0, duplicates: [] };

    const validNameRegex = /^[a-zA-Z0-9_]{1,16}$/;
    let addedCount = 0;
    const duplicates = [];
    const addedNames = [];

    for (const rawName of names) {
      const trimmedName = rawName.trim();
      if (!trimmedName) continue;

      // Validar nome (apenas caracteres válidos do Minecraft)
      if (!validNameRegex.test(trimmedName)) continue;

      // Verificar se já existe (case insensitive)
      const exists = highlightedPlayers.some((p) => p.toLowerCase() === trimmedName.toLowerCase());
      if (exists) {
        duplicates.push(trimmedName);
        continue;
      }

      highlightedPlayers.push(trimmedName);
      addedNames.push(trimmedName);
      addedCount++;
    }

    // Mostrar popup para duplicados
    if (duplicates.length > 0) {
      showNotification({
        type: 'warning',
        title: duplicates.length === 1 ? 'Nick já adicionado' : 'Nicks já adicionados',
        message: duplicates.join(', '),
        duration: 3000,
      });
    }

    if (addedCount > 0) {
      window.electronAPI.setHighlightedPlayers(highlightedPlayers);
      renderHighlightedPlayers();

      // Mostrar notificação de sucesso se solicitado
      if (showSuccessNotification) {
        let message;
        if (addedCount > 10) {
          message = `${addedCount} jogadores adicionados`;
        } else {
          message = addedNames.join(', ');
        }

        showNotification({
          type: 'success',
          title: addedCount === 1 ? 'Jogador destacado' : 'Jogadores destacados',
          message,
          duration: 2000,
        });
      }
    }

    input.value = '';
    return { added: addedCount, duplicates };
  }

  function removePlayer(name, showSuccessNotification = false) {
    const previousLength = highlightedPlayers.length;
    highlightedPlayers = highlightedPlayers.filter((p) => p.toLowerCase() !== name.toLowerCase());
    const removed = previousLength > highlightedPlayers.length;

    if (removed) {
      window.electronAPI.setHighlightedPlayers(highlightedPlayers);
      renderHighlightedPlayers();

      if (showSuccessNotification) {
        showNotification({
          type: 'success',
          title: 'Jogador removido',
          message: name,
          duration: 2000,
        });
      }
    }

    return removed;
  }

  let isCopyingDebounce = false;
  let isClearingDebounce = false;

  function copyAllPlayers() {
    if (isCopyingDebounce) return;
    isCopyingDebounce = true;
    setTimeout(() => {
      isCopyingDebounce = false;
    }, 1500);

    if (highlightedPlayers.length === 0) {
      showNotification({
        type: 'warning',
        title: 'Lista vazia',
        message: 'Não há nicks para copiar.',
        duration: 2000,
      });
      return;
    }

    const playersList = highlightedPlayers.join(', ');
    navigator.clipboard
      .writeText(playersList)
      .then(() => {
        showNotification({
          type: 'success',
          title: 'Lista copiada!',
          message: `${highlightedPlayers.length} nick${highlightedPlayers.length > 1 ? 's' : ''} copiado${
            highlightedPlayers.length > 1 ? 's' : ''
          }.`,
          duration: 2000,
        });
      })
      .catch((err) => {
        console.error('Erro ao copiar:', err);
        showNotification({
          type: 'error',
          title: 'Erro ao copiar',
          message: 'Não foi possível copiar a lista.',
          duration: 2000,
        });
      });
  }

  const confirmModal = document.getElementById('confirm-clear-modal');
  const confirmCancelBtn = document.getElementById('confirm-clear-cancel');
  const confirmConfirmBtn = document.getElementById('confirm-clear-confirm');

  function showConfirmModal() {
    confirmModal.classList.remove('hidden');
  }

  function hideConfirmModal() {
    confirmModal.classList.add('hidden');
  }

  function clearAllPlayers() {
    if (isClearingDebounce) return;

    if (highlightedPlayers.length === 0) {
      showNotification({
        type: 'warning',
        title: 'Lista vazia',
        message: 'Não há nicks para remover.',
        duration: 2000,
      });
      return;
    }

    showConfirmModal();
  }

  function confirmClear() {
    isClearingDebounce = true;
    setTimeout(() => {
      isClearingDebounce = false;
    }, 1500);

    hideConfirmModal();
    highlightedPlayers = [];
    window.electronAPI.setHighlightedPlayers(highlightedPlayers);
    renderHighlightedPlayers();

    showNotification({
      type: 'success',
      title: 'Lista limpa!',
      message: 'Todos os nicks foram removidos.',
      duration: 2000,
    });
  }

  confirmCancelBtn.addEventListener('click', hideConfirmModal);
  confirmConfirmBtn.addEventListener('click', confirmClear);

  // Listener para pesquisa
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderHighlightedPlayers();
  });

  const copyBtn = document.getElementById('copy-highlighted-btn');
  const clearBtn = document.getElementById('clear-highlighted-btn');

  addBtn.addEventListener('click', () => {
    addPlayer(input.value, true); // Mostrar notificação
  });

  copyBtn.addEventListener('click', copyAllPlayers);
  clearBtn.addEventListener('click', clearAllPlayers);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addPlayer(input.value, true); // Mostrar notificação
    }
    // ESC para sair do input (não impede propagação para fechar modal)
    if (e.key === 'Escape') {
      input.blur();
    }
  });

  input.addEventListener('mousedown', (e) => {
    e.preventDefault();
    input.focus();
  });

  input.addEventListener('blur', () => {
    // Blur é tratado normalmente, focusable gerenciado pelo modal
  });
}

// Configuração de colunas visíveis
export async function initVisibleColumns() {
  const columnIds = ['ws', 'fkdr', 'kdr', 'wlr', 'wins', 'losses'];
  const checkboxes = columnIds.map((id) => document.getElementById(`col-${id}`));
  const fkdrCheckboxLabel = document.getElementById('col-fkdr')?.closest('.column-checkbox');

  // Verificar se todos os checkboxes existem
  if (checkboxes.some((cb) => cb === null)) {
    console.error('Alguns checkboxes de colunas não foram encontrados');
    return;
  }

  // Função para carregar colunas do gameMode atual
  async function loadColumnsForMode(mode) {
    try {
      const savedColumns = await window.electronAPI.getVisibleColumns(mode);
      columnIds.forEach((id, index) => {
        if (checkboxes[index]) {
          checkboxes[index].checked = savedColumns.includes(id);
        }
      });
    } catch (error) {
      console.error('Erro ao carregar colunas:', error.message);
    }
  }

  // Carregar estado inicial
  const initialMode = getCurrentGameMode() || 'bedwars';
  await loadColumnsForMode(initialMode);

  // Event listeners para cada checkbox
  checkboxes.forEach((checkbox, index) => {
    if (!checkbox) return;

    checkbox.addEventListener('change', () => {
      const currentMode = getCurrentGameMode() || 'bedwars';
      const visibleColumns = columnIds.filter((id, i) => checkboxes[i]?.checked);

      // Permite desmarcar todas as colunas
      window.electronAPI.setVisibleColumns(currentMode, visibleColumns);

      // Disparar evento para atualizar a tabela (se estiver visível)
      window.dispatchEvent(new CustomEvent('columns-changed', { detail: visibleColumns }));
    });
  });

  // Função para atualizar visibilidade do checkbox FKDR
  function updateFkdrVisibility(gameMode) {
    if (fkdrCheckboxLabel) {
      if (gameMode === 'skywars_r1') {
        fkdrCheckboxLabel.style.display = 'none';
      } else {
        fkdrCheckboxLabel.style.display = 'flex';
      }
    }
  }

  // Aplicar visibilidade inicial baseada no gameMode atual
  const currentMode = getCurrentGameMode();
  if (currentMode) {
    updateFkdrVisibility(currentMode);
  }

  // Listener para mudança de gameMode - esconder FKDR no SkyWars e carregar colunas do modo
  window.addEventListener('gameMode-change', async ({ detail }) => {
    updateFkdrVisibility(detail);
    await loadColumnsForMode(detail);
  });
}
