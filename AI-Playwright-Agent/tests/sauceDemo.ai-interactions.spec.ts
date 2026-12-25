import { test, expect } from '@playwright/test';

// Generated from the validated AI interaction plan.
// Synthetic test values only. No form submission is performed.

const BASE_URL = "https://www.saucedemo.com/";

test.describe('AI Planned Interaction Tests', () => {

  test("AI-001: Verify that the username field accepts synthetic text and can be cleared.", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.locator("#user-name").fill("test-user-01");
    await expect(page.locator("#user-name")).toHaveValue("test-user-01");
    await page.locator("#user-name").clear();
    await expect(page.locator("#user-name")).toHaveValue('');
  });

  test("AI-002: Verify that the password field accepts synthetic input and can be cleared.", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.locator("#password").fill("TestOnly123!");
    await expect(page.locator("#password")).toHaveValue("TestOnly123!");
    await page.locator("#password").clear();
    await expect(page.locator("#password")).toHaveValue('');
  });

});
