import { expect, test, type Locator } from '@playwright/test';
import { openEditor } from './helpers';

test('dark mode search controls use neutral colors @readonly', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('darkMode', 'true'));
  await openEditor(page);
  await expect(page.locator('html')).toHaveClass(/dark-mode/);

  async function neutral(locator: Locator) {
    await expect(locator).toBeVisible();
    const colors = await locator.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        background: s.backgroundColor,
        color: s.color,
        border: s.borderTopColor,
        bottom: s.borderBottomColor,
        outline: s.outlineStyle === 'none' ? '' : s.outlineColor,
        shadow: s.boxShadow,
        placeholder: el.tagName === 'INPUT' ? getComputedStyle(el, '::placeholder').color : '',
      };
    });
    for (const [name, value] of Object.entries(colors)) {
      const matches = value.match(/rgba?\([^)]+\)/g) || [];
      for (const match of matches) {
        const [r = 0, g = 0, b = 0, a = 1] = (match.match(/[\d.]+/g) || []).map(Number);
        if (a === 0) continue;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        expect(spread, name + ': ' + value).toBeLessThanOrEqual(8);
      }
    }
  }

  const reference = page.getByPlaceholder('Keyboard name');
  const search = page.getByTestId('properties-search');
  const pill = page.getByTestId('menubar-palette-btn');

  for (const control of [pill, search]) {
    await expect(control).toHaveCSS('background-color', 'rgb(26, 26, 26)');
    await expect(control).toHaveCSS('border-top-color', 'rgb(68, 68, 68)');
    await neutral(control);
    await control.hover();
    await neutral(control);
  }

  const placeholder = await reference.evaluate((el) => getComputedStyle(el, '::placeholder').color);
  async function focusedInput(locator: Locator) {
    await locator.focus();
    await neutral(locator);
    await expect(locator).toHaveCSS('background-color', 'rgb(26, 26, 26)');
    expect(await locator.evaluate((el) => getComputedStyle(el, '::placeholder').color)).toBe(placeholder);
  }
  await focusedInput(search);

  await page.getByRole('button', { name: 'Add Key', exact: true }).click();
  await neutral(page.locator('.add-key-search-row'));
  await focusedInput(page.getByTestId('add-key-search'));
  await page.getByRole('button', { name: 'Add Key', exact: true }).click();

  const canvas = await page.locator('.canvas-container canvas').first().boundingBox();
  await page.mouse.click((canvas?.x ?? 0) + 65, (canvas?.y ?? 0) + 65);
  const shape = page.getByTestId('change-shape-select');
  await shape.focus();
  await neutral(shape);
  await expect(shape).toHaveCSS('background-color', 'rgb(26, 26, 26)');

  await page.keyboard.press('Control+k');
  await focusedInput(page.getByTestId('command-palette-input'));
  for (const sel of ['.klc-palette-box', '.klc-palette-header', '.klc-palette-item.active', '.klc-palette-footer']) {
    await neutral(page.locator(sel).first());
  }
});

test('dark mode properties panel and zoom controls stay consistently dark @readonly', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('darkMode', 'true'));
  await openEditor(page);
  const canvas = await page.locator('.canvas-container canvas').first().boundingBox();
  await page.mouse.click((canvas?.x ?? 0) + 65, (canvas?.y ?? 0) + 65);

  const panel = page.locator('.properties-panel');
  await expect(panel.locator('.legend-help')).toHaveCSS('background-color', 'rgb(34, 34, 34)');
  await panel.getByText('Advanced (Special Keys)').click();
  await panel.locator('.swatch-header').first().click();
  await panel.locator('.section-header', { hasText: 'Layout Info' }).click();

  const lightSurfaces = await panel.evaluate((root) => {
    const out: string[] = [];
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (!el.getClientRects().length || el.matches('input[type="color"], .swatch-color-box')) continue;
      const match = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
      if (!match) continue;
      const [r = 0, g = 0, b = 0, a = 1] = match.map(Number);
      if (a > 0.1 && ((r + g + b) / 3 > 110 || Math.max(r, g, b) - Math.min(r, g, b) > 12)) {
        out.push(el.tagName + '.' + String(el.className) + ': ' + getComputedStyle(el).backgroundColor);
      }
    }
    return out;
  });
  expect(lightSurfaces).toEqual([]);
  await expect(panel.locator('.swatch-header').first()).toHaveCSS('color', 'rgb(224, 224, 224)');

  const zoom = page.getByTestId('canvas-zoom-controls');
  await expect(zoom).toHaveCSS('background-color', 'rgb(42, 42, 42)');
  await expect(zoom).toHaveCSS('border-top-color', 'rgb(68, 68, 68)');
  await expect(zoom).toHaveCSS('color', 'rgb(224, 224, 224)');
});
