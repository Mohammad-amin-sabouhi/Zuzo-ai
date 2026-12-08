import sharp from 'sharp';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const RES = 'android/app/src/main/res';

/** Zuzo brand mark: warm gradient Z on a deep charcoal tile. */
function logoSvg(size = 1024) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f0b48c"/>
      <stop offset="0.55" stop-color="#d97a52"/>
      <stop offset="1" stop-color="#b4522f"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15" fill="#1f1e1d"/>
  <path d="M19 19.5h26.2a2 2 0 0 1 1.6 3.2L30.2 42.4H45a2 2 0 0 1 2 2V44a2 2 0 0 1-2 2H18.6a2 2 0 0 1-1.6-3.2l16.6-19.7H19a2 2 0 0 1-2-2V21a2 2 0 0 1 2-1.5Z" fill="url(#g)"/>
  <circle cx="47" cy="19" r="3.4" fill="#f4d9b0"/>
</svg>`;
}

/** Adaptive foreground: just the glyph, inside the 66% safe zone. */
function foregroundSvg(size = 432) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 108 108">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f0b48c"/>
      <stop offset="0.55" stop-color="#d97a52"/>
      <stop offset="1" stop-color="#b4522f"/>
    </linearGradient>
  </defs>
  <g transform="translate(24.84 24.84) scale(0.91)">
    <path d="M19 19.5h26.2a2 2 0 0 1 1.6 3.2L30.2 42.4H45a2 2 0 0 1 2 2V44a2 2 0 0 1-2 2H18.6a2 2 0 0 1-1.6-3.2l16.6-19.7H19a2 2 0 0 1-2-2V21a2 2 0 0 1 2-1.5Z" fill="url(#g)"/>
    <circle cx="47" cy="19" r="3.4" fill="#f4d9b0"/>
  </g>
</svg>`;
}

function splashSvg(width = 1200, height = 1200) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f0b48c"/>
      <stop offset="0.55" stop-color="#d97a52"/>
      <stop offset="1" stop-color="#b4522f"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" fill="#1f1e1d"/>
  <g transform="translate(19 19) scale(0.42)">
    <rect x="-2" y="-2" width="68" height="68" rx="18" fill="#232220"/>
    <path d="M19 19.5h26.2a2 2 0 0 1 1.6 3.2L30.2 42.4H45a2 2 0 0 1 2 2V44a2 2 0 0 1-2 2H18.6a2 2 0 0 1-1.6-3.2l16.6-19.7H19a2 2 0 0 1-2-2V21a2 2 0 0 1 2-1.5Z" fill="url(#g)"/>
    <circle cx="47" cy="19" r="3.4" fill="#f4d9b0"/>
  </g>
</svg>`;
}

/** White silhouette for the notification tray (Android tints it). */
function notifySvg(size = 96) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
  <path d="M5 4h15a1 1 0 0 1 .8 1.6L9 19h10a1 1 0 0 1 1 1v0a1 1 0 0 1-1 1H4a1 1 0 0 1-.8-1.6L15 5H5a1 1 0 0 1-1-1v0a1 1 0 0 1 1-1Z" fill="#ffffff"/>
</svg>`;
}

const DENSITIES = {
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
};

async function ensure(dir) {
  await mkdir(dir, { recursive: true });
}

async function run() {
  // Legacy launcher icons: 48dp base
  for (const [density, scale] of Object.entries(DENSITIES)) {
    const size = Math.round(48 * scale);
    const dir = path.join(RES, `mipmap-${density}`);
    await ensure(dir);
    const buffer = await sharp(Buffer.from(logoSvg(1024))).resize(size, size).png().toBuffer();
    await writeFile(path.join(dir, 'ic_launcher.png'), buffer);
    const round = await sharp(Buffer.from(logoSvg(1024)))
      .resize(size, size)
      .composite([
        {
          input: Buffer.from(
            `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
          ),
          blend: 'dest-in',
        },
      ])
      .png()
      .toBuffer();
    await writeFile(path.join(dir, 'ic_launcher_round.png'), round);

    // Adaptive foreground: 108dp base
    const fgSize = Math.round(108 * scale);
    const fg = await sharp(Buffer.from(foregroundSvg(432))).resize(fgSize, fgSize).png().toBuffer();
    await writeFile(path.join(dir, 'ic_launcher_foreground.png'), fg);

    // Notification icon: 24dp base
    const notifDir = path.join(RES, `drawable-${density}`);
    await ensure(notifDir);
    const notifSize = Math.round(24 * scale);
    const notif = await sharp(Buffer.from(notifySvg(96))).resize(notifSize, notifSize).png().toBuffer();
    await writeFile(path.join(notifDir, 'ic_stat_zuzo.png'), notif);
  }

  // Splash screens — Capacitor ships one per density/orientation, and those
  // override drawable/splash.png, so every one of them gets the Zuzo art.
  await ensure(path.join(RES, 'drawable'));
  const defaultSplash = await sharp(Buffer.from(splashSvg(1200, 1200))).resize(1200, 1200).png().toBuffer();
  await writeFile(path.join(RES, 'drawable', 'splash.png'), defaultSplash);

  const splashFiles = (await readdir(RES)).filter((entry) => entry.startsWith('drawable'));
  for (const dir of splashFiles) {
    const file = path.join(RES, dir, 'splash.png');
    try {
      const meta = await sharp(file).metadata();
      const width = meta.width || 1200;
      const height = meta.height || 1200;
      const markSize = Math.round(Math.min(width, height) * 0.32);
      const mark = await sharp(Buffer.from(logoSvg(1024))).resize(markSize, markSize).png().toBuffer();
      const composed = await sharp({
        create: { width, height, channels: 4, background: '#1a1917' },
      })
        .composite([{ input: mark, gravity: 'center' }])
        .png()
        .toBuffer();
      await writeFile(file, composed);
    } catch {
      /* directory without a splash */
    }
  }

  // Web app icons
  await ensure('public');
  const favicon32 = await sharp(Buffer.from(logoSvg(1024))).resize(32, 32).png().toBuffer();
  await writeFile('public/favicon-32.png', favicon32);
  const pwa192 = await sharp(Buffer.from(logoSvg(1024))).resize(192, 192).png().toBuffer();
  await writeFile('public/logo-192.png', pwa192);
  const pwa512 = await sharp(Buffer.from(logoSvg(1024))).resize(512, 512).png().toBuffer();
  await writeFile('public/logo-512.png', pwa512);

  console.log('Zuzo assets generated.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
