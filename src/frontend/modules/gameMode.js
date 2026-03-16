// Módulo de controle de modo de jogo
import { GAME_MODES, SUB_MODES, SUB_MODE_LABELS } from '../constants.js';

// Estado do modo de jogo atual
let currentGameMode = null;

export function getCurrentGameMode() {
  return currentGameMode;
}

export function handleGameMode(event) {
  currentGameMode = event.detail;

  updateTitleBar(currentGameMode);
  populateSubModeDropdown(currentGameMode);
  initGameModeDropdown(currentGameMode);
  initSubModeDropdown();
}

export function handleSubMode(event) {
  const subMode = event.detail;
  const subModeDropdown = document.getElementById('subMode-dropdown');
  const selectedText = subModeDropdown.querySelector('.dropdown-text');
  const options = subModeDropdown.querySelectorAll('.dropdown-option');

  selectedText.textContent = SUB_MODE_LABELS[subMode] || 'GERAL';

  options.forEach((opt) => {
    opt.classList.toggle('selected', opt.dataset.value === subMode);
  });

  if (currentGameMode) {
    updateTitleBar(currentGameMode, subMode);
  }
}

function updateTitleBar(gameMode, subModeValue = 'overall') {
  const gameModeElement = document.getElementById('gameMode');
  const gameModeIcon = document.getElementById('gameMode-icon');

  const config = GAME_MODES[gameMode];
  const subModes = SUB_MODES[gameMode] || [];
  const subMode = subModes.find((s) => s.value === subModeValue) || subModes[0];

  if (config) {
    const subModeText = subMode?.titleLabel ? ` ${subMode.titleLabel}` : '';
    gameModeElement.innerText = `${config.shortName}${subModeText}`;
    gameModeIcon.src = config.icon;
  }
}

function populateSubModeDropdown(gameMode) {
  const subModeOptions = document.getElementById('subMode-options');
  const subModes = SUB_MODES[gameMode] || [];

  subModeOptions.innerHTML = subModes
    .map(
      (mode) => `
      <div class="dropdown-option" data-value="${mode.value}">
        <span>${mode.label}</span>
      </div>
    `
    )
    .join('');

  const subModeDropdown = document.getElementById('subMode-dropdown');
  const selectedText = subModeDropdown.querySelector('.dropdown-text');
  selectedText.textContent = 'GERAL';

  const options = subModeOptions.querySelectorAll('.dropdown-option');
  options.forEach((option) => {
    option.addEventListener('click', () => {
      const value = option.dataset.value;
      const label = option.querySelector('span').textContent;
      window.electronAPI.updateSubMode(value);
      selectedText.textContent = label;
      subModeDropdown.classList.remove('open');

      updateTitleBar(currentGameMode, value);

      options.forEach((opt) => {
        opt.classList.toggle('selected', opt.dataset.value === value);
      });
    });
  });

  options[0]?.classList.add('selected');
}

function initGameModeDropdown(gameMode) {
  const dropdown = document.getElementById('gameMode-dropdown');
  const selected = dropdown.querySelector('.dropdown-selected');
  const options = dropdown.querySelectorAll('.dropdown-option');
  const selectedIcon = selected.querySelector('.dropdown-icon');
  const selectedText = selected.querySelector('.dropdown-text');

  function updateDropdown(mode) {
    if (GAME_MODES[mode]) {
      selectedIcon.src = GAME_MODES[mode].icon;
      selectedText.textContent = GAME_MODES[mode].name.toUpperCase();

      options.forEach((opt) => {
        opt.classList.toggle('selected', opt.dataset.value === mode);
      });
    }
  }

  updateDropdown(gameMode);

  if (!dropdown.hasAttribute('data-listener-added')) {
    selected.addEventListener('click', () => {
      dropdown.classList.toggle('open');
    });

    options.forEach((option) => {
      option.addEventListener('click', () => {
        const value = option.dataset.value;
        currentGameMode = value;
        window.electronAPI.updateGameMode(value);
        updateTitleBar(value, 'overall');
        updateDropdown(value);
        populateSubModeDropdown(value);
        dropdown.classList.remove('open');

        // Disparar evento para outros módulos (ex: settings)
        window.dispatchEvent(new CustomEvent('gameMode-change', { detail: value }));
      });
    });

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target)) {
        dropdown.classList.remove('open');
      }
    });

    dropdown.setAttribute('data-listener-added', 'true');
  }
}

function initSubModeDropdown() {
  const subModeDropdown = document.getElementById('subMode-dropdown');
  if (!subModeDropdown.hasAttribute('data-listener-added')) {
    const subSelected = subModeDropdown.querySelector('.dropdown-selected');

    subSelected.addEventListener('click', () => {
      subModeDropdown.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (!subModeDropdown.contains(e.target)) {
        subModeDropdown.classList.remove('open');
      }
    });

    subModeDropdown.setAttribute('data-listener-added', 'true');
  }
}
