import { expect, test } from '@playwright/test';
import { seedSession, seedUser, withDb } from './db';
import { addAndEditKey, fileMenu, newLayout, openEditor, rawLayoutData, readStore, storedKeys } from './helpers';

test.describe('logged out @readonly', () => {
  test('API reports unauthenticated and the UI offers login', async ({ page, request }) => {
    const me = await request.get('/api/auth/me');
    expect(me.status()).toBe(401);
    const mine = await request.get('/api/layouts');
    expect(mine.status()).toBe(401);

    await openEditor(page);
    await expect(page.getByRole('button', { name: 'Login with Discord' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Browse Layouts' })).toBeVisible();
    await expect(page.locator('.user-menu-button')).toHaveCount(0);

    await page.locator('.menu-bar .menu-item', { hasText: 'File' }).click();
    await expect(page.locator('.menu-dropdown-item', { hasText: 'New' })).toBeVisible();
    await expect(page.locator('.menu-dropdown-item', { hasText: 'Save...' })).toHaveCount(0);

    await page.goto('/my-layouts');
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('logged in @write', () => {
  test('saves a layout to the account, persists across reload and lists it in My Layouts', async ({ page, context, baseURL }) => {
    const username = 'e2e-user-' + Date.now();
    const layoutName = 'E2E Saved ' + Date.now();
    const { user, cookie } = await withDb(async (client) => {
      const seeded = await seedUser(client, username);
      return { user: seeded, cookie: await seedSession(client, seeded) };
    });
    await context.addCookies([{ name: 'kle.sid', value: cookie, url: baseURL! }]);

    await openEditor(page);
    await expect(page.locator('.user-menu-button .user-name')).toHaveText(username);

    await newLayout(page);
    await addAndEditKey(page, 'SAVED');
    // Layout-level property: expand Layout Info (collapsed while a key is selected) and set the keyboard name.
    const kbName = page.getByPlaceholder('Keyboard name');
    if (!(await kbName.isVisible())) {
      await page.locator('.properties-panel .section-header', { hasText: 'Layout Info' }).click();
    }
    await kbName.fill(layoutName);
    await expect(page.locator('.app-header .header-info')).toHaveText(layoutName);

    await fileMenu(page, 'Save...');
    const modal = page.locator('.modal-content').filter({ has: page.getByPlaceholder('My Custom Layout') });
    await expect(modal.getByPlaceholder('My Custom Layout')).toHaveValue(layoutName);
    const saved = page.waitForResponse((r) => r.url().endsWith('/api/layouts') && r.request().method() === 'POST');
    await modal.getByRole('button', { name: 'Save', exact: true }).click();
    expect((await saved).status()).toBe(201);
    await expect(modal).toHaveCount(0);
    await expect(page.locator('.app-header .header-info')).toHaveText(layoutName);
    await expect.poll(async () => (await readStore(page))?.hasUnsavedChanges).toBe(false);

    // Saved state survives a reload.
    await page.reload();
    await expect(page.locator('.app-header .header-info')).toHaveText(layoutName);
    expect(await rawLayoutData(page)).toContain('SAVED');

    // The layout is stored server-side for this user.
    const row = await withDb((client) =>
      client.query('SELECT "ownerId", "isPublic", data FROM "Layout" WHERE name = $1', [layoutName]),
    );
    expect(row.rowCount).toBe(1);
    expect(row.rows[0].ownerId).toBe(user.id);
    expect(row.rows[0].isPublic).toBe(false);
    expect(row.rows[0].data.keys[0].labels[0]).toBe('SAVED');

    // Start fresh locally, then load it back from My Layouts.
    await newLayout(page);
    await page.locator('.user-menu-button').click();
    await page.locator('.user-dropdown-item', { hasText: 'My Layouts' }).click();
    await expect(page.getByRole('heading', { name: 'My Layouts' })).toBeVisible();
    const card = page.locator('.layout-card', { hasText: layoutName });
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: 'Load' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.app-header .header-info')).toHaveText(layoutName);
    await expect.poll(async () => (await storedKeys(page)).map((k) => k.labels[0])).toEqual(['SAVED']);
  });
});
