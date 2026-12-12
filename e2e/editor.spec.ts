import { expect, test } from '@playwright/test';
import { addAndEditKey, newLayout, openEditor, rawLayoutData, readStore, storedKeys } from './helpers';

test.describe('editor @readonly', () => {
  test('loads and renders the default layout', async ({ page }) => {
    await openEditor(page);
    await expect(page.locator('.app-header .header-info')).toHaveText('Minivan');
    await expect.poll(async () => (await storedKeys(page)).length).toBeGreaterThan(30);
    const canvas = await page.locator('.canvas-container canvas').first().boundingBox();
    expect(canvas?.width ?? 0).toBeGreaterThan(200);
    await expect(page.locator('.sidebar-left h3', { hasText: 'Properties' })).toBeVisible();
  });

  test('creates and edits a layout; unsaved edits are discarded on reload', async ({ page }) => {
    await openEditor(page);
    await newLayout(page);
    await addAndEditKey(page, 'E2E');
    expect((await readStore(page))?.hasUnsavedChanges).toBe(true);
    expect(await rawLayoutData(page)).toContain('E2E');

    // Unsaved changes revert to the last saved state (the empty "New" layout) after a reload.
    await page.reload();
    await expect(page.locator('.app-header .header-info')).toHaveText('Untitled Layout');
    expect(await rawLayoutData(page)).not.toContain('E2E');
  });
});
