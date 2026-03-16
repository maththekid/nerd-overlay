// Popup de atualização

let updatePopup = null;

export function initUpdateModal() {
  // Não precisa inicializar nada, popup é criado dinamicamente
}

export function showUpdateModal(versionInfo) {
  // Remove popup anterior se existir
  if (updatePopup) {
    updatePopup.remove();
    updatePopup = null;
  }

  // Cria o popup
  updatePopup = document.createElement('div');
  updatePopup.id = 'update-popup';
  updatePopup.innerHTML = `
    <p id="update-popup-title">Atualização disponível</p>
    <p id="update-popup-version">Versão ${versionInfo.version || 'nova versão'}</p>
    <div id="update-popup-buttons">
      <button id="btn-update-now">Atualizar agora</button>
      <button id="btn-update-later">Mais tarde</button>
    </div>
  `;
  document.body.appendChild(updatePopup);

  // Setup listeners
  const btnUpdateNow = updatePopup.querySelector('#btn-update-now');
  const btnUpdateLater = updatePopup.querySelector('#btn-update-later');

  btnUpdateNow.addEventListener('click', () => {
    window.electronAPI.downloadUpdate();
    hideUpdatePopup();
  });

  btnUpdateLater.addEventListener('click', () => {
    hideUpdatePopup();
  });

  // Força reflow para animar
  updatePopup.offsetHeight;
  updatePopup.classList.add('show');
}

export function hideUpdatePopup() {
  if (updatePopup) {
    updatePopup.classList.remove('show');
    setTimeout(() => {
      if (updatePopup) {
        updatePopup.remove();
        updatePopup = null;
      }
    }, 350);
  }
}
