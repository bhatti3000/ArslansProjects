
import { test, expect } from '@playwright/test';

test.describe('Browser Automation Tests', () => {

  test('should open Example Domain successfully', async ({ page }) => {

    await page.goto('https://www.saucedemo.com/');

    // Verify page title
    await expect(page).toHaveTitle('Swag Labs');

    // Verify login button
    await expect(
      page.getByRole('button', { name: 'Login' })
    ).toBeVisible();

    console.log('SauceDemo test passed.');
  });

});
