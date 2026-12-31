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

for (const dark of [false, true]) {
  for (const mobile of [false, true]) {
    test('Key Type descriptions sit below checkbox labels (' + (dark ? 'dark' : 'light') + ', ' + (mobile ? 'phone' : 'desktop') + ') @readonly', async ({ page }) => {
      await page.addInitScript((d) => localStorage.setItem('darkMode', String(d)), dark);
      if (mobile) await page.setViewportSize({ width: 390, height: 844 });
      await openEditor(page);
      const canvas = await page.locator('.canvas-container canvas').first().boundingBox();
      await page.mouse.click((canvas?.x ?? 0) + 50, (canvas?.y ?? 0) + 50);
      if (mobile) await page.getByRole('tab', { name: 'Key Properties' }).click();

      const section = page.locator('[data-tour="properties-key-type"]');
      for (const name of ['Ghost Key', 'Decal']) {
        const checkbox = section.getByRole('checkbox', { name, exact: true });
        const label = section.locator('label').filter({ has: page.getByRole('checkbox', { name, exact: true }) });
        await label.scrollIntoViewIfNeeded();
        const row = section.locator('.checkbox-row').filter({ has: page.getByRole('checkbox', { name, exact: true }) });
        const hint = row.locator('.property-field-hint');
        await expect(hint).toBeVisible();
        await expect(checkbox).toHaveAccessibleDescription(/skipped by Plate Generator/);

        const lb = (await label.boundingBox())!;
        const hb = (await hint.boundingBox())!;
        const rb = (await row.boundingBox())!;
        expect(hb.y).toBeGreaterThanOrEqual(lb.y + lb.height - 1);
        expect(hb.x).toBeGreaterThan(lb.x);
        expect(hb.x + hb.width).toBeLessThanOrEqual(rb.x + rb.width + 1);
        expect(hb.y + hb.height).toBeLessThanOrEqual(rb.y + rb.height + 1);

        await label.click();
        await expect(checkbox).toBeChecked();
        await label.click();
        await expect(checkbox).not.toBeChecked();
      }
    });
  }
}

for (const dark of [false, true]) {
  test('properties panel search placeholders fit (' + (dark ? 'dark' : 'light') + ') @readonly', async ({ page }) => {
    await page.addInitScript((d) => localStorage.setItem('darkMode', String(d)), dark);
    await openEditor(page);
    const canvas = await page.locator('.canvas-container canvas').first().boundingBox();
    await page.mouse.click((canvas?.x ?? 0) + 50, (canvas?.y ?? 0) + 50);
    for (const mobile of [false, true]) {
      await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1366, height: 820 });
      if (mobile) await page.getByRole('tab', { name: 'Key Properties' }).click();
      const inputs = page.locator('.properties-panel .properties-search-input, .properties-panel .color-picker-search input');
      await expect(inputs).toHaveCount(3);
      const clipped = await inputs.evaluateAll((els) => els.flatMap((el) => {
        const input = el as HTMLInputElement;
        const style = getComputedStyle(input);
        const placeholder = getComputedStyle(input, '::placeholder');
        const ctx = document.createElement('canvas').getContext('2d')!;
        ctx.font = placeholder.fontSize + ' ' + placeholder.fontFamily;
        const width = ctx.measureText(input.placeholder).width;
        const available = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return width > available ? [input.placeholder] : [];
      }));
      expect(clipped).toEqual([]);
    }
  });
}

for (const dark of [false, true]) {
  for (const mobile of [false, true]) {
    test('search icons stay inside aligned search controls (' + (dark ? 'dark' : 'light') + ', ' + (mobile ? 'phone' : 'desktop') + ') @readonly', async ({ page }) => {
      await page.addInitScript((d) => localStorage.setItem('darkMode', String(d)), dark);
      await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1366, height: 820 });
      await openEditor(page);
      const canvas = await page.locator('.canvas-container canvas').first().boundingBox();
      await page.mouse.click((canvas?.x ?? 0) + 50, (canvas?.y ?? 0) + 50);
      if (mobile) await page.getByRole('tab', { name: 'Key Properties' }).click();

      async function check(control: Locator, integratedContainer = false) {
        await expect(control).toBeVisible();
        await control.scrollIntoViewIfNeeded();
        const result = await control.evaluate((el, integrated) => {
          const icon = el.querySelector('svg')!;
          const input = el.querySelector('input');
          const box = integrated || !input ? el : input;
          const b = box.getBoundingClientRect();
          const i = icon.getBoundingClientRect();
          const s = getComputedStyle(box);
          const contentStart = integrated && input
            ? input.getBoundingClientRect().left + parseFloat(getComputedStyle(input).paddingLeft)
            : !input
              ? el.querySelector('span')!.getBoundingClientRect().left
              : b.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
          return {
            icon: { left: i.left - b.left, right: b.right - i.right, top: i.top - b.top, bottom: b.bottom - i.bottom },
            centerOffset: Math.abs((i.top + i.bottom) / 2 - (b.top + b.bottom) / 2),
            gap: contentStart - i.right,
            withinViewport: b.left >= -1 && b.right <= window.innerWidth + 1,
            background: s.backgroundColor,
            border: s.borderTopColor,
            radius: s.borderRadius,
          };
        }, integratedContainer);
        expect(result.icon.left).toBeGreaterThanOrEqual(4);
        expect(result.icon.right).toBeGreaterThanOrEqual(4);
        expect(result.icon.top).toBeGreaterThanOrEqual(1);
        expect(result.icon.bottom).toBeGreaterThanOrEqual(1);
        expect(result.centerOffset).toBeLessThanOrEqual(1.5);
        expect(result.gap).toBeGreaterThanOrEqual(2);
        expect(result.withinViewport).toBe(true);
        return result;
      }

      const properties = page.locator('.properties-search-box');
      const reference = await check(properties);
      const colors = page.locator('.color-picker-search');
      await expect(colors).toHaveCount(2);
      for (let i = 0; i < 2; i++) {
        const color = colors.nth(i);
        const actual = await check(color);
        expect(actual.background).toBe(reference.background);
        expect(actual.border).toBe(reference.border);
        expect(actual.radius).toBe(reference.radius);
        await expect(color.locator('.search-input-wrapper')).toHaveCount(0);
        await expect(color).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(color).toHaveCSS('box-shadow', 'none');
        await expect(color).toHaveCSS('padding', '0px');
        const cb = (await color.boundingBox())!;
        const ib = (await color.locator('input').boundingBox())!;
        expect(Math.abs(cb.width - ib.width)).toBeLessThanOrEqual(1);
        expect(Math.abs(cb.height - ib.height)).toBeLessThanOrEqual(1);
      }

      const colorSearch = colors.first().getByRole('textbox', { name: 'Search color codes or hex values' });
      const colorGroups = colors.first().locator('xpath=..').locator('.swatch-header');
      const initialGroups = await colorGroups.count();
      await colorSearch.fill('zzzzzz-no-color');
      await expect(colorGroups).toHaveCount(0);
      await colorSearch.fill('');
      await expect(colorGroups).toHaveCount(initialGroups);

      await check(page.getByTestId('menubar-palette-btn'), true);

      if (mobile) await page.getByRole('tab', { name: 'Canvas' }).click();
      await page.getByRole('button', { name: 'Add Key', exact: true }).click();
      const add = page.locator('.add-key-search-row');
      await check(add);
      await page.getByTestId('add-key-search').fill('bae');
      await expect(page.getByTestId('add-key-search')).toHaveValue('bae');
      await page.getByTestId('menubar-palette-btn').click();
      await check(page.locator('.klc-palette-header'), true);
    });
  }
}
