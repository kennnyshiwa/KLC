import { expect, type Page } from '@playwright/test';

export interface StoredKey {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  labels: string[];
}

export interface StoredState {
  keyboard: { meta: { name?: string }; keys: StoredKey[] };
  hasUnsavedChanges: boolean;
}

/** Reads the editor state the app itself persists to localStorage (zustand persist, key "kle2-storage"). */
export async function readStore(page: Page): Promise<StoredState | null> {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem('kle2-storage');
    return raw ? (JSON.parse(raw).state as StoredState) : null;
  });
}

export async function storedKeys(page: Page): Promise<StoredKey[]> {
  return (await readStore(page))?.keyboard.keys ?? [];
}

/** Accept confirm() and beforeunload prompts (unsaved-changes guards). */
export function acceptDialogs(page: Page) {
  page.on('dialog', (dialog) => dialog.accept().catch(() => undefined));
}

export async function suppressOnboarding(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('klc:tour-seen:v1', '1');
    window.localStorage.setItem('klc:whats-new-seen:v1', '1');
  });
}

export async function openEditor(page: Page) {
  acceptDialogs(page);
  await suppressOnboarding(page);
  await page.goto('/');
  await expect(page.locator('.app-header h1')).toHaveText('KLC');
  await expect(page.locator('.canvas-container canvas').first()).toBeVisible();
}

export async function fileMenu(page: Page, item: string) {
  await page.locator('.menu-bar .menu-item', { hasText: 'File' }).click();
  await page.locator('.menu-dropdown-item', { hasText: item }).first().click();
}

export async function newLayout(page: Page) {
  await fileMenu(page, 'New');
  await expect(page.locator('.app-header .header-info')).toHaveText('Untitled Layout');
  await expect.poll(async () => (await storedKeys(page)).length).toBe(0);
}

/** Adds a single 1u key to an empty layout, selects it, and edits legend, width and position. */
export async function addAndEditKey(page: Page, legend: string) {
  await page.getByTitle('Add Key').click();
  await page.locator('.add-key-menu-item', { hasText: /^1u$/ }).click();
  await expect.poll(async () => (await storedKeys(page)).length).toBe(1);
  const [added] = await storedKeys(page);

  await page.getByTitle('Select All (Ctrl+A)').click();
  await page.locator('.legends-grid').getByPlaceholder('TL', { exact: true }).fill(legend);
  await page
    .locator('.property-field')
    .filter({ has: page.locator('label', { hasText: /^Width$/ }) })
    .locator('input')
    .fill('2');

  // Move with the keyboard: blur inputs first so the editor shortcuts apply (0.25u per arrow press).
  await page.locator('.app-header h1').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');

  await expect
    .poll(async () => {
      const [key] = await storedKeys(page);
      return key && { label: key.labels[0], width: key.width, x: key.x, y: key.y };
    })
    .toEqual({ label: legend, width: 2, x: added.x + 0.5, y: added.y + 0.25 });
}

/** Reads the in-memory layout through the app's View > Raw Data Editor (KLE JSON). */
export async function rawLayoutData(page: Page): Promise<string> {
  await page.locator('.menu-bar .menu-item', { hasText: 'View' }).click();
  await page.locator('.menu-dropdown-item', { hasText: 'Raw Data Editor' }).click();
  const modal = page.locator('.raw-data-modal');
  const value = await modal.locator('textarea').inputValue();
  await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(modal).toHaveCount(0);
  return value;
}
