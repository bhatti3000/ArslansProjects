
import {
  chromium,
  type Browser,
  type Page
} from '@playwright/test';
import { PageInspector } from './pageInspector.js';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export class BrowserManager {
  private browser: Browser | null = null;
  private page: Page | null = null;

  async launch(): Promise<void> {
    this.browser = await chromium.launch({
    headless: false,
    slowMo: 500
    });

    this.page = await this.browser.newPage({
      viewport: {
        width: 1440,
        height: 900
      }
    });

    console.log('Chromium browser launched.');
  }

  private getPage(): Page {
    if (!this.page) {
      throw new Error('Browser has not been launched.');
    }

    return this.page;
  }


  async navigate(url: string): Promise<void> {
    await this.getPage().goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });

    console.log(`Navigated to: ${url}`);
  }

  async inspectInteractiveElements() {
  const inspector = new PageInspector();

  return await inspector.inspect(this.getPage());
  }

  async inspectPage() {
    const page = this.getPage();

    return {
      url: page.url(),
      title: await page.title(),
      bodyText: (
        await page.locator('body').innerText()
      ).slice(0, 2000)
    };
  }

  async takeScreenshot(
    filePath = 'artifacts/page.png'
  ): Promise<string> {
    const absolutePath = resolve(filePath);

    await mkdir(dirname(absolutePath), {
      recursive: true
    });

    await this.getPage().screenshot({
      path: absolutePath,
      fullPage: true
    });

    return absolutePath;
  }

  async close(): Promise<void> {
    await this.browser?.close();

    this.browser = null;
    this.page = null;

    console.log('Browser closed.');
  }
}
