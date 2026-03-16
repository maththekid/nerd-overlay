document.addEventListener('DOMContentLoaded', () => {
  initializeEventListeners();
});

function initializeEventListeners() {
  setupWindowControls();
  setupIdTooltip();
  setupVersionListener();
}

function setupVersionListener() {
  window.addEventListener('version-received', ({ detail }) => {
    if (detail) {
      document.getElementById('version').innerText = `v${detail}`;
    }
  });
}

function setupWindowControls() {
  document
    .getElementById('minimize-window-btn')
    .addEventListener('click', () => window.electronAPI.minimizeIdWindow());

  document.getElementById('close-window-btn').addEventListener('click', () => window.close());
}

function setupIdTooltip() {
  let isCopying = false;

  window.addEventListener('id-received', (event) => {
    const id = event.detail;
    const idElement = document.getElementById('id-value');
    if (idElement) {
      idElement.innerText = id;
    }

    const copyIdButton = document.getElementById('copy-id');
    const copyIdText = document.getElementById('copy-id-text');

    if (copyIdButton) {
      copyIdButton.addEventListener('click', () => {
        if (isCopying) return;
        isCopying = true;

        window.navigator.clipboard.writeText(id);
        copyIdText.textContent = 'Copiado!';
        copyIdButton.classList.add('copied');

        setTimeout(() => {
          copyIdText.textContent = 'Copiar';
          copyIdButton.classList.remove('copied');
          isCopying = false;
        }, 1500);
      });
    }
  });
}
