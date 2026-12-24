import { expect, test } from '@playwright/test';
import sharp from 'sharp';

const views = [
  // Reference positions in CSS pixels after the December 23 layout fix (0dc697e).
  { width: 1440, height: 1000, hero: 590.4, gallery: 547.2, titleGap: 33.12, image: 'desktop' },
  { width: 1366, height: 650, hero: 465, gallery: 424, titleGap: 31.42 },
  { width: 1920, height: 1080, hero: 712.8, gallery: 660.8, titleGap: 40 },
  { width: 768, height: 1024, hero: 465, gallery: 441.96, titleGap: 23 },
  { width: 740, height: 900 },
  { width: 390, height: 844, image: 'phone' },
];

const selectors = {
  hero: 'main header',
  nav: 'main header nav',
  title: 'main h1',
  intro: 'main header p',
  film: '[data-ga-cta="skyweft_film"]',
  replay: '[data-ga-cta="skyweft_replay"]',
  download: '[data-ga-cta="skyweft_download"]',
};

// Sample every painted frame, including temporary changes that settle before load.
function watchOpening(selectors) {
  const root = document.documentElement;
  // Use the site's real scrollbar style. Overlay scrollbars consume zero CSS pixels.
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;width:100px;height:100px;overflow:scroll';
  document.body.append(probe);
  const gutter = probe.offsetWidth - probe.clientWidth;
  probe.remove();
  function measure() {
    const boxes = {};
    for (const [name, selector] of Object.entries(selectors)) {
      boxes[name] = document.querySelector(selector).getBoundingClientRect().toJSON();
    }
    return { ...boxes, width: root.clientWidth, overflow: root.scrollWidth - root.clientWidth };
  }
  const first = measure();
  let shift, frame;
  function sample() {
    const current = measure();
    for (const name of Object.keys(selectors)) {
      for (const key of ['x', 'y', 'width', 'height']) {
        const from = first[name][key], to = current[name][key];
        if (Math.abs(from - to) > 1) shift ??= { name, key, from, to };
      }
    }
    if (current.width !== first.width) shift ??= { gutter: [first.width, current.width] };
    frame = requestAnimationFrame(sample);
  }
  sample();
  window.finishOpening = () => {
    cancelAnimationFrame(frame);
    return { first, last: measure(), shift, gutter };
  };
}

function near(actual, target, label) {
  expect(Math.abs(actual - target), `${label}: ${actual} vs ${target} CSS px`).toBeLessThanOrEqual(1);
}

function checkLayout(boxes, view) {
  const { width, hero, nav, title, intro, film, replay, download } = boxes;
  expect(boxes.overflow, 'horizontal overflow').toBe(0);
  near(hero.width, width, 'hero fills the available width');
  near(hero.top, 0, 'hero at top');
  expect(nav.bottom, 'navigation clears title').toBeLessThan(title.top);
  expect(intro.bottom, 'description clears gallery').toBeLessThan(film.top);
  near(film.width, replay.width, 'equal card widths');
  near(film.left, width - replay.right, 'centered gallery');
  expect(download.top, 'download below the fold').toBeGreaterThanOrEqual(view.height);
  expect(download.top, 'download after both cards').toBeGreaterThan(replay.bottom);
  const titleCenter = title.x + title.width / 2;
  if (view.width <= 740) {
    near(titleCenter, width / 2, 'centered mobile title');
    near(film.width, Math.min(width * 0.9, 520), 'mobile card width');
    near(film.top, hero.bottom, 'gallery follows hero');
    near(film.left, replay.left, 'single column');
    expect(replay.top).toBeGreaterThan(film.bottom);
  } else {
    near(hero.height, view.hero, 'hero height');
    const tablet = view.width <= 940;
    near(titleCenter, width * (tablet ? 0.285 : 0.265), 'title center');
    near(replay.right - film.left, tablet ? width * 0.92 : Math.min(width * 0.87, 1320), 'gallery width');
    near(intro.top - title.bottom, view.titleGap, 'title to description');
    near(film.top, view.gallery, 'gallery overlap');
    near(film.top, replay.top, 'same row');
    expect(film.right).toBeLessThan(replay.left);
  }
}

for (const view of views) {
  test(`SKYWEFT opening ${view.width}×${view.height}`, async ({ page }, info) => {
    await page.setViewportSize({ width: view.width, height: view.height });
    // Capture the styled server HTML first, then let the real Next.js bundles hydrate it.
    let resume, scripts = 0;
    const gate = new Promise(resolve => { resume = resolve; });
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.route('**/art/skyweft/skills.mp4', route => route.abort());
    await page.route('**/_next/static/**/*.js*', async route => {
      scripts++;
      await gate;
      await route.continue();
    });
    try {
      await page.goto('/skyweft', { waitUntil: 'commit' });
      await expect(page.locator(selectors.download)).toHaveCSS('display', 'inline-flex');
      await expect.poll(() => scripts).toBeGreaterThan(0);
      await page.evaluate(watchOpening, selectors);
    } finally {
      resume();
    }
    await page.waitForLoadState('load');
    await expect(page.locator(selectors.title)).toContainText('SKYWEFT');
    await expect(page.locator(selectors.film)).toContainText('戦技映像');
    await expect(page.locator(selectors.replay)).toContainText('戦闘リプレイ');
    // WebKit can abort decode() while hydration selects a lazy image source.
    // Only retry image readiness. Keep sampling layout throughout this wait.
    const images = page.locator('main img');
    await expect(images).toHaveCount(4);
    await expect(async () => {
      await images.evaluateAll(async elements => {
        await Promise.all(elements.map(img => img.decode()));
      });
    }).toPass({ timeout: 10_000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });

    const screenshot = view.image && await page.screenshot();
    const result = await page.evaluate(() => window.finishOpening());
    await info.attach('opening.json', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
    expect(result.shift, 'layout moved during page load').toBeUndefined();
    expect(result.last.width).toBe(result.first.width);
    expect(view.width - result.last.width, 'native scrollbar gutter').toBe(result.gutter);
    if (info.project.name === 'edge' && process.platform === 'win32' && process.env.CI) {
      expect(result.gutter, 'exercise classic scrollbars on Windows Edge').toBeGreaterThan(0);
    }
    checkLayout(result.first, view);
    checkLayout(result.last, view);

    if (screenshot) {
      // Share composition across engines. Check small shifts separately in CSS pixels.
      const preview = await sharp(screenshot).resize(view.width / 6).png().toBuffer();
      expect(preview).toMatchSnapshot(view.image + '.png', {
        threshold: 0.25, maxDiffPixelRatio: view.image === 'phone' ? 0.05 : 0.025,
      });
    }

    const download = page.locator(selectors.download);
    await expect(download).not.toBeInViewport();
    await expect(download).toHaveAttribute('href', '/skyweft/download');
    if (view.image === 'phone') {
      // A taller viewport leaves space below the cards, even on the phone layout.
      await page.setViewportSize({ width: view.width, height: 1000 });
      await expect.poll(async () => (await download.boundingBox())?.y).toBeGreaterThanOrEqual(1000);
      await expect(download).not.toBeInViewport();
    }
    // Prove the app hydrated. The modal may lock scrolling only while open.
    await page.locator(selectors.film).click();
    const dialog = page.getByRole('dialog', { name: '空織り 戦技映像' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '映像を閉じる' }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.documentElement.clientWidth)).toBe(result.first.width);
    await download.scrollIntoViewIfNeeded();
    await expect(download).toBeInViewport({ ratio: 1 });
    await download.click({ trial: true });
  });
}
