import { expect, test } from '@playwright/test';
import { acceptDialogs, newLayout, openEditor, storedKeys } from './helpers';

test.describe('onboarding, hints and shortcuts @readonly', () => {
  test('auto-starts guided tour on first visit, blocks editor keys, restores layout, persists seen state, and replays from Help', async ({ page }) => {
    acceptDialogs(page);
    await page.goto('/');
    await expect(page.locator('.app-header h1')).toHaveText('KLC');
    await expect(page.locator('.canvas-container canvas').first()).toBeVisible();

    const keysBefore = await storedKeys(page);
    expect(keysBefore.length).toBeGreaterThan(30);

    // First-visit welcome dialog appears automatically
    const tour = page.getByTestId('klc-tour-dialog');
    await expect(tour).toBeVisible();
    await expect(tour).toContainText('Welcome to KLC');
    await expect(page.getByTestId('klc-tour-progress')).toContainText('1 /');

    // Step forward through the tour; arrow keys advance the tour and do NOT move keys
    await tour.getByRole('button', { name: 'Take a 1-minute tour' }).click();
    await expect(page.getByTestId('klc-tour-progress')).toContainText('2 /');

    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('klc-tour-progress')).toContainText('3 /');

    // Advance to a step that selects a key, then press Delete — must NOT delete keys
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('klc-tour-progress')).toContainText('5 /');
    await page.keyboard.press('Delete');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('klc-tour-progress')).toContainText('4 /');

    // Skip with Escape
    await page.keyboard.press('Escape');
    await expect(tour).toHaveCount(0);

    // Layout keys are completely untouched
    const keysAfter = await storedKeys(page);
    expect(keysAfter).toEqual(keysBefore);

    // Seen state persists across reload
    await page.reload();
    await expect(page.locator('.canvas-container canvas').first()).toBeVisible();
    await page.waitForTimeout(700);
    await expect(tour).toHaveCount(0);

    // What's New banner appears once after tour is seen, and can be dismissed
    const whatsNew = page.getByTestId('whats-new-banner');
    await expect(whatsNew).toBeVisible();
    await whatsNew.getByRole('button', { name: "Dismiss what's new" }).click();
    await expect(whatsNew).toHaveCount(0);

    // Replay from Help -> Take the Tour
    await page.locator('.menu-bar .menu-item', { hasText: 'Help' }).click();
    await page.getByTestId('help-take-tour-btn').click();
    await expect(tour).toBeVisible();
    await expect(page.getByTestId('klc-tour-progress')).toContainText('1 /');

    // Walk to the end and finish
    const total = parseInt((await page.getByTestId('klc-tour-progress').innerText()).split('/')[1].trim(), 10);
    for (let i = 1; i < total; i++) {
      await page.keyboard.press('ArrowRight');
    }
    await tour.getByRole('button', { name: 'Done' }).click();
    await expect(tour).toHaveCount(0);
  });

  test('? opens keyboard shortcuts, empty layout shows quick-start hints, and Help resets hints', async ({ page }) => {
    await openEditor(page);

    // File -> Presets submenu puts standard layouts first, not Icon Test
    await page.locator('.menu-bar .menu-item', { hasText: 'File' }).click();
    await page.getByTestId('file-presets-submenu').click();
    const firstPreset = (await page.getByTestId('file-presets-list').locator('.menu-dropdown-item').first().innerText()).trim();
    expect(firstPreset).not.toBe('Icon Test');
    await page.locator('.app-header h1').click();

    // Pressing "?" opens Keyboard Shortcuts modal
    await page.keyboard.press('?');
    const shortcutsOverlay = page.getByTestId('shortcuts-modal-overlay');
    await expect(shortcutsOverlay).toBeVisible();
    await expect(shortcutsOverlay).toContainText('Open keyboard shortcuts');
    await page.keyboard.press('Escape');
    await expect(shortcutsOverlay).toHaveCount(0);

    // First-select hint appears when selecting a key and can be dismissed & reset
    await page.getByTitle('Select All (Ctrl+A)').click();
    const firstSelectHint = page.getByTestId('first-select-hint');
    await expect(firstSelectHint).toBeVisible();
    await firstSelectHint.getByRole('button', { name: 'Dismiss tip' }).click();
    await expect(firstSelectHint).toHaveCount(0);

    // Reset tips from Help brings it back
    await page.locator('.menu-bar .menu-item', { hasText: 'Help' }).click();
    await page.getByTestId('help-reset-hints-btn').click();
    await expect(firstSelectHint).toBeVisible();

    // Empty layout displays quick-start hint overlay
    await newLayout(page);
    const emptyHint = page.getByTestId('empty-layout-hint');
    await expect(emptyHint).toBeVisible();
    await emptyHint.getByRole('button', { name: 'Paste KLE Data' }).click();
    await expect(page.locator('.raw-data-modal')).toBeVisible();
    await page.locator('.raw-data-modal').getByRole('button', { name: 'Cancel', exact: true }).click();
  });

  test('tour works in dark mode and at phone width (390px)', async ({ page }) => {
    acceptDialogs(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      window.localStorage.setItem('darkMode', 'true');
    });
    await page.goto('/');
    const tour = page.getByTestId('klc-tour-dialog');
    await expect(tour).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    const cardBox = await tour.locator('.klc-tour-card').boundingBox();
    expect(cardBox).not.toBeNull();
    expect((cardBox?.x ?? 0) + (cardBox?.width ?? 0)).toBeLessThanOrEqual(390);
    await tour.getByRole('button', { name: 'Skip', exact: true }).click();
    await expect(tour).toHaveCount(0);
  });
  test('properties search, regrouping, Change Shape, Add Key search, toolbar Modes, and menus work', async ({ page }) => {
    await openEditor(page);
    await newLayout(page);

    // Add Key search with synonym ("bae") finds Big Ass Enter and inserts it
    await page.locator('.toolbar').getByRole('button', { name: 'Add Key' }).click();
    await page.getByTestId('add-key-search').fill('bae');
    await expect(page.getByTestId('add-key-dropdown')).toContainText('Big Ass Enter');
    await page.getByTestId('add-key-search').fill('1u');
    await page.locator('.add-key-menu-item', { hasText: /^1u$/ }).click();
    await expect.poll(async () => (await storedKeys(page)).length).toBe(1);

    // Select the key: Legends section appears before Layout Info
    await page.getByRole('button', { name: 'Select All' }).click();
    const sectionOrder = await page.locator('.properties-panel .section-header span').allInnerTexts();
    expect(sectionOrder[0]).toBe('Legends');
    expect(sectionOrder.indexOf('Size & Shape')).toBeLessThan(sectionOrder.indexOf('Layout Info'));

    // Properties search filters to Key Type on "ghost"
    await page.getByTestId('properties-search').fill('ghost');
    await expect(page.locator('.properties-panel')).toContainText('Ghost Key');
    await expect(page.locator('.properties-panel .section-header span', { hasText: /^Legends$/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear property search' }).click();

    // Change Shape converts 1u key into ISO Enter (width 1.25, height 2, x2 -0.25)
    await page.getByTestId('change-shape-select').selectOption('ISO Enter');
    await expect.poll(async () => {
      const [k] = await storedKeys(page);
      return k && { width: k.width, height: k.height };
    }).toEqual({ width: 1.25, height: 2 });

    // Toolbar renamed Touch -> Touching / Enclosed and grouped KRK/Rows/Size/Vial under Modes
    const selModeBtn = page.getByRole('button', { name: /Selection box mode: Touching/i });
    await expect(selModeBtn).toBeVisible();
    await selModeBtn.click();
    await expect(page.getByRole('button', { name: /Selection box mode: Enclosed/i })).toBeVisible();

    await page.getByTestId('toolbar-modes-btn').click();
    await expect(page.getByTestId('toolbar-modes-menu')).toContainText('KRK Mode');
    await expect(page.getByTestId('toolbar-modes-menu')).toContainText('Vial Matrix Mode');
    await page.locator('.app-header h1').click();

    // Insert menu quick-adds an encoder
    await page.locator('.menu-bar .menu-item', { hasText: 'Insert' }).click();
    await page.locator('.menu-dropdown-item', { hasText: '19mm Rotary Encoder' }).click();
    await expect.poll(async () => (await storedKeys(page)).length).toBe(2);
  });
  test('Cmd/Ctrl+K command palette searches synonyms, jumps to properties, and runs actions', async ({ page }) => {
    await openEditor(page);

    // Open with Ctrl+K
    await page.keyboard.press('Control+k');
    const palette = page.getByTestId('command-palette');
    await expect(palette).toBeVisible();

    const input = page.getByTestId('command-palette-input');
    // Synonym "bae" -> Big Ass Enter
    await input.fill('bae');
    await expect(page.getByTestId('command-palette-list')).toContainText('Add Big Ass Enter');

    // Synonym "knob" -> 19mm Encoder
    await input.fill('knob');
    await expect(page.getByTestId('command-palette-list')).toContainText('Add 19mm Encoder');

    // Jump to a property (Key Rotation)
    await input.fill('rotation');
    await page.getByTestId('command-palette-list').getByRole('button', { name: /Key Rotation/i }).first().click();
    await expect(palette).toHaveCount(0);
    await expect(page.locator('[data-tour="properties-rotation"]')).toBeVisible();

    // Open via menu bar button and launch Plate Generator
    await page.getByTestId('menubar-palette-btn').click();
    await expect(palette).toBeVisible();
    await page.getByTestId('command-palette-input').fill('plate');
    await page.getByTestId('command-palette-list').getByRole('button', { name: /Generate Switch Plate/i }).first().click();
    await expect(page.getByTestId('plate-generator-modal')).toBeVisible();
  });

  test('right-click context menu, toolbar More button, zoom controls, mini-tours, and mobile 390px layout work', async ({ page }) => {
    await openEditor(page);

    // Zoom controls update zoom percentage
    const zoomPct = page.getByTestId('canvas-zoom-pct');
    await expect(zoomPct).toHaveText('100%');
    await page.getByRole('button', { name: 'Zoom In' }).click();
    await expect(zoomPct).not.toHaveText('100%');
    await page.getByRole('button', { name: 'Fit to Window' }).click();

    // Right-click on a key opens context menu
    const canvas = page.locator('.canvas-container canvas').first();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click((box?.x ?? 0) + 65, (box?.y ?? 0) + 65, { button: 'right' });
    const ctxMenu = page.getByTestId('key-context-menu');
    await expect(ctxMenu).toBeVisible();
    await ctxMenu.getByRole('button', { name: 'Rotate +15°' }).click();
    await expect(ctxMenu).toHaveCount(0);

    // Toolbar More button also opens context menu when a key is selected
    await page.getByTestId('toolbar-more-btn').click();
    await expect(ctxMenu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ctxMenu).toHaveCount(0);

    // Mini-tours available in Help menu
    await page.locator('.menu-bar .menu-item', { hasText: 'Help' }).click();
    await page.getByTestId('help-mini-tours-submenu').click();
    await page.getByTestId('help-mini-tours-list').getByRole('button', { name: 'Special Keys & Encoders' }).click();
    const tour = page.getByTestId('klc-tour-dialog');
    await expect(tour).toBeVisible();
    await expect(tour).toContainText('Special key templates');
    await page.keyboard.press('Escape');
    await expect(tour).toHaveCount(0);

    // Mobile 390px layout switcher gives full-width Canvas and full-width Properties
    await page.setViewportSize({ width: 390, height: 844 });
    const switcher = page.getByTestId('mobile-view-switcher');
    await expect(switcher).toBeVisible();
    await switcher.getByRole('tab', { name: 'Key Properties' }).click();
    await expect(page.locator('.sidebar-left')).toBeVisible();
    await switcher.getByRole('tab', { name: 'Layout Canvas' }).click();
    await expect(page.locator('.canvas-container')).toBeVisible();
  });
});
