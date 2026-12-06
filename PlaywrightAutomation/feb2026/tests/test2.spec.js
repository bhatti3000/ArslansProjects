import { test, expect } from '@playwright/test';

test('Search Nike on JD Sports', async ({ page }) => {
  await page.goto('https://www.global.jdsports.com/search/Nike/');

  // Assert URL changed correctly
  await expect(page).toHaveURL(/Nike/);

  // Assert at least one product link exists
  const products = page.locator('a[href*="/product/"]');
  await expect(products.first()).toBeVisible();
});
