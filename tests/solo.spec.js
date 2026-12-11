import { expect, test } from '@playwright/test';

const symbols = ['Estrella', 'Triángulo', 'Círculo', 'Cuadrado'];

async function restoreDistrict(page) {
  for (const symbol of symbols) {
    await page.getByRole('button', { name: `Origen: ${symbol}`, exact: true }).tap();
    await page.getByRole('button', { name: `Destino: ${symbol}`, exact: true }).tap();
  }
  await page.getByRole('button', { name: 'Restaurar sector', exact: true }).tap();
}

test('a solo player can restore the city, resume on reload, and replay', async ({ browser, baseURL }) => {
  const player = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await player.newPage();
    await page.goto('/');
    await page.getByRole('link', { name: 'Jugar solo', exact: true }).tap();
    await expect.poll(() => new URL(page.url()).searchParams.has('solo')).toBe(true);

    const stage = page.locator('#solo-stage');
    const progress = page.locator('#solo-progress');
    const lights = stage.locator('.district-light.lit');
    await expect(stage).toHaveAttribute('data-phase', 'running');
    await expect(stage).toHaveAttribute('data-round', /.+/);
    const initialRound = await stage.getAttribute('data-round');
    await expect(progress).toHaveText('0 / 4 sectores');
    await expect(page.getByLabel('Código QR para unirse a la sala')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    for (let count = 1; count <= 4; count++) {
      await restoreDistrict(page);
      await expect(progress).toHaveText(`${count} / 4 sectores`);
      await expect(lights).toHaveCount(count);
      if (count === 1) {
        await page.reload();
        await expect(stage).toHaveAttribute('data-phase', 'running');
        await expect(stage).toHaveAttribute('data-round', initialRound);
        await expect(progress).toHaveText('1 / 4 sectores');
        await expect(lights).toHaveCount(1);
      }
    }

    await expect(stage).toHaveAttribute('data-phase', 'won');
    await expect(page.getByRole('heading', { name: '¡Santiago volvió a brillar!' })).toBeVisible();
    await page.getByRole('button', { name: 'Volver a jugar', exact: true }).tap();
    await expect(stage).toHaveAttribute('data-phase', 'running');
    await expect(stage).not.toHaveAttribute('data-round', initialRound);
    await expect(progress).toHaveText('0 / 4 sectores');
    await expect(lights).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Origen: Estrella', exact: true })).toBeVisible();
  } finally {
    await player.close();
  }
});
