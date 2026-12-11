import { expect, test } from '@playwright/test';

const cutoff = Date.parse('2026-12-10T21:36:00-03:00');
const cityPage = 'https://supabase.com/builderday/city/santiago';

for (const path of ['/', '/?demo']) {
  test(`Builder Day links switch at the verified cutoff on ${path}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(cutoff - 1000));
    await page.goto(path);
    await expect(page.getByRole('link', { name: 'Ver APAGÓN en Builder Day', exact: true }))
      .toHaveAttribute('href', `${cityPage}/p/apagon`);

    await page.clock.setFixedTime(new Date(cutoff));
    await page.reload();
    await expect(page.getByRole('link', { name: 'Resultados de Santiago', exact: true }))
      .toHaveAttribute('href', `${cityPage}#ranking`);
  });
}
