// Módulo de modal de perfil rápido (clique no nome do jogador)
import { renderPlayerProfile } from './profileRenderer.js';

export function initPlayerModal() {
  const playerModalContainer = document.getElementById('player-modal-container');
  const closeModalBtn = document.getElementById('close-player-modal');
  const playerModalContent = document.getElementById('player-modal-content');

  function openModal(playerName) {
    playerModalContainer.classList.add('modal-open');
    window.electronAPI.setFocusable(true);
    document.addEventListener('keydown', handleEscKey);
    fetchPlayerData(playerName);
  }

  function closeModal() {
    playerModalContainer.classList.remove('modal-open');
    window.electronAPI.setFocusable(false);
    document.removeEventListener('keydown', handleEscKey);
  }

  function handleEscKey(e) {
    if (e.key === 'Escape') {
      closeModal();
    }
  }

  function handleBackdropClick(event) {
    if (event.target === playerModalContainer) closeModal();
  }

  closeModalBtn.addEventListener('click', closeModal);
  playerModalContainer.addEventListener('click', handleBackdropClick);

  // Função para buscar dados do jogador
  async function fetchPlayerData(name) {
    playerModalContent.innerHTML = `
      <div class="search-loading">
        <div class="loading-spinner"></div>
        <span class="loading-text">Carregando perfil...</span>
      </div>
    `;

    try {
      const response = await fetch(`https://mush.com.br/api/player/${name}`);
      const data = await response.json();

      if (!data.success || !data.response) {
        playerModalContent.innerHTML = '<div class="search-error">Jogador não encontrado.</div>';
        return;
      }

      renderPlayerProfile(data.response, playerModalContent, 'pm-');
    } catch (error) {
      console.error('Erro ao buscar jogador:', error);
      playerModalContent.innerHTML = '<div class="search-error">Erro ao carregar perfil.</div>';
    }
  }

  // Expor função para abrir o modal
  return { openModal };
}
