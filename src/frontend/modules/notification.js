// Módulo de notificações reutilizável
// Tipos: success, warning, error, info

const NOTIFICATION_TYPES = {
  success: {
    icon: '✓',
    color: '#55ff55',
    borderColor: '#55ff55',
  },
  warning: {
    icon: '⚠',
    color: '#ffaa00',
    borderColor: '#ffaa00',
  },
  error: {
    icon: '✕',
    color: '#ff5555',
    borderColor: '#ff5555',
  },
  info: {
    icon: 'ℹ',
    color: '#55ffff',
    borderColor: '#55ffff',
  },
};

let activeNotification = null;
let notificationTimeout = null;

/**
 * Mostra uma notificação popup na parte inferior da tela
 * @param {Object} options - Opções da notificação
 * @param {string} options.type - Tipo: 'success' | 'warning' | 'error' | 'info'
 * @param {string} options.title - Título da notificação
 * @param {string} [options.message] - Mensagem secundária (opcional)
 * @param {number} [options.duration=5000] - Duração em ms (0 = não fecha automaticamente)
 * @param {boolean} [options.dismissible=true] - Se pode ser fechada pelo usuário
 */
export function showNotification({
  type = 'info',
  title,
  message = '',
  duration = 5000,
  dismissible = true,
}) {
  // Remove notificação anterior imediatamente (sem animação)
  if (activeNotification) {
    if (notificationTimeout) {
      clearTimeout(notificationTimeout);
      notificationTimeout = null;
    }
    activeNotification.remove();
    activeNotification = null;
  }

  const typeConfig = NOTIFICATION_TYPES[type] || NOTIFICATION_TYPES.info;

  // Cria elemento
  activeNotification = document.createElement('div');
  activeNotification.id = 'notification-popup';
  activeNotification.className = `notification-${type}`;
  activeNotification.style.cssText = `--notification-color: ${typeConfig.color}; --notification-border: ${typeConfig.borderColor};`;

  activeNotification.innerHTML = `
    <div class="notification-icon">${typeConfig.icon}</div>
    <div class="notification-content">
      <p class="notification-title">${title}</p>
      ${message ? `<p class="notification-message">${message}</p>` : ''}
    </div>
    ${dismissible ? '<button class="notification-close">✕</button>' : ''}
  `;

  document.body.appendChild(activeNotification);

  // Força reflow para animar
  activeNotification.offsetHeight;
  activeNotification.classList.add('show');

  // Evento de fechar
  if (dismissible) {
    const closeBtn = activeNotification.querySelector('.notification-close');
    closeBtn.addEventListener('click', hideNotification);
  }

  // Auto-fechar
  if (duration > 0) {
    notificationTimeout = setTimeout(hideNotification, duration);
  }
}

/**
 * Esconde a notificação atual
 */
function hideNotification() {
  if (notificationTimeout) {
    clearTimeout(notificationTimeout);
    notificationTimeout = null;
  }

  if (activeNotification) {
    activeNotification.classList.remove('show');
    setTimeout(() => {
      if (activeNotification) {
        activeNotification.remove();
        activeNotification = null;
      }
    }, 300);
  }
}

/**
 * Atalhos para tipos comuns
 */
export function showWarning(title, message = '', duration = 5000) {
  showNotification({ type: 'warning', title, message, duration });
}

export function showError(title, message = '', duration = 6000) {
  showNotification({ type: 'error', title, message, duration });
}
