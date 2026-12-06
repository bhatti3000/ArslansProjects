import { test, expect } from '@playwright/test';

test('test', async ({ page }) => { await page.goto('https://www.global.jdsports.com/'); await page.getByRole('button', { name: 'Your Cookie Settings' }).click(); await page.getByRole('button', { name: 'Confirm My Choice' }).click();


await page.goto('https://www.global.jdsports.com/search/Nike/');


  await page.waitForURL(/search/i);

  // Wait for results
  await page.waitForSelector('[data-testid="product-tile"]');

  // Go to next page if available
  for (let pageNum = 1; pageNum <= 5; pageNum++) {
    await page.goto(`https://www.global.jdsports.com/search/Nike/?pg=${pageNum}`);
    await page.waitForSelector('[data-testid="product-tile"]');
    console.log(`Loaded page ${pageNum}`);
  }


  }
);
