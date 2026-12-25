import 'dotenv/config';
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { discoverInteractions } from './browser/interactionDiscovery.js';

async function main(): Promise<void> {
  const browser = await chromium.launch({
    headless: process.env.HEADLESS !== 'false',
    slowMo: process.env.HEADLESS === 'false' ? 300 : 0
  });

  try {
    const page = await browser.newPage();

    const url = process.env.BASE_URL ?? 'https://www.saucedemo.com/';

    console.log('\nStarting interaction discovery...');
    console.log(`Website: ${url}`);

    await page.goto(url, { waitUntil: 'domcontentloaded' });

    const discovery = await discoverInteractions(page);

    await mkdir('generated-tests', { recursive: true });

    await writeFile(
      'generated-tests/interaction-discovery.json',
      JSON.stringify(discovery, null, 2),
      'utf-8'
    );

    console.log('\nInteraction discovery completed.');
    console.log(`Page title: ${discovery.title}`);
    console.log(`Elements discovered: ${discovery.totalElements}`);

    for (const element of discovery.elements) {
      console.log(
        `- ${element.tagName} | ${element.accessibleName || '(unnamed)'} | ` +
        `Actions: ${element.availableActions.join(', ') || 'none'} | ` +
        `Risk: ${element.risk}`
      );
    }

    console.log('\nSaved to generated-tests/interaction-discovery.json');
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

main().catch((error: unknown) => {
  console.error('\nInteraction discovery failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});