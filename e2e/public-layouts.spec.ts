import { expect, test } from '@playwright/test';
import { acceptDialogs, storedKeys } from './helpers';

test.describe('public layouts @readonly', () => {
  test('browses the gallery and loads a layout into the editor', async ({ page }) => {
    acceptDialogs(page);
    await page.goto('/public-layouts');
    await expect(page.getByRole('heading', { name: 'Public Layouts Gallery' })).toBeVisible();
    const card = page.locator('.layout-card').first();
    await expect(card).toBeVisible();
    const name = (await card.locator('.layout-name').innerText()).trim();

    await card.click();
    const modal = page.locator('.layout-detail-modal');
    await expect(modal.getByRole('heading', { level: 2 })).toHaveText(name);
    await modal.getByRole('button', { name: 'Load Layout' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.app-header .header-info')).toContainText(name);
    await expect(page.locator('.canvas-container canvas').first()).toBeVisible();
    await expect.poll(async () => (await storedKeys(page)).length).toBeGreaterThan(0);
  });

  test('opens a shared public layout by URL', async ({ page, request }) => {
    const res = await request.get('/api/layouts/public?limit=1');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.total).toBeGreaterThan(0);
    const layout = body.layouts[0];

    acceptDialogs(page);
    await page.goto('/layout/' + layout.id);
    await expect(page.locator('.app-header .header-info')).toContainText(layout.name);
    await expect(page.locator('.app-header .header-info')).toContainText('by ' + layout.owner.username);
    await expect(page.locator('.canvas-container canvas').first()).toBeVisible();
    await expect.poll(async () => (await storedKeys(page)).length).toBe(layout.data.keys.length);
  });
});
