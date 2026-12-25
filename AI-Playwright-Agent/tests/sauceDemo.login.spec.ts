
import 'dotenv/config';
import { test, expect } from '@playwright/test';

const username = process.env.SAUCE_USERNAME;
const password = process.env.SAUCE_PASSWORD;

const invalidUsername = process.env.SAUCE_INVALID_USERNAME;
const invalidPassword = process.env.SAUCE_INVALID_PASSWORD;

if (!username || !password || !invalidUsername || !invalidPassword) {
  throw new Error(
    'Login credentials are missing. Check the environment variables in .env.'
  );
}

test.describe('SauceDemo Login Tests', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
  });

  test('should successfully log in with valid credentials', async ({ page }) => {
    await page.locator('#user-name').fill(username);
    await page.locator('#password').fill(password);

    await page.locator('#login-button').click();

    await expect(page).toHaveURL(/inventory\.html/);

    await expect(
      page.getByText('Products', { exact: true })
    ).toBeVisible();
  });

  test('should reject invalid login credentials', async ({ page }) => {
    await page.locator('#user-name').fill(invalidUsername);
    await page.locator('#password').fill(invalidPassword);

    await page.locator('#login-button').click();

    const errorMessage = page.locator('[data-test="error"]');

    await expect(errorMessage).toBeVisible();
  });

});
