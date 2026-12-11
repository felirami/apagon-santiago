import { expect, test } from '@playwright/test';

const symbols = ['Estrella', 'Triángulo', 'Círculo', 'Cuadrado'];

function terminal(page, side, symbol) {
  return page.getByRole('button', { name: `${side}: ${symbol}`, exact: true });
}

async function restoreSector(page) {
  await page.getByRole('button', { name: 'Restaurar sector', exact: true }).tap();
}

async function expectFits(page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('a mobile player can win all four challenge circuits', async ({ browser, baseURL }) => {
  const player = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await player.newPage();
    await page.goto('/');
    await page.getByRole('link', { name: /Modo reto/ }).tap();

    const stage = page.locator('#solo-stage');
    const board = page.locator('.puzzle');
    const progress = page.locator('#solo-progress');
    const destinations = board.locator('[data-side="target"]');

    await expect(stage).toHaveAttribute('data-phase', 'running');
    await expect(board).toHaveAttribute('data-challenge', 'match');
    await expectFits(page);
    for (const symbol of symbols) {
      const origin = await terminal(page, 'Origen', symbol).getAttribute('data-terminal');
      const destination = await terminal(page, 'Destino', symbol).getAttribute('data-terminal');
      await page.keyboard.press(origin);
      await page.keyboard.press('qwer'[Number(destination) - 1]);
    }
    await page.keyboard.press('Enter');

    await expect(progress).toHaveText('1 / 4 sectores');
    await expect(board).toHaveAttribute('data-challenge', 'shift');
    const legend = page.locator('.challenge-legend span');
    await expect(legend).toHaveCount(4);
    await expectFits(page);
    const translations = await legend.evaluateAll((entries) =>
      entries.map((entry) => entry.getAttribute('aria-label').split(' con ')));
    for (const [from, to] of translations) {
      expect(from).not.toBe(to);
      await terminal(page, 'Origen', from).tap();
      await terminal(page, 'Destino', to).tap();
    }
    await restoreSector(page);

    await expect(progress).toHaveText('2 / 4 sectores');
    await expect(board).toHaveAttribute('data-challenge', 'memory');
    await page.setViewportSize({ width: 390, height: 844 });
    await expectFits(page);
    await expect(destinations.first()).toBeDisabled();
    const labels = await destinations.evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute('aria-label')));
    await expect(destinations.and(page.locator('.covered'))).toHaveCount(4, { timeout: 12_000 });
    await page.getByRole('button', { name: 'Revelar', exact: true }).tap();
    await expect(board).toHaveAttribute('data-covered', 'false');
    expect(await destinations.evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute('aria-label')))).toEqual(labels);
    await expect(board).toHaveAttribute('data-covered', 'true');
    for (const symbol of symbols) {
      await terminal(page, 'Origen', symbol).tap();
      const position = labels.indexOf(`Destino: ${symbol}`) + 1;
      expect(position).toBeGreaterThan(0);
      await terminal(page, 'Destino', `posición ${position}`).tap();
    }
    await restoreSector(page);

    await expect(progress).toHaveText('3 / 4 sectores');
    await expect(board).toHaveAttribute('data-challenge', 'sequence');
    const guide = page.locator('.challenge-sequence [data-sequence-origin]');
    await expect(guide).toHaveCount(4);
    const order = await guide.evaluateAll((steps) => steps.map((step) => step.getAttribute('aria-label')));
    await terminal(page, 'Origen', order[1]).tap();
    await expect(page.locator('#phone-feedback')).toContainText('El siguiente origen');
    for (const symbol of order) {
      await terminal(page, 'Origen', symbol).tap();
      await terminal(page, 'Destino', symbol).tap();
    }
    await restoreSector(page);

    await expect(stage).toHaveAttribute('data-phase', 'won');
    await expect(progress).toHaveText('4 / 4 sectores');
    await expect(stage.locator('.district-light.lit')).toHaveCount(4);
    await expect(page.getByRole('heading', { name: '¡Santiago volvió a brillar!' })).toBeVisible();
    await expect(page.getByLabel('Resultados personales')).toContainText('NUEVO RÉCORD PERSONAL');
    const [minutes, seconds] = (await page.locator('#solo-clock').innerText()).split(':').map(Number);
    const elapsed = await page.getByLabel('Resultados personales').getByText('Tiempo', { exact: true })
      .evaluate((label) => Number.parseInt(label.nextElementSibling.textContent, 10));
    expect(minutes * 60 + seconds + elapsed).toBe(90);
    await expect(page.locator('.solo-score-art')).toHaveJSProperty('complete', true);
    await expect.poll(() => page.locator('.solo-score-art').evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Compartir resultado' })).toBeVisible();
  } finally {
    await player.close();
  }
});
