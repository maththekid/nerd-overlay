// Configurações de modos de jogo
export const GAME_MODES = {
  skywars_r1: {
    name: 'SkyWars',
    shortName: 'SW',
    icon: './assets/images/icons/skywars.png',
  },
  bedwars: {
    name: 'BedWars',
    shortName: 'BW',
    icon: './assets/images/icons/bed.png',
  },
};

export const SUB_MODES = {
  bedwars: [
    { value: 'overall', label: 'GERAL', titleLabel: 'Geral' },
    { value: 'solo', label: 'SOLO', titleLabel: 'Solo' },
    { value: 'doubles', label: 'DUPLAS', titleLabel: 'Duplas' },
    { value: '3v3v3v3', label: 'TRIOS', titleLabel: 'Trios' },
    { value: '4v4v4v4', label: 'QUARTETOS', titleLabel: 'Quartetos' },
    { value: '1v1', label: '1V1', titleLabel: '1v1' },
    { value: '2v2', label: '2V2', titleLabel: '2v2' },
    { value: '3v3', label: '3V3', titleLabel: '3v3' },
    { value: '4v4', label: '4V4', titleLabel: '4v4' },
    { value: '4s', label: '4S', titleLabel: '4s' },
    { value: 'mega', label: 'MEGA', titleLabel: 'Mega' },
  ],
  skywars_r1: [
    { value: 'overall', label: 'GERAL', titleLabel: 'Geral' },
    { value: 'solo', label: 'SOLO', titleLabel: 'Solo' },
    { value: 'doubles', label: 'DUPLAS', titleLabel: 'Duplas' },
    { value: '1v1', label: '1V1', titleLabel: '1v1' },
    { value: '2v2', label: '2V2', titleLabel: '2v2' },
  ],
};

export const SUB_MODE_LABELS = {
  overall: 'GERAL',
  solo: 'SOLO',
  doubles: 'DUPLAS',
  '3v3v3v3': 'TRIOS',
  '4v4v4v4': 'QUARTETOS',
  '1v1': '1V1',
  '2v2': '2V2',
  '3v3': '3V3',
  '4v4': '4V4',
  '4s': '4S',
  mega: 'MEGA',
};

// HTML template da mensagem inicial
export const INITIAL_MESSAGE_HTML = `
  <section id="initial-message">
    <!-- Seletor de processo -->
    <div id="process-selector" class="injection-state">
      <p class="selector-title">Selecione o processo do <span class="key">Minecraft</span></p>
      <div class="selector-toolbar">
        <button id="refresh-processes" class="selector-refresh-btn" title="Atualizar lista">↻ Atualizar</button>
      </div>
      <div id="process-list"></div>
      <button id="inject-btn" class="selector-action-btn" disabled>Injetar</button>
    </div>

    <!-- Estado: Injetando -->
    <div id="injecting" class="injection-state hidden">
      <p class="state-text">Injetando<span class="waiting-dots"></span></p>
    </div>

    <!-- Estado: DLL injetada, aguardando log -->
    <div id="dll-injected" class="injection-state hidden">
      <p class="state-text">DLL injetada! Aguardando inicialização completa<span class="waiting-dots"></span></p>
      <div id="debug-log-container" class="debug-log-container"></div>
    </div>

    <!-- Estado: Erro na injeção -->
    <div id="injection-error" class="injection-state hidden">
      <p class="state-text" style="color: #ff5555;">Erro ao injetar a DLL</p>
      <p id="injection-status" class="injection-status"></p>
      <div class="error-actions">
        <button id="fix-defender-btn" class="selector-action-btn defender-btn">Corrigir Windows Defender</button>
        <button id="back-to-selector" class="selector-action-btn back-btn">Voltar</button>
      </div>
    </div>

    <!-- Estado: Tudo pronto -->
    <div id="ready-message" class="injection-state hidden">
      <p class="ready-text">Pressione <span class="key">J</span> dentro do jogo para listar os jogadores!</p>
      <p class="log-path" id="log-path"></p>
    </div>
  </section>
`;
