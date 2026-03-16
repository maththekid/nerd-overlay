// Módulo de pesquisa de jogadores
import { renderPlayerProfile } from './profileRenderer.js';

export function initSearchModal() {
  const searchButton = document.getElementById('search-button');
  const closeModalIcon = document.getElementById('close-search-modal-icon');
  const searchModalContainer = document.getElementById('search-modal-container');
  const searchInput = document.getElementById('search-player-input');
  const searchBtn = document.getElementById('search-player-btn');
  const searchResult = document.getElementById('search-result');

  function openModal() {
    searchModalContainer.classList.remove('modal-closing');
    searchModalContainer.classList.add('modal-open');
    window.electronAPI.setFocusable(true);
    // Focar no input após a animação terminar (180ms)
    setTimeout(() => {
      searchInput.focus();
    }, 200);
    // Listener global para ESC
    document.addEventListener('keydown', handleEscKey);
  }

  function closeModal() {
    searchModalContainer.classList.add('modal-closing');
    window.electronAPI.setFocusable(false);
    document.removeEventListener('keydown', handleEscKey);
    setTimeout(() => {
      searchModalContainer.classList.remove('modal-open', 'modal-closing');
    }, 120);
  }

  function handleEscKey(e) {
    if (e.key === 'Escape') {
      closeModal();
    }
  }

  function handleBackdropClick(event) {
    if (event.target === searchModalContainer) closeModal();
  }

  searchButton.addEventListener('click', openModal);
  closeModalIcon.addEventListener('click', closeModal);
  searchModalContainer.addEventListener('click', handleBackdropClick);

  // Pesquisar ao clicar no botão ou pressionar Enter
  searchBtn.addEventListener('click', () => searchPlayer(searchInput.value));

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchPlayer(searchInput.value);
    }
  });

  // Controle de focusable
  searchInput.addEventListener('mousedown', (e) => {
    // Só previne default se o input não estiver focado (para permitir seleção de texto)
    if (document.activeElement !== searchInput) {
      e.preventDefault();
      window.electronAPI.setFocusable(true);
      setTimeout(() => searchInput.focus(), 50);
    }
  });

  async function searchPlayer(name) {
    const trimmedName = name.trim();
    if (!trimmedName) return;

    // Validar nome
    const validNameRegex = /^[a-zA-Z0-9_]{1,16}$/;
    if (!validNameRegex.test(trimmedName)) {
      searchResult.innerHTML = '<div class="search-error">Nick inválido</div>';
      return;
    }

    // Mostrar loading
    searchResult.innerHTML = `
      <div class="search-loading">
        <div class="loading-spinner"></div>
        <span class="loading-text">Buscando jogador</span>
      </div>
    `;
    searchBtn.disabled = true;

    try {
      const response = await fetch(`https://mush.com.br/api/player/${trimmedName}`);
      const data = await response.json();

      if (!data.success || !data.response) {
        searchResult.innerHTML = '<div class="search-error">Jogador não encontrado</div>';
        return;
      }

      renderPlayerProfile(data.response, searchResult, 'sm-');
    } catch (error) {
      console.error('Erro ao buscar jogador:', error);
      searchResult.innerHTML = '<div class="search-error">Erro ao buscar jogador. Tente novamente.</div>';
    } finally {
      searchBtn.disabled = false;
    }
  }
}
