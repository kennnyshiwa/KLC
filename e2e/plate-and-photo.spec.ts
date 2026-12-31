import { expect, test } from '@playwright/test';
import { openEditor, rawLayoutData, storedKeys } from './helpers';

test.describe('plate generator and photo import @readonly', () => {
  test('lazy-loads plate generator, updates live preview, persists settings locally, and exports SVG/DXF', async ({ page }) => {
    const requestedUrls: string[] = [];
    page.on('request', (req) => requestedUrls.push(req.url()));

    await openEditor(page);

    // Neither plateBuilder nor opencv should be loaded on initial page load
    expect(requestedUrls.some((u) => u.includes('plateBuilder'))).toBe(false);
    expect(requestedUrls.some((u) => u.includes('opencv'))).toBe(false);

    // Open Plate Generator from Tools menu
    await page.locator('.menu-bar .menu-item', { hasText: 'Tools' }).click();
    await page.getByTestId('tools-menu-plate-btn').click();

    const modal = page.getByTestId('plate-generator-modal');
    await expect(modal).toBeVisible();

    // Wait for live SVG preview to render
    const svg = modal.locator('[data-testid="plate-svg-preview"] svg');
    await expect(svg).toBeVisible();
    await expect(svg.locator('path').first()).toBeVisible();

    // Verify stats bar shows cutouts and mm dimensions
    const stats = modal.getByTestId('plate-stats');
    await expect(stats).toContainText('cutouts');
    await expect(stats).toContainText('mm');

    // Change switch cutout, stabilizer, kerf, and merge overlaps
    await modal.getByTestId('plate-switch-type').selectOption('mx-openable');
    await modal.getByTestId('plate-stab-type').selectOption('mx-tight');
    await modal.getByTestId('plate-kerf').fill('0.1');
    await modal.getByTestId('plate-merge-overlaps').check();

    // Wait for rebuilt SVG preview
    await expect(svg).toBeVisible();

    // Verify settings persisted in localStorage, NOT in KLE raw data
    const savedPlateSettings = await page.evaluate(() =>
      window.localStorage.getItem('klc_plate_settings_v1'),
    );
    expect(savedPlateSettings).toContain('"switchCutoutType":"mx-openable"');
    expect(savedPlateSettings).toContain('"stabilizerType":"mx-tight"');
    expect(savedPlateSettings).toContain('"mergeOverlaps":true');

    // Verify SVG download
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      modal.getByTestId('plate-download-svg').click(),
    ]);
    expect(svgDownload.suggestedFilename()).toMatch(/_plate\.svg$/);
    const svgStream = await svgDownload.createReadStream();
    let svgText = '';
    if (svgStream) {
      for await (const chunk of svgStream) svgText += chunk.toString();
    }
    expect(svgText).toContain('<svg');
    expect(svgText).toContain('mm');

    // Verify DXF download
    const [dxfDownload] = await Promise.all([
      page.waitForEvent('download'),
      modal.getByTestId('plate-download-dxf').click(),
    ]);
    expect(dxfDownload.suggestedFilename()).toMatch(/_plate\.dxf$/);
    const dxfStream = await dxfDownload.createReadStream();
    let dxfText = '';
    if (dxfStream) {
      for await (const chunk of dxfStream) dxfText += chunk.toString();
    }
    expect(dxfText).toContain('ENTITIES');
    expect(dxfText).toContain('EOF');

    // Close modal and confirm KLE JSON does not contain plate settings
    await modal.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(modal).toBeHidden();
    const raw = await rawLayoutData(page);
    expect(raw).not.toContain('switchCutoutType');
    expect(raw).not.toContain('klc_plate_settings');

    // OpenCV still must not have been loaded
    expect(requestedUrls.some((u) => u.includes('opencv'))).toBe(false);
  });

  test('lazy-loads OpenCV photo import and detects keys from a synthetic plate image', async ({ page }) => {
    const requestedUrls: string[] = [];
    page.on('request', (req) => requestedUrls.push(req.url()));

    await openEditor(page);
    expect(requestedUrls.some((u) => u.includes('opencv'))).toBe(false);

    // Open Photo Import (Experimental) from File menu
    await page.locator('.menu-bar .menu-item', { hasText: 'Tools' }).click();
    await page.getByTestId('tools-menu-photo-import-btn').click();

    const modal = page.getByTestId('photo-import-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Experimental');

    // Wait for OpenCV to finish loading (file input becomes rendered)
    const fileInput = modal.getByTestId('photo-file-input');
    await expect(fileInput).toBeAttached({ timeout: 30_000 });
    expect(requestedUrls.some((u) => u.includes('opencv'))).toBe(true);

    // Generate a clean synthetic 3x4 (12-key) plate cutout PNG in-browser
    const pngBase64 = await page.evaluate(() => {
      const cols = 4;
      const rows = 3;
      const pitch = 76; // 19.05mm * 4 px/mm
      const cutout = 56; // 14mm * 4 px/mm
      const pad = 40;
      const canvas = document.createElement('canvas');
      canvas.width = pad * 2 + cols * pitch;
      canvas.height = pad * 2 + rows * pitch;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#111111';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = pad + c * pitch + (pitch - cutout) / 2;
          const y = pad + r * pitch + (pitch - cutout) / 2;
          ctx.fillRect(x, y, cutout, cutout);
        }
      }
      return canvas.toDataURL('image/png').split(',')[1];
    });

    await fileInput.setInputFiles({
      name: 'synthetic-3x4-plate.png',
      mimeType: 'image/png',
      buffer: Buffer.from(pngBase64, 'base64'),
    });

    // Wait for detection stats to appear and verify roughly 12 keys detected (10..14)
    const stats = modal.getByTestId('photo-detect-stats');
    await expect(stats).toBeVisible({ timeout: 20_000 });
    const statsText = (await stats.textContent()) ?? '';
    const match = statsText.match(/(\d+)\s*\/\s*(\d+)\s*keys selected/);
    expect(match).not.toBeNull();
    const detectedCount = Number(match![1]);
    expect(detectedCount).toBeGreaterThanOrEqual(10);
    expect(detectedCount).toBeLessThanOrEqual(14);

    // Confirm import and verify editor keys updated
    await modal.getByTestId('photo-confirm-import').click();
    await expect(modal).toBeHidden();
    await expect.poll(async () => (await storedKeys(page)).length).toBe(detectedCount);
  });
});
