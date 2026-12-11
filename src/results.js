import './results.css';

const storagePrefix = 'apagon:solo-results:v1:';
const scoreHistory = new Map();
const roundSeconds = 90;
const formatScore = new Intl.NumberFormat('es-CL');

function readHistory(mode) {
  const history = scoreHistory.get(mode) ?? new Map();
  scoreHistory.set(mode, history);
  const prefix = storagePrefix + mode + ':';
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const item = JSON.parse(localStorage.getItem(key));
      if (!item || item.round !== key.slice(prefix.length) || !Number.isFinite(item.points) ||
          typeof item.won !== 'boolean' || (item.elapsed !== null && !Number.isFinite(item.elapsed))) continue;
      history.set(item.round, item);
    }
  } catch {
    // Keep this tab's records available when storage is restricted.
  }
  return history;
}

export function soloElapsed(state) {
  if (state.phase !== 'won') return null;
  const deadline = Date.parse(state.deadline);
  const finish = Date.parse(state.finished_at);
  return Number.isFinite(deadline) && Number.isFinite(finish)
    ? Math.min(roundSeconds, Math.max(0, Math.ceil((finish - deadline) / 1000 + roundSeconds)))
    : null;
}

export function soloResultMarkup(state, mode, { art } = {}) {
  if (state.phase !== 'won' && state.phase !== 'lost') return '';

  const won = state.phase === 'won';
  const elapsed = soloElapsed(state);
  const restored = state.restored.length;
  const points = restored * 100 + (elapsed === null ? 0 : (roundSeconds - elapsed) * 5);
  const history = readHistory(mode);

  if (!history.has(state.round)) {
    const record = points > 0 && [...history.values()].every((item) => points > item.points);
    const result = { round: state.round, points, won, elapsed, record };
    history.set(state.round, result);
    try {
      localStorage.setItem(storagePrefix + mode + ':' + state.round, JSON.stringify(result));
    } catch {
      // The current score is still visible without persistent storage.
    }
  }

  let bestScore = 0;
  let bestTime = null;
  let wins = 0;
  for (const item of history.values()) {
    bestScore = Math.max(bestScore, item.points);
    if (item.won) wins++;
    if (item.elapsed !== null) bestTime = bestTime === null ? item.elapsed : Math.min(bestTime, item.elapsed);
  }

  const record = history.get(state.round).record;
  const artwork = won && typeof art === 'string' && /^\/[a-z\d/_.-]+\.(avif|jpe?g|png|webp)$/i.test(art)
    ? `<img class="solo-score-art" src="${art}" alt="" width="72" height="72" decoding="async">`
    : '';
  return `<aside class="solo-score" aria-label="Resultados personales">
    <div class="solo-score-summary">
      <div>
        <p class="solo-score-kicker">${record ? 'NUEVO RÉCORD PERSONAL' : 'PUNTUACIÓN'}</p>
        <div class="solo-score-total"><strong>${formatScore.format(points)}</strong> puntos</div>
      </div>
      ${artwork}
    </div>
    <dl class="solo-score-stats">
      ${elapsed === null ? '' : `<div><dt>Tiempo</dt><dd>${elapsed} s</dd></div>`}
      <div><dt>Mejor puntaje</dt><dd>${formatScore.format(bestScore)}</dd></div>
      ${bestTime === null ? '' : `<div><dt>Mejor tiempo</dt><dd>${bestTime} s</dd></div>`}
      <div><dt>Victorias</dt><dd>${wins}</dd></div>
    </dl>
  </aside>`;
}
