// Régénère les icônes à partir de client/public/icone.svg (nécessite Playwright : `npx playwright`).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync('client/public/icone.svg', 'utf8');
const nav = await chromium.launch();
for (const t of [180, 192, 512]) {
  const p = await nav.newPage({ viewport: { width: t, height: t } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${t}px;height:${t}px}</style>${svg}`);
  await p.screenshot({ path: `client/public/icone-${t}.png` });
}
await nav.close();
