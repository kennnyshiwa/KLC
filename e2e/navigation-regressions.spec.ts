import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openEditor } from './helpers';

test.describe('navigation regressions @readonly', () => {
  test('command palette ranks exact words, prefixes and synonyms first', async ({ page }) => {
    await openEditor(page);
    await page.keyboard.press('Control+k');
    const input = page.getByTestId('command-palette-input');
    const labels = page.getByTestId('command-palette-list').locator('.klc-palette-item-label');

    const expected: Array<[string, string]> = [
      ['iso', 'Add ISO Enter'],
      ['bae', 'Add Big Ass Enter'],
      ['knob', 'Add 19mm Encoder'],
      ['legend', 'Edit Legends (9 positions)'],
      ['rotate', 'Key Rotation & Pivot Center'],
      ['plate', 'Generate Switch Plate (SVG / DXF)'],
      ['ghost', 'Key Type (Stepped, Homing Nub, Ghost, Decal)'],
      ['zoom', 'Zoom In'],
    ];
    for (const [query, first] of expected) {
      await input.fill(query);
      await expect(labels.first(), 'query: ' + query).toHaveText(first);
    }

    await input.fill('iso');
    await expect(labels.nth(1)).toHaveText('Change Selected Key to ISO Enter');
    await input.press('Enter');
    await expect(page.getByTestId('command-palette')).toHaveCount(0);
  });

  test('header buttons have readable contrast in light and dark themes', async ({ page }) => {
    await openEditor(page);
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      for (const dark of [false, true]) {
        const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark-mode'));
        if (isDark !== dark) await page.locator('.app-header .theme-toggle-button').click();
        await page.mouse.move(5, viewport.height - 5);

        const browse = page.locator('.app-header .browse-button');
        await expect(browse).toBeVisible();
        for (const hover of [false, true]) {
          if (hover) await browse.hover();
          await expect.poll(async () => page.locator('.app-header').evaluate((header) => {
            const parse = (s: string) => (s.match(/[\d.]+/g) || []).map(Number);
            const lum = (c: number[]) => c.slice(0, 3)
              .map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; })
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
            let min = Infinity;
            for (const el of Array.from(header.querySelectorAll('button, a'))) {
              if (!el.getClientRects().length || el.closest('.user-dropdown')) continue;
              const chain: Element[] = [];
              for (let n: Element | null = el; n; n = n.parentElement) chain.unshift(n);
              let bg = [255, 255, 255];
              for (const n of chain) {
                const c = parse(getComputedStyle(n).backgroundColor);
                const a = c.length > 3 ? c[3]! : 1;
                bg = bg.map((v, i) => c[i]! * a + v * (1 - a));
              }
              const fg = lum(parse(getComputedStyle(el).color));
              const back = lum(bg);
              min = Math.min(min, (Math.max(fg, back) + 0.05) / (Math.min(fg, back) + 0.05));
            }
            return min;
          })).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  async function renderedFont(page: Page, text: string): Promise<number> {
    return page.evaluate((t) => {
      const w = window as unknown as { __legendFonts: Record<string, number> };
      return w.__legendFonts[t] ?? 0;
    }, text);
  }

  async function trackFonts(page: Page) {
    await page.addInitScript(() => {
      const w = window as unknown as { __legendFonts: Record<string, number> };
      w.__legendFonts = {};
      const original = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
        const match = this.font.match(/([\d.]+)px/);
        if (match) w.__legendFonts[text] = Number(match[1]);
        if (maxWidth === undefined) original.call(this, text, x, y);
        else original.call(this, text, x, y, maxWidth);
      };
    });
  }

  async function download(page: Page, name: string): Promise<Buffer> {
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const pending = page.waitForEvent('download');
    await page.locator('.export-menu-item', { hasText: name }).click();
    const file = await pending;
    return readFile((await file.path())!);
  }

  test('desktop legends scale at every zoom level and exports remain consistent', async ({ page }) => {
    await trackFonts(page);
    await openEditor(page);
    const zoom = page.getByTestId('canvas-zoom-pct');
    await expect(zoom).toHaveText('100%');

    const legends = ['Backspace', 'Enter', 'Shift'];
    const base: Record<string, number> = {};
    for (const l of legends) {
      await expect.poll(() => renderedFont(page, l)).toBeGreaterThan(0);
      base[l] = await renderedFont(page, l);
    }
    const baseSvg = (await download(page, 'Export as SVG')).toString('utf8');
    const basePng = await download(page, 'Export as PNG');

    const check = async () => {
      const pct = parseInt((await zoom.textContent()) || '0', 10);
      for (const l of legends) {
        await expect.poll(async () => Math.abs((await renderedFont(page, l)) / base[l]! - pct / 100)).toBeLessThan(0.012);
      }
    };

    const values: string[] = [];
    for (const [direction, limit] of [['Zoom Out', '37%'], ['Zoom In', '200%']]) {
      for (let i = 0; i < 20 && (await zoom.textContent()) !== limit; i++) {
        const previous = await zoom.textContent();
        await page.getByRole('button', { name: direction, exact: true }).click();
        await expect(zoom).not.toHaveText(previous || '');
        await check();
        values.push((await zoom.textContent()) || '');
      }
      await expect(zoom).toHaveText(limit!);

      if (direction === 'Zoom Out') {
        expect((await download(page, 'Export as SVG')).toString('utf8')).toBe(baseSvg);
        const zoomedPng = await download(page, 'Export as PNG');
        const pngWidth = (buf: Buffer) => buf.readUInt32BE(16);
        expect(pngWidth(basePng)).toBeGreaterThan(0);
        expect(pngWidth(zoomedPng)).toBeGreaterThan(0);
        expect(pngWidth(zoomedPng)).toBeLessThan(pngWidth(basePng));
      }
    }
    expect(values.length).toBeGreaterThan(10);
  });

  test('phone legends scale with auto-fit and manual zoom', async ({ page }) => {
    await trackFonts(page);
    await openEditor(page);
    await expect(page.getByTestId('canvas-zoom-pct')).toHaveText('100%');
    await expect.poll(() => renderedFont(page, 'Backspace')).toBeGreaterThan(0);
    const base = await renderedFont(page, 'Backspace');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    const zoom = page.getByTestId('canvas-zoom-pct');
    await expect.poll(async () => parseInt((await zoom.textContent()) || '100', 10)).toBeLessThan(100);

    const check = async () => {
      const pct = parseInt((await zoom.textContent()) || '0', 10);
      await expect.poll(async () => Math.abs((await renderedFont(page, 'Backspace')) / base - pct / 100)).toBeLessThan(0.012);
    };
    await check();
    for (const name of ['Zoom In', 'Zoom In', 'Zoom Out', 'Zoom Out', 'Zoom Out', 'Zoom Out', 'Zoom Out', 'Fit to Window']) {
      await page.getByRole('button', { name, exact: true }).click();
      await check();
    }
  });
});
