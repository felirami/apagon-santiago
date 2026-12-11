import { createClient } from '@supabase/supabase-js';

const messages = {
  invalid: 'Revisa el código e inténtalo de nuevo.',
  not_found: 'No encontramos esa sala. Revisa el código con el anfitrión.',
  host_only: 'Esta acción está reservada para el anfitrión de la sala.',
  room_limit: 'Este navegador ya creó varias salas. Usa una sala existente.',
  unconfigured: 'Esta instancia necesita una conexión con Supabase.',
  connection: 'Se perdió la conexión con la central. Intenta de nuevo.',
};

export function codeFrom(value) {
  return value?.trim().toUpperCase().replace(/[\s-]/g, '') || '';
}

export async function game(action, fields = {}) {
  const started = Date.now();
  let response;
  try {
    response = await fetch('/api/game', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...fields }),
      signal: AbortSignal.timeout(8500),
    });
  } catch {
    throw new Error(messages.connection);
  }
  const state = await response.json().catch(() => ({ error: 'connection' }));
  if (!response.ok || state.error) {
    const error = new Error(messages[state.error] || messages.connection);
    error.reason = state.error;
    throw error;
  }
  state.clockOffset = Date.parse(state.server_now) - (started + Date.now()) / 2;
  return state;
}

export async function connectRoom(code, { update, connection, initial, subscribe = true }) {
  const first = initial ?? await game('state', { code });
  let current;

  function accept(next) {
    if (current && (next.revision < current.revision ||
        (next.revision === current.revision && Date.parse(next.server_now) < Date.parse(current.server_now)))) {
      return;
    }
    current = next;
    update(next);
  }

  accept(first);

  let live = !subscribe;
  let refreshing = false;
  let refreshAgain = false;
  async function refresh() {
    if (refreshing) {
      refreshAgain = true;
      return;
    }
    refreshing = true;
    try {
      accept(await game('state', { code }));
      connection(live ? 'live' : 'sync');
    } catch {
      connection('offline');
    } finally {
      refreshing = false;
      if (refreshAgain) {
        refreshAgain = false;
        void refresh();
      }
    }
  }

  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  let realtime;
  if (!subscribe) connection('live');
  if (subscribe && url && key) {
    realtime = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    realtime.channel('apagon:' + first.topic)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'apagon_signals', filter: 'topic=eq.' + first.topic,
      }, () => void refresh())
      .subscribe((status) => {
        live = status === 'SUBSCRIBED';
        connection(live ? 'live' : 'sync');
        if (live) void refresh();
      });
  }
  const poll = setInterval(() => {
    if (!document.hidden) void refresh();
  }, 4000);
  const resync = () => {
    if (!document.hidden) void refresh();
  };
  document.addEventListener('visibilitychange', resync);
  window.addEventListener('online', resync);
  return {
    refresh,
    async send(action, fields = {}) {
      const next = await game(action, { code, round: current.round, ...fields });
      accept(next);
      return next;
    },
    close() {
      clearInterval(poll);
      document.removeEventListener('visibilitychange', resync);
      window.removeEventListener('online', resync);
      if (realtime) void realtime.removeAllChannels();
    },
  };
}

export function secondsLeft(state) {
  if (!state || state.phase === 'lobby') return 90;
  const won = state.phase === 'won';
  const now = won ? Date.parse(state.finished_at) : Date.now() + state.clockOffset;
  const remaining = (Date.parse(state.deadline) - now) / 1000;
  return Math.min(90, Math.max(0, won ? Math.floor(remaining) : Math.ceil(remaining)));
}

export function countdown(seconds) {
  return '0' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
