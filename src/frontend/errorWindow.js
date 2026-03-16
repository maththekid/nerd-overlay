// Error Window Script

document.addEventListener('DOMContentLoaded', () => {
  const btnRetry = document.getElementById('btn-retry');
  const btnClose = document.getElementById('btn-close');

  // Listener para receber dados do erro
  window.addEventListener('error-data', ({ detail }) => {
    if (detail) {
      const { title, message, details, canRetry } = detail;

      if (title) {
        document.getElementById('error-title').textContent = title;
      }

      if (message) {
        document.getElementById('error-message').textContent = message;
      }

      if (details) {
        const detailsContainer = document.getElementById('error-details-container');
        const detailsElement = document.getElementById('error-details');
        detailsElement.textContent = details;
        detailsContainer.classList.remove('hidden');
      }

      if (canRetry === false) {
        btnRetry.style.display = 'none';
      }
    }
  });

  btnRetry.addEventListener('click', () => {
    window.electronAPI?.retryAction?.();
  });

  btnClose.addEventListener('click', () => {
    window.electronAPI?.closeErrorWindow?.();
  });
});
