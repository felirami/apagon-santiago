import QRCode from 'qrcode';
import { skyline, districts } from './skyline.js';
import { game, connectRoom, codeFrom, secondsLeft, countdown } from './room.js';
import { challengeRules } from './challenge.js';
import { createGameAudio } from './feedback.js';
import { soloElapsed, soloResultMarkup } from './results.js';
import { mountExpressDemo } from './express-demo.js';
import './style.css';
import './challenge.css';
import './ballot.css';

const app = document.querySelector('#app');
const query = new URLSearchParams(location.search);
const roomPattern = /^[2-9A-HJ-NP-Z]{6}$/;
const builderDayBoard = 'https://supabase.com/builderday/city/santiago#ranking';
const builderDayEntry = 'https://supabase.com/builderday/city/santiago/p/apagon';
const votingCloses = Date.parse('2026-12-10T21:36:00-03:00');

const bolt = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2 4 14h7l-1 8 10-13h-7l1-7Z"/></svg>';
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const soundIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m11 5-5 4H3v6h3l5 4V5Zm4 4c2 1 2 5 0 6m2-9c5 2 5 10 0 12"/></svg>';
const radioIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 9a4 4 0 0 0 0 6m4-6a4 4 0 0 1 0 6M7 6a8.5 8.5 0 0 0 0 12m10-12a8.5 8.5 0 0 1 0 12"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/></svg>';

const select = (selector) => app.querySelector(selector);

function header(extra = '') {
  return `<header class="topbar">
    <a href="/" class="brand" aria-label="APAGÓN, inicio"><span class="brand-icon">${bolt}</span><span>APAGÓN</span></a>
    ${extra}
  </header>`;
}

function roomUrl(mode, code) {
  const url = new URL('/', location.origin);
  url.searchParams.set(mode, code);
  return url.href;
}

function votingOpen() {
  return Date.now() < votingCloses;
}

function builderDayLink(className = 'builderday-link') {
  const open = votingOpen();
  const label = open ? 'Ver APAGÓN en Builder Day' : 'Resultados de Santiago';
  return `<a class="${className}" href="${open ? builderDayEntry : builderDayBoard}" target="_blank" rel="noopener">${label}</a>`;
}

function showHome(message = '') {
  document.body.dataset.view = 'home';
  app.innerHTML = `${header(builderDayLink())}
    <main class="home-stage">
      ${skyline()}
      <div class="stage-shade"></div>
      <div class="home-copy">
        <p class="eyebrow"><span class="signal-dot"></span> CORTE DE ENERGÍA</p>
        <h1>Santiago se quedó<br><em>a oscuras.</em></h1>
        <p class="pitch">Tienen 90 segundos para devolverle la luz.</p>
        <div class="home-controls">
          <a class="button primary" href="/?solo">${bolt} Jugar solo ${arrow}</a>
          <button class="button quiet" id="create-room">Crear sala</button>
          <form id="join-form" class="join-form">
            <label class="sr-only" for="room-code">Código de sala</label>
            <input id="room-code" placeholder="Código de sala" maxlength="6" autocomplete="off" spellcheck="false" autocapitalize="characters" required>
            <button class="button quiet" type="submit">Unirme ${arrow}</button>
          </form>
        </div>
        <p class="home-tip">Resuelve los cuatro circuitos en este dispositivo o juega en equipo con un proyector.</p>
        <div class="home-extras">
          <a class="challenge-entry express-entry" href="/?demo"><span><strong>Demo exprés</strong><small>Prueba un circuito</small></span>${arrow}</a>
          <a class="challenge-entry" href="/?solo&amp;reto"><span><strong>Modo reto</strong><small>Desfase, memoria y secuencia</small></span>${arrow}</a>
        </div>
        <p class="feedback" id="home-error" role="status"></p>
      </div>
      <button id="home-demo" class="demo-button" type="button" aria-label="Repetir la demo visual"><span>Demo visual</span><span aria-hidden="true">↻</span></button>
    </main>
    <footer class="home-footer"><span>Juego cooperativo en tiempo real</span><span>Supabase Builder Day Santiago</span></footer>`;

  const demo = select('.home-stage');
  const demoLights = [...demo.querySelectorAll('[data-light]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let steps = [];
  function preview() {
    steps.forEach(clearTimeout);
    demo.removeAttribute('data-demo');
    demoLights.forEach((district) => district.classList.remove('lit'));
    steps = demoLights.map((district, index) => setTimeout(() => {
      district.classList.add('lit');
      if (index === 3) demo.dataset.demo = 'lit';
    }, reducedMotion.matches ? 0 : 530 + index * 330));
  }
  select('#home-demo').addEventListener('click', preview);
  if (!reducedMotion.matches) {
    const image = new Image();
    image.onload = () => { steps = [setTimeout(preview, 950)]; };
    image.src = '/skyline.jpg';
  }

  const error = select('#home-error');
  error.textContent = message;
  const create = select('#create-room');
  create.addEventListener('click', async () => {
    create.disabled = true;
    create.textContent = 'Abriendo sala…';
    error.textContent = '';
    try {
      const state = await game('create');
      location.assign(roomUrl('sala', state.code));
    } catch (failure) {
      error.textContent = failure.message;
      create.disabled = false;
      create.textContent = 'Crear sala';
    }
  });
  select('#join-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = codeFrom(select('#room-code').value);
    if (roomPattern.test(code)) location.assign(roomUrl('jugar', code));
    else error.textContent = 'Ingresa el código de seis caracteres que aparece en el proyector.';
  });
}

function connectionBadge() {
  return '<span class="connection" id="connection"><span class="signal-dot"></span><span id="connection-label">Conectando</span></span>';
}

function connectionState(status) {
  select('#connection').dataset.status = status;
  select('#connection-label').textContent = { live: 'En vivo', sync: 'Sincronizando', offline: 'Reconectando' }[status];
}

function showLoadError(error, solo = false) {
  select('main').innerHTML = `<div class="load-error"><h1>${solo ? 'No pudimos iniciar tu partida' : 'No pudimos abrir la sala'}</h1><p></p><a class="button primary" href="${solo ? '/?solo' : '/'}">${solo ? 'Intentar de nuevo' : 'Volver al inicio'}</a></div>`;
  select('.load-error p').textContent = error.message;
  connectionState('offline');
}

function soundButton() {
  return `<button id="sound" class="button quiet sound-button" aria-label="Sonido" aria-pressed="false" type="button">${soundIcon}<span>Activar sonido</span></button>`;
}

function soundControl() {
  const button = select('#sound');
  const audio = createGameAudio();
  button.addEventListener('click', async () => {
    button.disabled = true;
    const enabled = await audio.toggle();
    button.disabled = false;
    button.setAttribute('aria-pressed', String(enabled));
    button.lastElementChild.textContent = enabled ? 'Sonido activo' : 'Activar sonido';
    if (enabled) audio.cue('connect');
  });
  return (name) => audio.cue(name);
}

async function projector(code) {
  document.body.dataset.view = 'projector';
  app.innerHTML = `${header(`<div class="top-actions">${connectionBadge()}${soundButton()}</div>`)}
    <main class="projector-content">
      <section class="projector-stage" id="projector-stage">
        ${skyline()}<div class="stage-shade"></div>
        <div class="clock-block">
          <p class="eyebrow"><span class="signal-dot"></span> <span id="phase-label">CONECTANDO</span></p>
          <strong class="timer" id="clock" aria-label="Tiempo restante">01:30</strong>
          <div class="timer-track" aria-hidden="true"><div id="time-bar"></div></div>
        </div>
        <aside class="qr-card" id="qr-card">
          <div class="qr-frame"><canvas id="qr" aria-label="Código QR para unirse a la sala"></canvas></div>
          <div class="qr-meta">
            <span>ESCANEA PARA JUGAR</span>
            <strong id="projector-code">${code}</strong>
            <button class="button link-button" id="copy-link" type="button">Copiar enlace</button>
          </div>
        </aside>
        <aside class="qr-card vote-qr-card" id="projector-vote" hidden>
          <div class="qr-frame"><canvas id="vote-qr" aria-label="QR de APAGÓN en Builder Day"></canvas></div>
          <div class="qr-meta"><span>APAGÓN EN BUILDER DAY</span>
            <a class="button link-button" href="${builderDayEntry}" target="_blank" rel="noopener">Ver APAGÓN</a>
          </div>
        </aside>
        <div class="result" id="result" hidden><p class="eyebrow" id="result-label"></p><h1 id="result-title"></h1></div>
      </section>
      <section class="status-panel">
        <div class="status-heading"><span class="eyebrow">SUMINISTRO ELÉCTRICO</span><strong id="progress">0 / 4 sectores</strong></div>
        <div class="districts">
          ${districts.map((name, index) => `<div class="district" data-district="${index + 1}"><span class="district-icon">${bolt}</span><span><strong>${name}</strong><small>Sin energía</small></span></div>`).join('')}
        </div>
        <div class="radio-row">
          <div class="radio" role="status">${radioIcon}<span id="radio-caption">Central a todas las cuadrillas. Estableciendo conexión.</span></div>
          <button id="host-control" class="button primary" type="button" hidden></button>
        </div>
        <p id="stage-error" class="feedback" role="status"></p>
      </section>
    </main>`;

  const joinUrl = roomUrl('jugar', code);
  const qr = select('#qr');
  try {
    await QRCode.toCanvas(qr, joinUrl, { width: 256, margin: 4, errorCorrectionLevel: 'M',
      color: { dark: '#0a1020', light: '#ffffff' } });
  } catch {
    qr.hidden = true;
  }
  const voteQrReady = await QRCode.toCanvas(select('#vote-qr'), builderDayEntry, {
    width: 280, margin: 4, errorCorrectionLevel: 'M',
    color: { dark: '#0a1020', light: '#ffffff' },
  }).then(() => true, () => false);
  const copy = select('#copy-link');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      copy.textContent = 'Enlace copiado';
      setTimeout(() => { copy.textContent = 'Copiar enlace'; }, 1800);
    } catch {
      select('#stage-error').textContent = joinUrl;
    }
  });

  const play = soundControl();
  const stage = select('#projector-stage');
  const clock = select('#clock');
  const bar = select('#time-bar');
  const button = select('#host-control');
  const feedback = select('#stage-error');
  let state;
  let room;
  let renderedPhase;
  let renderedRound;
  let renderedRestored = 0;
  let renderedBallot = false;
  let busy = false;

  function render() {
    if (!state) return;
    const seconds = secondsLeft(state);
    const phase = state.phase === 'running' && seconds === 0 ? 'lost' : state.phase;
    clock.textContent = countdown(seconds);
    clock.classList.toggle('urgent', phase === 'running' && seconds <= 15);
    bar.style.width = `${seconds / 90 * 100}%`;
    const newRound = state.round !== renderedRound;
    const showBallot = voteQrReady && votingOpen() && (phase === 'won' || phase === 'lost');
    if (!newRound && renderedPhase === phase && renderedBallot === showBallot
        && Number(stage.dataset.revision) === state.revision) return;
    renderedBallot = showBallot;
    stage.dataset.revision = String(state.revision);
    stage.dataset.phase = phase;
    stage.dataset.round = state.round;
    select('#phase-label').textContent = { lobby: 'EN ESPERA', running: 'TIEMPO RESTANTE', won: 'TIEMPO SOBRANTE', lost: 'TIEMPO AGOTADO' }[phase];
    select('#progress').textContent = `${state.restored.length} / 4 sectores`;
    const joinCard = select('#qr-card');
    joinCard.classList.toggle('compact', phase !== 'lobby');
    joinCard.hidden = showBallot;
    select('#projector-vote').hidden = !showBallot;
    stage.classList.toggle('show-ballot', showBallot);
    for (const card of app.querySelectorAll('.district')) {
      const id = Number(card.dataset.district);
      const isLit = state.restored.includes(id);
      card.classList.toggle('lit', isLit);
      card.querySelector('small').textContent = isLit ? 'Restaurado' : 'Sin energía';
      select(`[data-light="${id}"]`).classList.toggle('lit', isLit);
    }
    const result = select('#result');
    result.hidden = phase !== 'won' && phase !== 'lost';
    if (!result.hidden) {
      select('#result-label').textContent = phase === 'won' ? '4 SECTORES RESTAURADOS' : 'RONDA TERMINADA';
      select('#result-title').textContent = phase === 'won' ? '¡Santiago volvió a brillar!' : 'Se acabó el tiempo.';
    }
    const remaining = 4 - state.restored.length;
    const captions = {
      lobby: 'Central a todas las cuadrillas. Escaneen el código y queden a la espera.',
      running: state.last_district
        ? `Central. ${districts[state.last_district - 1]} volvió. ${remaining === 1 ? 'Queda un sector.' : `Quedan ${remaining} sectores.`}`
        : 'Cuadrillas, en marcha. Tienen 90 segundos para reconectar los cuatro sectores.',
      won: 'Central confirma. La ciudad recuperó la luz. Buen trabajo, cuadrillas.',
      lost: `Central. Tiempo agotado. Sectores recuperados: ${state.restored.length} de 4.`,
    };
    select('#radio-caption').textContent = captions[phase];
    button.hidden = !state.host || phase === 'running';
    button.textContent = phase === 'lobby' ? 'Iniciar ronda' : 'Volver a jugar';
    button.disabled = busy || !room;
    if (renderedPhase && (phase === 'won' || phase === 'lost') && phase !== renderedPhase) play(phase);
    else if (!newRound && phase === 'running' && state.restored.length > renderedRestored) play('restore');
    renderedPhase = phase;
    renderedRound = state.round;
    renderedRestored = state.restored.length;
  }

  try {
    room = await connectRoom(code, { update(next) { state = next; render(); }, connection: connectionState });
    button.disabled = false;
  } catch (error) {
    showLoadError(error);
    return;
  }
  const timer = setInterval(render, 100);
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      clearInterval(timer);
      room.close();
    }
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void room.refresh();
  });
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    button.disabled = true;
    feedback.textContent = '';
    try {
      await room.send(state.phase === 'lobby' ? 'start' : 'replay');
    } catch (error) {
      feedback.textContent = error.message;
      void room.refresh();
    } finally {
      busy = false;
      button.disabled = false;
    }
  });
}

const symbols = [
  { mark: '✦', name: 'Estrella', color: '#f9bd67' },
  { mark: '▲', name: 'Triángulo', color: '#6ee2b6' },
  { mark: '●', name: 'Círculo', color: '#86bffd' },
  { mark: '■', name: 'Cuadrado', color: '#e9a8ee' },
];

function terminal(value, index, side) {
  const { mark, name, color } = symbols[value - 1];
  const group = side === 'source' ? 'Origen' : 'Destino';
  return `<button class="terminal" type="button" data-side="${side}" data-terminal="${index + 1}" aria-label="${group}: ${name}" aria-pressed="false" style="--terminal:${color}"><span>${mark}</span></button>`;
}

function sessionValue(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

function saveSessionValue(key, value) {
  try { sessionStorage.setItem(key, value); } catch { /* Play is still available. */ }
}

function ruleGuide(rules, puzzle) {
  if (rules.legend.length) {
    return `<div class="challenge-legend" aria-label="Clave de desfase">${rules.legend.map(([from, to]) => {
      const source = symbols[from - 1];
      const target = symbols[to - 1];
      return `<span aria-label="${source.name} con ${target.name}"><b style="color:${source.color}">${source.mark}</b> → <b style="color:${target.color}">${target.mark}</b></span>`;
    }).join('')}</div>`;
  }
  if (rules.sequence.length) {
    return `<div class="challenge-sequence" aria-label="Orden de conexión">${rules.sequence.map((index) => {
      const symbol = symbols[puzzle.source[index - 1] - 1];
      return `<span data-sequence-origin="${index}" aria-label="${symbol.name}" style="color:${symbol.color}">${symbol.mark}</span>`;
    }).join('')}</div>`;
  }
  return '';
}

async function soloRoom(challenge) {
  const key = challenge ? 'apagon-solo-challenge-room' : 'apagon-solo-room';
  const code = sessionValue(key);

  if (roomPattern.test(code)) {
    try {
      const saved = await game('state', { code });
      if (saved.host) return saved;
    } catch (error) {
      if (error.reason !== 'not_found') throw error;
    }
  }

  const created = await game('create');
  saveSessionValue(key, created.code);
  return created;
}

function soloCity() {
  return `<section class="solo-city" aria-label="Estado de Santiago">
    <div class="projector-stage solo-stage" id="solo-stage">
      ${skyline()}<div class="stage-shade"></div>
      <div class="solo-hud">
        <div>
          <p class="eyebrow" id="solo-phase">MODO SOLO</p>
          <strong class="timer" id="solo-clock" aria-label="Reloj de la ronda">01:30</strong>
          <div class="timer-track" aria-hidden="true"><div id="solo-time-bar"></div></div>
        </div>
        <strong id="solo-progress" role="status">0 / 4 sectores</strong>
      </div>
    </div>
    <div class="solo-districts" aria-label="Sectores de Santiago">
      ${districts.map((name, index) => `<span class="solo-district" data-solo-district="${index + 1}">${name}</span>`).join('')}
    </div>
  </section>`;
}

async function controller(code, { solo = false, challenge = false } = {}) {
  document.body.dataset.view = solo ? 'solo' : 'controller';
  const panel = `<div id="phone-screen"><p class="pending" role="status">${solo ? 'Preparando tu circuito…' : 'Buscando la sala…'}</p></div>
      <p class="feedback" id="phone-feedback" role="status"></p>`;
  app.innerHTML = `${header(`<div class="top-actions">${connectionBadge()}${soundButton()}</div>`)}
    ${solo ? `<main class="solo-content">${soloCity()}<section class="solo-console" aria-label="Circuito">${panel}</section></main>` : `<main class="phone">
      <div class="phone-session"><span class="eyebrow">SALA ${code}</span><span id="phone-progress">0 / 4 sectores</span></div>
      <div class="phone-track" aria-hidden="true"><div id="phone-time-bar"></div></div>
      ${panel}
    </main>`}`;
  const screen = select('#phone-screen');
  const feedback = select('#phone-feedback');
  const soloStage = select('#solo-stage');
  const soloClock = select('#solo-clock');
  const timeBar = select(solo ? '#solo-time-bar' : '#phone-time-bar');
  const play = soundControl();
  let room;
  let state;
  let renderedKey;
  let activeTerminal = null;
  let connections = Array(4).fill(0);
  let busy = false;
  let rules;
  let hintUsedRound;
  let markedPair;
  let revealUntil = 0;
  let previewUntil = 0;
  let rememberedPhase;

  function hasUsedHint() {
    return hintUsedRound === state.round || sessionValue('apagon-hint-' + state.round) === '1';
  }

  function paintMemory() {
    if (rules?.kind !== 'memory') return;
    const board = screen.querySelector('.puzzle');
    if (!board) return;
    const seconds = Math.max(0, Math.ceil((revealUntil - Date.now()) / 1000));
    const preview = Date.now() < previewUntil;
    const caption = screen.querySelector('#memory-status');
    const message = seconds ? `Destinos visibles · ${seconds} s` : 'Destinos ocultos';
    if (caption.textContent !== message) caption.textContent = message;
    const covered = seconds === 0;
    if (board.dataset.covered === String(covered) && board.dataset.preview === String(preview)) return;
    board.dataset.covered = String(covered);
    board.dataset.preview = String(preview);
    for (const button of board.querySelectorAll('.terminal')) button.disabled = preview;
    screen.querySelector('#hint').disabled = preview || busy || !room || hasUsedHint();
    for (const button of board.querySelectorAll('[data-side="target"]')) {
      const index = Number(button.dataset.terminal);
      button.classList.toggle('covered', covered);
      button.setAttribute('aria-label', covered
        ? `Destino: posición ${index}`
        : `Destino: ${symbols[rules.target[index - 1] - 1].name}`);
    }
  }

  function flashBoard(cue) {
    const board = screen.querySelector('.puzzle');
    if (!board) return;
    board.dataset.feedback = cue;
    setTimeout(() => {
      if (board.dataset.feedback === cue) delete board.dataset.feedback;
    }, 650);
  }

  function renderSoloCity(phase, seconds) {
    soloClock.textContent = countdown(seconds);
    soloClock.classList.toggle('urgent', phase === 'running' && seconds <= 15);
    if (soloStage.dataset.round === state.round && soloStage.dataset.phase === phase
        && Number(soloStage.dataset.revision) === state.revision) return;
    soloStage.dataset.round = state.round;
    soloStage.dataset.phase = phase;
    soloStage.dataset.revision = String(state.revision);
    select('#solo-phase').textContent = { lobby: 'MODO SOLO', running: 'TIEMPO RESTANTE', won: 'TIEMPO SOBRANTE', lost: 'TIEMPO AGOTADO' }[phase];
    select('#solo-progress').textContent = `${state.restored.length} / 4 sectores`;
    for (const card of app.querySelectorAll('[data-solo-district]')) {
      const id = Number(card.dataset.soloDistrict);
      const lit = state.restored.includes(id);
      card.classList.toggle('lit', lit);
      card.setAttribute('aria-label', `${districts[id - 1]}, ${lit ? 'restaurado' : 'sin energía'}`);
      select(`[data-light="${id}"]`).classList.toggle('lit', lit);
    }
  }

  function paintWires() {
    const puzzle = state.puzzle;
    const secondList = connections.filter(Boolean);
    for (const button of screen.querySelectorAll('.terminal')) {
      const index = Number(button.dataset.terminal);
      const isSource = button.dataset.side === 'source';
      button.classList.toggle('connected', isSource ? Boolean(connections[index - 1]) : secondList.includes(index));
      button.setAttribute('aria-pressed', String(isSource && index === activeTerminal));
      button.classList.toggle('hint-mark', index === markedPair?.[isSource ? 0 : 1]);
    }
    const wires = screen.querySelector('.wires');
    wires.innerHTML = connections.map((target, index) => {
      if (!target) return '';
      const y1 = 12.5 + 25 * index;
      const y2 = 12.5 + 25 * (target - 1);
      return `<path d="M0 ${y1} C48 ${y1},52 ${y2},100 ${y2}" stroke="${symbols[puzzle.source[index] - 1].color}"/>`;
    }).join('');
    screen.querySelector('#solve').disabled = busy || !room || secondList.length !== 4;
    screen.querySelector('#clear').disabled = busy || (!activeTerminal && !secondList.length);
    const hint = screen.querySelector('#hint');
    hint.disabled = busy || !room || hasUsedHint() || (rules.kind === 'memory' && Date.now() < previewUntil);
    hint.textContent = hasUsedHint() ? 'Pista usada' : rules.kind === 'memory' ? 'Revelar' : 'Pista';
    const next = rules.sequence.find((index) => !connections[index - 1]);
    for (const step of screen.querySelectorAll('[data-sequence-origin]')) {
      const index = Number(step.dataset.sequenceOrigin);
      step.classList.toggle('done', Boolean(connections[index - 1]));
      step.classList.toggle('next', index === next);
    }
    paintMemory();
  }

  function render() {
    if (!state) return;
    const seconds = secondsLeft(state);
    const phase = state.phase === 'running' && seconds === 0 ? 'lost' : state.phase;
    if (solo) renderSoloCity(phase, seconds);
    else select('#phone-progress').textContent = phase === 'running'
      ? `${countdown(seconds)}  ·  ${state.restored.length} / 4`
      : `${state.restored.length} / 4 sectores`;
    timeBar.style.width = `${seconds / 90 * 100}%`;
    const key = `${state.round}:${phase}:${state.puzzle?.id ?? ''}:${solo && phase === 'lost' ? state.phase : ''}`;
    if (key === renderedKey) {
      paintMemory();
      return;
    }
    if (rememberedPhase === 'running' && (phase === 'won' || phase === 'lost')) play(phase);
    rememberedPhase = phase;
    renderedKey = key;
    activeTerminal = null;
    connections = Array(4).fill(0);
    markedPair = undefined;
    rules = undefined;
    feedback.textContent = '';

    if (phase !== 'running' || !state.puzzle) {
      const titles = { lobby: solo ? 'Todo listo' : 'En espera', won: solo ? '¡Santiago volvió a brillar!' : '¡Volvió la luz!', lost: 'Se acabó el tiempo.' };
      const lines = solo
        ? { lobby: 'Enciende los cuatro sectores en 90 segundos.', won: 'Restauraste los cuatro sectores.', lost: `Restauraste ${state.restored.length} de 4 sectores.` }
        : { lobby: 'El anfitrión iniciará la ronda desde el proyector.', won: 'Mira el proyector. Santiago está encendido.', lost: 'Mira el proyector y espera una nueva ronda.' };
      const action = solo && titles[phase]
        ? `<div class="solo-result-actions"><button id="solo-replay" class="button primary" type="button" ${busy || !room ? 'disabled' : ''}>${phase === 'lobby' ? 'Iniciar ronda' : 'Volver a jugar'}</button>
          ${phase === 'won' ? '<button id="solo-share" class="button quiet" type="button">Compartir resultado</button>' : ''}
          ${phase === 'won' && !challenge ? '<a class="button quiet" href="/?solo&amp;reto">Jugar modo reto</a>' : ''}
          ${phase === 'won' ? builderDayLink('button quiet builderday-action') : ''}</div>`
        : '';
      const results = solo && (state.phase === 'won' || state.phase === 'lost')
        ? soloResultMarkup(state, challenge ? 'challenge' : 'classic', { art: '/brigada-de-luz.png' }) : '';
      screen.innerHTML = `<div class="phone-result" data-phase="${phase}"><span class="phone-bolt">${bolt}</span><h1>${titles[phase] || 'Sincronizando'}</h1><p>${lines[phase] || 'Actualizando tu circuito.'}</p>${results}${action}</div>`;
      return;
    }

    const puzzle = state.puzzle;
    rules = challenge ? challengeRules(puzzle, state.restored.length) : {
      kind: 'match', target: puzzle.target, legend: [], sequence: [],
      instructions: 'Toca un terminal de origen y luego su símbolo en el destino.',
    };
    if (rules.kind === 'memory') {
      const memoryKey = 'apagon-memory-' + state.round;
      previewUntil = Number(sessionValue(memoryKey)) || Date.now() + 7500;
      saveSessionValue(memoryKey, previewUntil);
      revealUntil = Math.max(previewUntil, Number(sessionValue(memoryKey + '-hint')));
    }
    screen.innerHTML = `<div class="puzzle-intro"><p class="eyebrow">TU SECTOR</p><h1>${districts[puzzle.id - 1]}</h1>
      ${challenge ? `<p class="challenge-label">${state.restored.length + 1} / 4 · ${rules.title}</p>` : ''}
      <p>${rules.instructions}</p></div>
      ${ruleGuide(rules, puzzle)}
      ${rules.kind === 'memory' ? '<p class="memory-status" id="memory-status"></p>' : ''}
      <div class="puzzle" data-challenge="${rules.kind}" aria-label="Panel de conexiones">
        <div class="terminal-side-label">ORIGEN</div><div></div><div class="terminal-side-label">DESTINO</div>
        <div class="terminal-list">${puzzle.source.map((value, index) => terminal(value, index, 'source')).join('')}</div>
        <svg class="wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
        <div class="terminal-list">${rules.target.map((value, index) => terminal(value, index, 'target')).join('')}</div>
      </div>
      <div class="puzzle-actions puzzle-tools"><button id="clear" class="button quiet" type="button">Borrar</button><button id="hint" class="button quiet" type="button">Pista</button><button id="solve" class="button primary" type="button">${bolt} Restaurar sector</button></div>
      <p class="keyboard-tip">1–4 origen · Q W E R destino · Enter restaura</p>`;
    paintWires();
  }

  async function startSoloRound() {
    busy = true;
    const action = screen.querySelector('#solo-replay');
    if (action) action.disabled = true;
    feedback.textContent = '';
    try {
      await room.send(state.phase === 'lobby' ? 'start' : 'replay');
    } catch (error) {
      feedback.textContent = error.message;
      void room.refresh();
    } finally {
      busy = false;
      const replay = screen.querySelector('#solo-replay');
      if (replay) replay.disabled = false;
      if (screen.querySelector('#solve')) paintWires();
    }
  }

  async function shareResult() {
    const url = new URL(challenge ? '/?solo&reto' : '/?solo', location.origin).href;
    const elapsed = soloElapsed(state);
    const time = elapsed === null ? '' : ` en ${countdown(elapsed)}`;
    const invitation = `⚡ APAGÓN · Restauré los cuatro sectores de Santiago${time}.${challenge ? ' Modo reto.' : ''} ¿Puedes superarme?`;
    const message = votingOpen()
      ? `${invitation}\nAPAGÓN en Builder Day Santiago\n${builderDayEntry}`
      : invitation;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'APAGÓN', text: message, url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(message + '\n' + url);
      feedback.textContent = 'Resultado copiado.';
    } catch {
      feedback.textContent = url;
    }
  }

  screen.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button || busy || !room) return;
    if (button.id === 'solo-replay') {
      await startSoloRound();
      return;
    }
    if (button.id === 'solo-share' && state?.phase === 'won') {
      await shareResult();
      return;
    }
    if (!state?.puzzle) return;
    const terminalIndex = Number(button.dataset.terminal);
    if (button.id === 'clear') {
      activeTerminal = null;
      connections.fill(0);
      markedPair = undefined;
      feedback.textContent = '';
      paintWires();
    } else if (button.id === 'hint') {
      if (hasUsedHint()) return;
      const puzzle = state.puzzle;
      if (rules.kind === 'memory') {
        revealUntil = Date.now() + 3500;
        saveSessionValue('apagon-memory-' + state.round + '-hint', revealUntil);
        feedback.textContent = 'Los destinos quedan visibles por tres segundos.';
      } else {
        const order = rules.sequence.length ? rules.sequence : [1, 2, 3, 4];
        const source = order.find((index) => connections[index - 1] !== puzzle.target.indexOf(puzzle.source[index - 1]) + 1);
        if (!source) {
          feedback.textContent = 'El circuito está listo para restaurarse.';
          return;
        }
        markedPair = [source, puzzle.target.indexOf(puzzle.source[source - 1]) + 1];
        feedback.textContent = 'Busca el par iluminado.';
      }
      hintUsedRound = state.round;
      saveSessionValue('apagon-hint-' + state.round, '1');
      flashBoard('hint');
      paintWires();
    } else if (button.dataset.side === 'source') {
      const next = rules.sequence.find((index) => !connections[index - 1]);
      if (next && !connections[terminalIndex - 1] && next !== terminalIndex) {
        feedback.textContent = `El siguiente origen es ${symbols[state.puzzle.source[next - 1] - 1].name.toLowerCase()}.`;
        flashBoard('incorrect');
        play('incorrect');
        return;
      }
      activeTerminal = activeTerminal === terminalIndex ? null : terminalIndex;
      feedback.textContent = '';
      paintWires();
    } else if (button.dataset.side === 'target') {
      if (activeTerminal === null) {
        feedback.textContent = 'Elige primero un terminal de origen.';
        return;
      }
      const occupied = connections.indexOf(terminalIndex);
      if (occupied !== -1) connections[occupied] = 0;
      connections[activeTerminal - 1] = terminalIndex;
      activeTerminal = null;
      feedback.textContent = '';
      play('connect');
      paintWires();
    } else if (button.id === 'solve') {
      busy = true;
      const puzzle = state.puzzle;
      const submittedKey = renderedKey;
      paintWires();
      try {
        const result = await room.send('solve', { district: puzzle.id, connections: [...connections] });
        if (result.outcome === 'restored') {
          feedback.textContent = `¡${districts[puzzle.id - 1]} recuperó la luz!`;
          if (result.phase === 'running') play('restore');
        } else if (result.outcome === 'already' || result.outcome === 'changed') {
          feedback.textContent = solo ? 'El sector ya recuperó la luz.' : 'Otra cuadrilla se adelantó. Ya tienes un nuevo sector.';
        } else if (result.outcome === 'incorrect' && renderedKey === submittedKey) {
          feedback.textContent = 'Hay terminales cruzados. Revisa los símbolos.';
          flashBoard('incorrect');
          play('incorrect');
        }
      } catch (error) {
        feedback.textContent = error.message;
        void room.refresh();
      } finally {
        busy = false;
        if (screen.querySelector('#solve')) paintWires();
        const replay = screen.querySelector('#solo-replay');
        if (replay) replay.disabled = false;
      }
    }
  });

  function keyboard(event) {
    if (!rules || busy || event.repeat || event.ctrlKey || event.metaKey || event.altKey
        || event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    let selector;
    if (/^[1-4]$/.test(key)) selector = `[data-side="source"][data-terminal="${key}"]`;
    else if (/^[qwer]$/.test(key)) selector = `[data-side="target"][data-terminal="${'qwer'.indexOf(key) + 1}"]`;
    else if (key === 'enter' && !event.target.closest?.('button, a')) selector = '#solve';
    else if (key === 'escape') selector = '#clear';
    if (!selector) return;
    const button = screen.querySelector(selector);
    if (!button || button.disabled) return;
    event.preventDefault();
    button.click();
  }

  try {
    const initial = solo ? await soloRoom(challenge) : undefined;
    room = await connectRoom(initial?.code ?? code, {
      initial, subscribe: !solo,
      update(next) { state = next; render(); },
      connection: connectionState,
    });
    if (solo && state.phase === 'lobby') void startSoloRound();
    else if (solo && screen.querySelector('#solo-replay')) screen.querySelector('#solo-replay').disabled = false;
    if (screen.querySelector('#solve')) paintWires();
  } catch (error) {
    showLoadError(error, solo);
    return;
  }
  document.addEventListener('keydown', keyboard);
  const timer = setInterval(render, 100);
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      document.removeEventListener('keydown', keyboard);
      clearInterval(timer);
      room.close();
    }
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void room.refresh();
  });
}

const mode = query.has('sala') ? 'sala' : query.has('jugar') ? 'jugar' : null;
const code = mode ? codeFrom(query.get(mode)) : '';
if (mode && roomPattern.test(code)) {
  if (mode === 'sala') void projector(code);
  else void controller(code);
} else if (!mode && query.has('solo')) {
  void controller(undefined, { solo: true, challenge: query.has('reto') });
} else if (!mode && query.has('demo')) {
  document.body.dataset.view = 'demo';
  app.innerHTML = `${header(builderDayLink())}<main class="express-demo"></main>`;
  mountExpressDemo(select('main'));
} else showHome(mode ? 'El enlace de la sala no es válido. Pide el código al anfitrión.' : '');
