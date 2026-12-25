import { readFile, writeFile, mkdir } from 'node:fs/promises';

import type {
  InteractionDiscoveryResult,
  DiscoveredInteraction
} from '../browser/interactionDiscovery.js';

import type {
  AIInteractionPlan,
  PlannedInteraction
} from './interactionPlanner.js';

const PLAN_PATH = 'generated-tests/ai-interaction-plan.json';
const DISCOVERY_PATH = 'generated-tests/interaction-discovery.json';
const OUTPUT_PATH = 'tests/sauceDemo.ai-interactions.spec.ts';

const ALLOWED_ACTIONS = [
  'fill',
  'clear',
  'selectOption',
  'check',
  'uncheck'
];

function validatePlan(
  plan: AIInteractionPlan,
  discovery: InteractionDiscoveryResult
): void {
  if (!Array.isArray(plan.interactions)) {
    throw new Error('Interaction plan is invalid.');
  }

  const seenSelectors = new Set<string>();

  for (const interaction of plan.interactions) {
    const element = discovery.elements.find(
      item => item.selector === interaction.elementSelector
    );

    if (!element) {
      throw new Error(
        `Unknown element selector: ${interaction.elementSelector}`
      );
    }

    if (
      element.accessibleName !== interaction.accessibleName ||
      !element.visible ||
      !element.enabled ||
      element.risk !== 'low' ||
      element.requiresApproval
    ) {
      throw new Error(
        `Element failed safety validation: ${interaction.elementSelector}`
      );
    }

    if (seenSelectors.has(interaction.elementSelector)) {
      throw new Error(
        `Duplicate interaction: ${interaction.elementSelector}`
      );
    }

    seenSelectors.add(interaction.elementSelector);

    if (!Array.isArray(interaction.actions) || interaction.actions.length === 0) {
      throw new Error(
        `No actions defined for ${interaction.elementSelector}`
      );
    }

    for (const action of interaction.actions) {
      if (
        !ALLOWED_ACTIONS.includes(action.action) ||
        !element.availableActions.includes(action.action)
      ) {
        throw new Error(
          `Unsupported action "${action.action}" for ${interaction.elementSelector}`
        );
      }

      if (
        action.action === 'fill' &&
        (
          typeof action.value !== 'string' ||
          action.value.length === 0 ||
          action.value.length > 200
        )
      ) {
        throw new Error(
          `Invalid fill value for ${interaction.elementSelector}`
        );
      }

      if (
        action.action !== 'fill' &&
        action.value !== undefined
      ) {
        throw new Error(
          `Unexpected value for action "${action.action}"`
        );
      }
    }
  }
}

function generateTest(
  interaction: PlannedInteraction,
  index: number
): string {
  const selector = JSON.stringify(interaction.elementSelector);

  const lines: string[] = [];

  lines.push(
    `  test(${JSON.stringify(`AI-${String(index + 1).padStart(3, '0')}: ${interaction.testObjective}`)}, async ({ page }) => {`
  );

  lines.push('    await page.goto(BASE_URL);');

  for (const action of interaction.actions) {
    if (action.action === 'fill') {
      lines.push(
        `    await page.locator(${selector}).fill(${JSON.stringify(action.value)});`
      );

      lines.push(
        `    await expect(page.locator(${selector})).toHaveValue(${JSON.stringify(action.value)});`
      );
    } else if (action.action === 'clear') {
      lines.push(
        `    await page.locator(${selector}).clear();`
      );

      lines.push(
        `    await expect(page.locator(${selector})).toHaveValue('');`
      );
    } else if (action.action === 'check') {
      lines.push(
        `    await page.locator(${selector}).check();`
      );

      lines.push(
        `    await expect(page.locator(${selector})).toBeChecked();`
      );
    } else if (action.action === 'uncheck') {
      lines.push(
        `    await page.locator(${selector}).uncheck();`
      );

      lines.push(
        `    await expect(page.locator(${selector})).not.toBeChecked();`
      );
    } else if (action.action === 'selectOption') {
      throw new Error(
        'selectOption generation is not implemented yet. No test file was generated.'
      );
    }
  }

  lines.push('  });');

  return lines.join('\n');
}

async function main(): Promise<void> {
  console.log('\nStarting AI Interaction Test Generator...');

  const plan = JSON.parse(
    await readFile(PLAN_PATH, 'utf-8')
  ) as AIInteractionPlan;

  const discovery = JSON.parse(
    await readFile(DISCOVERY_PATH, 'utf-8')
  ) as InteractionDiscoveryResult;

  if (plan.pageUrl !== discovery.url) {
    throw new Error(
      'The interaction plan and discovery report refer to different websites.'
    );
  }

  validatePlan(plan, discovery);

  console.log(`Website: ${plan.pageUrl}`);
  console.log(`Approved interactions: ${plan.interactions.length}`);

  const generatedTests = plan.interactions
    .map((interaction, index) => generateTest(interaction, index))
    .join('\n\n');

  const source = `import { test, expect } from '@playwright/test';

// Generated from the validated AI interaction plan.
// Synthetic test values only. No form submission is performed.

const BASE_URL = ${JSON.stringify(plan.pageUrl)};

test.describe('AI Planned Interaction Tests', () => {

${generatedTests}

});
`;

  await mkdir('tests', { recursive: true });

  await writeFile(
    OUTPUT_PATH,
    source,
    'utf-8'
  );

  console.log('\nAI Interaction Test Generator completed.');
  console.log(`Generated tests: ${plan.interactions.length}`);
  console.log(`Output: ${OUTPUT_PATH}`);
}

main().catch((error: unknown) => {
  console.error('\nAI Interaction Test Generator failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});