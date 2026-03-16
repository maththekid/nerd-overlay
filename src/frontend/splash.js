document.addEventListener('DOMContentLoaded', () => {
  setupVersionListener();
});

function setupVersionListener() {
  window.addEventListener('version-received', ({ detail }) => {
    if (detail) {
      document.getElementById('app-version').innerText = `v${detail}`;
    }
  });
}
