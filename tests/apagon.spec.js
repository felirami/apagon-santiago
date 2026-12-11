import { expect, test } from '@playwright/test';

async function post(context, action, params = {}) {
  const response = await context.request.post('/api/game', { data: { action, ...params } });
  return { status: response.status(), data: await response.json() };
}

function answer(puzzle) {
  return puzzle.source.map((symbol) => puzzle.target.indexOf(symbol) + 1);
}

test('projector and phone sync, win, reconnect, and replay', async ({ browser, baseURL }) => {
  const host = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  const player = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const screen = await host.newPage();
    let signals = 0;
    screen.on('websocket', (socket) => {
      socket.on('framereceived', ({ payload }) => {
        const frame = payload.toString();
        if (frame.includes('postgres_changes') && frame.includes('apagon_signals')) signals++;
      });
    });
    await screen.goto('/');
    await screen.getByRole('button', { name: 'Crear sala' }).click();
    await expect(screen.getByRole('button', { name: 'Iniciar ronda' })).toBeVisible();
    const code = new URL(screen.url()).searchParams.get('sala');
    expect(code).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
    await expect(screen.getByLabel('Código QR para unirse a la sala')).toBeVisible();

    const phone = await player.newPage();
    await phone.goto('/');
    await phone.getByRole('textbox', { name: 'Código de sala' }).fill(code);
    await phone.getByRole('button', { name: 'Unirme' }).click();
    await expect(phone.getByRole('heading', { name: 'En espera' })).toBeVisible();
    await expect(screen.getByText('En vivo', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(phone.getByText('En vivo', { exact: true })).toBeVisible({ timeout: 15_000 });

    const lobby = (await post(player, 'state', { code })).data;
    const forbidden = await post(player, 'start', { code, round: lobby.round });
    expect(forbidden.status).toBe(403);

    await screen.getByRole('button', { name: 'Iniciar ronda' }).click();
    await expect(phone.getByRole('button', { name: 'Origen: Estrella' })).toBeVisible();
    const first = (await post(player, 'state', { code })).data;
    await phone.reload();
    await expect(phone.locator('.puzzle-intro h1')).toBeVisible();
    expect((await post(player, 'state', { code })).data.puzzle.id).toBe(first.puzzle.id);

    const wrong = await post(player, 'solve', {
      code, round: first.round, district: first.puzzle.id, connections: [1, 1, 1, 1],
    });
    expect(wrong.data.outcome).toBe('incorrect');
    expect(wrong.data.restored).toEqual([]);

    const firstSolve = {
      code, round: first.round, district: first.puzzle.id, connections: answer(first.puzzle),
    };
    for (let count = 1; count <= 4; count++) {
      await expect(phone.getByRole('button', { name: 'Origen: Estrella' })).toBeVisible();
      for (const symbol of ['Estrella', 'Triángulo', 'Círculo', 'Cuadrado']) {
        await phone.getByRole('button', { name: 'Origen: ' + symbol }).tap();
        await phone.getByRole('button', { name: 'Destino: ' + symbol }).tap();
      }
      const before = signals;
      await phone.getByRole('button', { name: 'Restaurar sector' }).tap();
      await expect.poll(() => signals, { timeout: 6000 }).toBeGreaterThan(before);
      await expect(screen.locator('#progress')).toHaveText(`${count} / 4 sectores`);
      await expect(screen.locator('.district-light.lit')).toHaveCount(count);

      if (count === 1) {
        const duplicate = await post(player, 'solve', firstSolve);
        expect(duplicate.data.outcome).toBe('already');
        expect(duplicate.data.restored).toEqual([first.puzzle.id]);
        expect(duplicate.data.revision).toBe(first.revision + 1);
      }
    }
    await expect(screen.getByRole('heading', { name: '¡Santiago volvió a brillar!' })).toBeVisible();
    await expect(phone.getByRole('heading', { name: '¡Volvió la luz!' })).toBeVisible();
    const forbiddenReplay = await post(player, 'replay', { code, round: first.round });
    expect(forbiddenReplay.status).toBe(403);
    await screen.getByRole('button', { name: 'Volver a jugar' }).click();
    await expect(screen.locator('#progress')).toHaveText('0 / 4 sectores');
    await expect(screen.locator('.district-light.lit')).toHaveCount(0);
    await expect(phone.getByRole('button', { name: 'Origen: Estrella' })).toBeVisible();
    const stale = await post(player, 'solve', firstSolve);
    expect(stale.data.outcome).toBe('stale');
    expect(stale.data.restored).toEqual([]);
    expect(stale.data.round).not.toBe(first.round);
  } finally {
    await Promise.all([host.close(), player.close()]);
  }
});

test('expired solves leave the finished round unchanged', async ({ request }) => {
  const created = (await request.post('/api/game', { data: { action: 'create' } }));
  expect(created.ok()).toBeTruthy();
  const { round, code } = await created.json();
  const start = await request.post('/api/game', { data: { action: 'start', code, round } });
  const active = await start.json();
  expect(active.phase).toBe('running');

  await expect.poll(async () => {
    const response = await request.post('/api/game', { data: { action: 'state', code } });
    return (await response.json()).phase;
  }, { timeout: 100_000, intervals: [5000] }).toBe('lost');

  const late = await request.post('/api/game', {
    data: { action: 'solve', code, round, district: active.puzzle.id, connections: answer(active.puzzle) },
  });
  expect(late.ok()).toBeTruthy();
  const result = await late.json();
  expect(result.phase).toBe('lost');
  expect(result.outcome).toBe('late');
  expect(result.restored).toEqual([]);
  expect(result.revision).toBe(active.revision);
});
