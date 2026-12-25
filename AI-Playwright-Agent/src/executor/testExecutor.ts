
import 'dotenv/config';

import { chromium, type Page } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

type AutomationStatus =
  | 'ready'
  | 'needs_test_data'
  | 'manual_review';

interface PlannedTest {
  id: string;
  title: string;
  objective: string;
  priority: 'high' | 'medium' | 'low';
  automationStatus: AutomationStatus;
  reason: string;
  executionOrder: number;
}

interface TestPlan {
  pageUrl: string;
  pageTitle: string;
  totalAvailableTests: number;
  selectedTests: PlannedTest[];
}

interface ExecutionResult {
  id: string;
  title: string;
  status: 'passed' | 'failed';
  durationMs: number;
  error?: string;
}

interface ExecutionReport {
  executionDate: string;
  pageUrl: string;
  totalPlanned: number;
  totalReady: number;
  passed: number;
  failed: number;
  skipped: number;
  results: ExecutionResult[];
}

// Only approved test IDs have executable implementations.
async function executeApprovedTest(
  testId: string,
  page: Page
): Promise<void> {

  switch (testId) {
    case 'TC-001': {
      // Verify login page availability and controls.
      assert.equal(await page.title(), 'Swag Labs');

      const username = page.locator('#user-name');
      const password = page.locator('#password');
      const login = page.locator('#login-button');

      await username.waitFor({ state: 'visible' });
      await password.waitFor({ state: 'visible' });
      await login.waitFor({ state: 'visible' });

      assert.equal(await username.isEnabled(), true);
      assert.equal(await password.isEnabled(), true);
      assert.equal(await login.isEnabled(), true);

      break;
    }

    case 'TC-002': {
      // Verify Username field properties.
      const username = page.locator('#user-name');

      await username.waitFor({ state: 'visible' });

      assert.equal(await username.getAttribute('type'), 'text');
      assert.equal(
        await username.getAttribute('placeholder'),
        'Username'
      );
      assert.equal(await username.getAttribute('id'), 'user-name');
      assert.equal(await username.isEnabled(), true);

      break;
    }

    case 'TC-003': {
      // Verify Password field properties.
      const password = page.locator('#password');

      await password.waitFor({ state: 'visible' });

      assert.equal(await password.getAttribute('type'), 'password');
      assert.equal(
        await password.getAttribute('placeholder'),
        'Password'
      );
      assert.equal(await password.getAttribute('id'), 'password');
      assert.equal(await password.isEnabled(), true);

      break;
    }

    case 'TC-004': {
      // Verify Login button properties.
      const login = page.locator('#login-button');

      await login.waitFor({ state: 'visible' });

      assert.equal(await login.getAttribute('type'), 'submit');
      assert.equal(await login.getAttribute('value'), 'Login');
      assert.equal(await login.isEnabled(), true);

      break;
    }

    default:
      throw new Error(
        `No approved implementation exists for test ID: ${testId}`
      );
  }
}

async function main(): Promise<void> {
  const planPath = 'generated-tests/test-plan.json';
  const reportPath = 'generated-tests/execution-report.json';

  console.log('\nStarting AI Test Execution Engine...');

  // Load and validate the test plan.
  const rawPlan = await readFile(planPath, 'utf-8');
  const plan = JSON.parse(rawPlan) as TestPlan;

  if (
    !plan.pageUrl ||
    !/^https?:\/\//i.test(plan.pageUrl) ||
    !Array.isArray(plan.selectedTests)
  ) {
    throw new Error('Invalid test plan. Check test-plan.json.');
  }

  const readyTests = plan.selectedTests
    .filter(test => test.automationStatus === 'ready')
    .sort((a, b) => a.executionOrder - b.executionOrder);

  const skippedTests = plan.selectedTests.length - readyTests.length;

  console.log(`Website: ${plan.pageUrl}`);
  console.log(`Planned tests: ${plan.selectedTests.length}`);
  console.log(`Approved tests: ${readyTests.length}`);
  console.log(`Skipped tests: ${skippedTests}`);

  if (readyTests.length === 0) {
    throw new Error('No tests are marked ready for execution.');
  }

  await mkdir('generated-tests', { recursive: true });
  await mkdir('artifacts/execution', { recursive: true });

  const browser = await chromium.launch({
    headless: process.env.HEADLESS !== 'false'
  });

  const results: ExecutionResult[] = [];

  try {
    for (const test of readyTests) {
      console.log(`\nExecuting ${test.id}: ${test.title}`);

      const startTime = Date.now();
      const page = await browser.newPage();

      let status: 'passed' | 'failed' = 'passed';
      let errorMessage: string | undefined;

      try {
        await page.goto(plan.pageUrl, {
          waitUntil: 'domcontentloaded'
        });

        await executeApprovedTest(test.id, page);

        console.log(`PASS: ${test.id}`);
      } catch (error) {
        status = 'failed';

        errorMessage = error instanceof Error
          ? error.message
          : String(error);

        console.error(`FAIL: ${test.id}`);
        console.error(errorMessage);

        const screenshotPath =
          `artifacts/execution/${test.id}-failure.png`;

        try {
          await page.screenshot({
            path: screenshotPath,
            fullPage: true
          });

          console.log(`Failure screenshot: ${screenshotPath}`);
        } catch (screenshotError) {
          console.error('Could not save failure screenshot.');
        }
      } finally {
        await page.close();
      }

      results.push({
        id: test.id,
        title: test.title,
        status,
        durationMs: Date.now() - startTime,
        error: errorMessage
      });
    }
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }

  const passed = results.filter(r => r.status === 'passed').length;
  const failed = results.filter(r => r.status === 'failed').length;

  const report: ExecutionReport = {
    executionDate: new Date().toISOString(),
    pageUrl: plan.pageUrl,
    totalPlanned: plan.selectedTests.length,
    totalReady: readyTests.length,
    passed,
    failed,
    skipped: skippedTests,
    results
  };

  await writeFile(
    reportPath,
    JSON.stringify(report, null, 2),
    'utf-8'
  );

  console.log('\n========== EXECUTION SUMMARY ==========');
  console.log(`Planned: ${report.totalPlanned}`);
  console.log(`Executed: ${results.length}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Skipped: ${skippedTests}`);
  console.log(`Report: ${reportPath}`);
  console.log('=======================================');

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error('\nTest execution engine failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});
