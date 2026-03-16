export function wsColor(ws) {
  if (ws < 5) return '#AAAAAA';
  else if (ws < 10) return '#FFFFFF';
  else if (ws < 20) return '#00AAAA';
  else if (ws < 30) return '#FFAA00';
  else if (ws >= 30) return '#FF5555';
  else return '#AAAAAA';
}

export function fkdrColor(fkdr) {
  if (fkdr < 2.5) return '#AAAAAA';
  else if (fkdr < 4) return '#FFFFFF';
  else if (fkdr < 6) return '#00AAAA';
  else if (fkdr < 8) return '#FFAA00';
  else if (fkdr >= 8) return '#FF5555';
  else return '#AAAAAA';
}

export function wlrColor(wlr) {
  if (wlr < 1) return '#AAAAAA';
  else if (wlr < 2) return '#FFFFFF';
  else if (wlr < 3) return '#00AAAA';
  else if (wlr < 4) return '#FFAA00';
  else if (wlr >= 4) return '#FF5555';
  else return '#AAAAAA';
}

export function winsColor(wins) {
  if (wins < 1000) return '#AAAAAA';
  else if (wins < 3000) return '#FFFFFF';
  else if (wins < 5000) return '#00AAAA';
  else if (wins < 8000) return '#FFAA00';
  else if (wins >= 8000) return '#FF5555';
  else return '#AAAAAA';
}

export function renderPlayerLevel(format) {
  const colorCodes = {
    '&0': '#000000',
    '&1': '#0000AA',
    '&2': '#00AA00',
    '&3': '#00AAAA',
    '&4': '#AA0000',
    '&5': '#AA00AA',
    '&6': '#FFAA00',
    '&7': '#AAAAAA',
    '&8': '#555555',
    '&9': '#5555FF',
    '&a': '#55FF55',
    '&b': '#55FFFF',
    '&c': '#FF5555',
    '&d': '#FF55FF',
    '&e': '#FFFF55',
    '&f': '#FFFFFF',
    '&r': '#FFFFFF',
  };

  return (
    format
      .replace(/&[0-9a-f]/g, (match) => {
        const color = colorCodes[match];
        return `<span style="color:${color}">`;
      })
      .replace(/&l/g, '')
      .replace(/&r/g, '</span>')
      .replace(/<\/span>(?!<span style="color:)/g, '') +
    '</span>'.repeat((format.match(/&[0-9a-f]/g) || []).length)
  );
}

export function isFreshAccount(timestamp) {
  // Considera "conta nova" apenas se o timestamp for igual ao timestamp de 00h do dia atual
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const todayMidnightTimestamp = todayMidnight.getTime();
  return Number(timestamp) === todayMidnightTimestamp;
}
