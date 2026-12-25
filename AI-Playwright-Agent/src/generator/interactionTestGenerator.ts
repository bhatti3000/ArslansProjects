
import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { aiClient } from '../agent/aiClient.js';

type ValueKey =
  | 'usernameInitial'
  | 'usernameEdited'
  | 'passwordInitial'
  | 'passwordEdited';

type InteractionAction =
  | 'fill'
  | 'assertValue'
  | 'clear'
  | 'assertAttribute';

interface InspectedElement {
  tagName: string;
  type: string;
  accessibleName: string;
  id?: string;
  placeholder?: string;
  disabled: boolean;
}

interface PageInspection {
  url: string;
  title: string;
  elements: InspectedElement[];
}

interface PlannedTest {
  id: string;
  title: string;
  objective: string;
  automationStatus: string;
}

interface TestPlan {
  pageUrl: string;
  selectedTests: PlannedTest[];
}

interface GeneratedStep {
  action: InteractionAction;
  elementId: string;
  valueKey?: ValueKey;
  attribute?: 'type';
  expected?: string;
}

interface GeneratedTest {
  id: string;
  title: string;
  objective: string;
  steps: GeneratedStep[];
}

const OUTPUT_PATH = 'tests/sauceDemo.interactions.spec.ts';

const INSTRUCTIONS_PATH =
  'generated-tests/interaction-test-instructions.json';

// These are synthetic UI test values, not login credentials.
const TEST_VALUES: Record<ValueKey, string> = {
  usernameInitial: 'automation-test-user',
  usernameEdited: 'automation-user-edited',
  passwordInitial: 'AutomationTest123!',
  passwordEdited: 'AutomationPassword456!'
};

const TEST_ELEMENT_IDS: Record<string, string> = {
  'TC-005': 'user-name',
  'TC-006': 'password'
};

const SUPPORTED_ACTIONS: InteractionAction[] = [
  'fill',
  'assertValue',
  'clear',
  'assertAttribute'
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function validateInspection(value: unknown): PageInspection {
  if (
    !isRecord(value) ||
    typeof value.url !== 'string' ||
    typeof value.title !== 'string' ||
    !Array.isArray(value.elements)
  ) {
    throw new Error('Invalid page inspection file.');
  }

  return value as unknown as PageInspection;
}

function validatePlan(value: unknown): TestPlan {
  if (
    !isRecord(value) ||
    typeof value.pageUrl !== 'string' ||
    !Array.isArray(value.selectedTests)
  ) {
    throw new Error('Invalid test plan file.');
  }

  return value as unknown as TestPlan;
}

function validateGeneratedTests(
  value: unknown,
  approvedTests: PlannedTest[],
  inspection: PageInspection
): GeneratedTest[] {
  if (!isRecord(value) || !Array.isArray(value.tests)) {
    throw new Error('OpenAI returned an invalid test structure.');
  }

  const inspectedElements = new Map(
    inspection.elements
      .filter((element) => typeof element.id === 'string')
      .map((element) => [element.id as string, element])
  );

  const approvedById = new Map(
    approvedTests.map((test) => [test.id, test])
  );

  const seenIds = new Set<string>();

  const generated: GeneratedTest[] = value.tests.map(
    (item: unknown) => {
      if (
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.objective !== 'string' ||
        !Array.isArray(item.steps)
      ) {
        throw new Error('Invalid generated interaction test.');
      }

      const approved = approvedById.get(item.id);
      const expectedElementId = TEST_ELEMENT_IDS[item.id];

      if (!approved || !expectedElementId || seenIds.has(item.id)) {
        throw new Error(
          `Unexpected or duplicate interaction test: ${item.id}`
        );
      }

      if (
        item.title !== approved.title ||
        item.objective !== approved.objective
      ) {
        throw new Error(
          `Test identity mismatch for ${item.id}.`
        );
      }

      const element = inspectedElements.get(expectedElementId);

      if (
        !element ||
        element.tagName !== 'input' ||
        element.disabled
      ) {
        throw new Error(
          `Expected input ${expectedElementId} is not available in inspection.`
        );
      }

      const expectedType =
        item.id === 'TC-005' ? 'text' : 'password';

      if (element.type !== expectedType) {
        throw new Error(
          `Unexpected input type for ${expectedElementId}.`
        );
      }

      if (item.steps.length < 5 || item.steps.length > 12) {
        throw new Error(
          `Invalid number of interaction steps for ${item.id}.`
        );
      }

      const steps: GeneratedStep[] = item.steps.map(
        (step: unknown) => {
          if (
            !isRecord(step) ||
            typeof step.action !== 'string' ||
            !SUPPORTED_ACTIONS.includes(
              step.action as InteractionAction
            )
          ) {
            throw new Error(
              `Unsupported interaction action in ${item.id}.`
            );
          }

          if (step.elementId !== expectedElementId) {
            throw new Error(
              `Unapproved element in interaction test ${item.id}.`
            );
          }

          const action = step.action as InteractionAction;

          if (action === 'fill') {
            const allowedKeys: ValueKey[] =
              item.id === 'TC-005'
                ? ['usernameInitial', 'usernameEdited']
                : ['passwordInitial', 'passwordEdited'];

            if (
              typeof step.valueKey !== 'string' ||
              !allowedKeys.includes(step.valueKey as ValueKey)
            ) {
              throw new Error(
                `Unapproved test data in ${item.id}.`
              );
            }

            return {
              action,
              elementId: expectedElementId,
              valueKey: step.valueKey as ValueKey
            };
          }

          if (action === 'assertValue') {
            if (step.valueKey !== undefined) {
              const allowedKeys: ValueKey[] =
                item.id === 'TC-005'
                  ? ['usernameInitial', 'usernameEdited']
                  : ['passwordInitial', 'passwordEdited'];

              if (
                typeof step.valueKey !== 'string' ||
                !allowedKeys.includes(step.valueKey as ValueKey)
              ) {
                throw new Error(
                  `Invalid value assertion in ${item.id}.`
                );
              }

              return {
                action,
                elementId: expectedElementId,
                valueKey: step.valueKey as ValueKey
              };
            }

            if (step.expected !== '') {
              throw new Error(
                `Invalid empty-value assertion in ${item.id}.`
              );
            }

            return {
              action,
              elementId: expectedElementId,
              expected: ''
            };
          }

          if (action === 'clear') {
            return {
              action,
              elementId: expectedElementId
            };
          }

          if (
            action === 'assertAttribute' &&
            item.id === 'TC-006' &&
            step.attribute === 'type' &&
            step.expected === 'password'
          ) {
            return {
              action,
              elementId: expectedElementId,
              attribute: 'type',
              expected: 'password'
            };
          }

          throw new Error(
            `Invalid attribute assertion or action in ${item.id}.`
          );
        }
      );

      // Verify that the AI produced the required interaction sequence.
      const actions = steps.map((step) => step.action);

      const hasInitialFill = actions.includes('fill');
      const hasValueAssertion = actions.includes('assertValue');
      const hasClear = actions.includes('clear');

      if (!hasInitialFill || !hasValueAssertion || !hasClear) {
        throw new Error(
          `Incomplete interaction sequence in ${item.id}.`
        );
      }

      const hasInitialValueAssertion = steps.some(
        (step) =>
          step.action === 'assertValue' &&
          step.valueKey ===
            (item.id === 'TC-005'
              ? 'usernameInitial'
              : 'passwordInitial')
      );

      const hasEditedValue = steps.some(
        (step) =>
          step.action === 'fill' &&
          step.valueKey ===
            (item.id === 'TC-005'
              ? 'usernameEdited'
              : 'passwordEdited')
      );

      const hasEmptyValueAssertion = steps.some(
        (step) =>
          step.action === 'assertValue' &&
          step.expected === ''
      );

      if (
        !hasInitialValueAssertion ||
        !hasEditedValue ||
        !hasEmptyValueAssertion
      ) {
        throw new Error(
          `Missing input, editing or clearing verification in ${item.id}.`
        );
      }

      if (
        item.id === 'TC-006' &&
        !steps.some(
          (step) =>
            step.action === 'assertAttribute' &&
            step.attribute === 'type' &&
            step.expected === 'password'
        )
      ) {
        throw new Error(
          'Password masking property was not verified in TC-006.'
        );
      }

      seenIds.add(item.id);

      return {
        id: item.id,
        title: item.title,
        objective: item.objective,
        steps
      };
    }
  );

  if (seenIds.size !== approvedTests.length) {
    throw new Error(
      'OpenAI did not generate every approved interaction test.'
    );
  }

  return generated;
}

function generatePlaywrightCode(
  tests: GeneratedTest[],
  pageUrl: string
): string {
  const lines: string[] = [
    "import { test, expect } from '@playwright/test';",
    '',
    '// Generated by the AI Playwright Agent.',
    '// Uses synthetic input values only. No login is submitted.',
    '',
    "test.describe('AI Generated Interaction Tests', () => {"
  ];

  for (const testCase of tests) {
    lines.push(
      `  test(${JSON.stringify(`${testCase.id}: ${testCase.title}`)}, async ({ page }) => {`
    );

    lines.push(
      `    await page.goto(${JSON.stringify(pageUrl)});`
    );

    for (const step of testCase.steps) {
      const selector = JSON.stringify(`#${step.elementId}`);

      switch (step.action) {
        case 'fill':
          lines.push(
            `    await page.locator(${selector}).fill(${JSON.stringify(TEST_VALUES[step.valueKey!])});`
          );
          break;

        case 'assertValue':
          lines.push(
            `    await expect(page.locator(${selector})).toHaveValue(${JSON.stringify(
              step.valueKey
                ? TEST_VALUES[step.valueKey]
                : step.expected
            )});`
          );
          break;

        case 'clear':
          lines.push(
            `    await page.locator(${selector}).clear();`
          );
          break;

        case 'assertAttribute':
          lines.push(
            `    await expect(page.locator(${selector})).toHaveAttribute(${JSON.stringify(step.attribute)}, ${JSON.stringify(step.expected)});`
          );
          break;
      }
    }

    lines.push('  });', '');
  }

  lines.push('});', '');

  return lines.join('\n');
}

async function main(): Promise<void> {
  console.log('\nStarting AI Interaction Test Generator...');

  const [inspectionContent, planContent] = await Promise.all([
    readFile('generated-tests/page-inspection.json', 'utf-8'),
    readFile('generated-tests/test-plan.json', 'utf-8')
  ]);

  const inspection = validateInspection(
    JSON.parse(inspectionContent)
  );

  const plan = validatePlan(JSON.parse(planContent));

  if (inspection.url !== plan.pageUrl) {
    throw new Error(
      'Website URL mismatch between inspection and test plan.'
    );
  }

  const interactionIds = ['TC-005', 'TC-006'];

  // Only these two scenarios are allowed to use synthetic input data.
  const approvedTests = interactionIds.map((id) => {
    const test = plan.selectedTests.find(
      (item) => item.id === id
    );

    if (!test || test.automationStatus !== 'needs_test_data') {
      throw new Error(
        `${id} is missing or has an unexpected automation status.`
      );
    }

    return test;
  });

  console.log(`Website: ${inspection.url}`);
  console.log(`Interaction scenarios: ${approvedTests.length}`);
  console.log('Test data: synthetic values only');

  const model = process.env.OPENAI_MODEL;

  if (!model) {
    throw new Error('OPENAI_MODEL is missing from .env.');
  }

  console.log('\nAsking OpenAI to design interaction steps...');

  const response = await aiClient.responses.create({
    model,
    input: [
      {
        role: 'system',
        content: `
You are a Playwright interaction test designer.

Generate structured interaction instructions for the supplied tests.

Allowed actions:
- fill
- assertValue
- clear
- assertAttribute

Rules:
- Generate TC-005 and TC-006 exactly once.
- Preserve test IDs, titles and objectives exactly.
- TC-005 must interact only with element user-name.
- TC-006 must interact only with element password.
- Use only the supplied value keys.
- Do not invent test values.
- Do not click the Login button.
- Do not submit a form.
- Do not navigate to another page.
- Do not use JavaScript, evaluate or arbitrary selectors.
- Every test must fill an initial value, verify it, fill an edited value, verify it, clear the field and verify it is empty.
- TC-006 must also assert that the input type is password.

Allowed value keys:
- usernameInitial
- usernameEdited
- passwordInitial
- passwordEdited

For an empty-value assertion, use:
{ "action": "assertValue", "elementId": "user-name", "expected": "" }

For an attribute assertion, use:
{ "action": "assertAttribute", "elementId": "password", "attribute": "type", "expected": "password" }

Return valid JSON only:
{
  "tests": [
    {
      "id": "TC-005",
      "title": "exact approved title",
      "objective": "exact approved objective",
      "steps": [
        {
          "action": "fill",
          "elementId": "user-name",
          "valueKey": "usernameInitial"
        },
        {
          "action": "assertValue",
          "elementId": "user-name",
          "valueKey": "usernameInitial"
        },
        {
          "action": "fill",
          "elementId": "user-name",
          "valueKey": "usernameEdited"
        },
        {
          "action": "assertValue",
          "elementId": "user-name",
          "valueKey": "usernameEdited"
        },
        {
          "action": "clear",
          "elementId": "user-name"
        },
        {
          "action": "assertValue",
          "elementId": "user-name",
          "expected": ""
        }
      ]
    },
    {
      "id": "TC-006",
      "title": "exact approved title",
      "objective": "exact approved objective",
      "steps": [
        {
          "action": "assertAttribute",
          "elementId": "password",
          "attribute": "type",
          "expected": "password"
        },
        {
          "action": "fill",
          "elementId": "password",
          "valueKey": "passwordInitial"
        },
        {
          "action": "assertValue",
          "elementId": "password",
          "valueKey": "passwordInitial"
        },
        {
          "action": "fill",
          "elementId": "password",
          "valueKey": "passwordEdited"
        },
        {
          "action": "assertValue",
          "elementId": "password",
          "valueKey": "passwordEdited"
        },
        {
          "action": "clear",
          "elementId": "password"
        },
        {
          "action": "assertValue",
          "elementId": "password",
          "expected": ""
        }
      ]
    }
  ]
}
`
      },
      {
        role: 'user',
        content: JSON.stringify({
          inspection,
          approvedTests,
          allowedValues: TEST_VALUES
        })
      }
    ]
  });

  if (!response.output_text) {
    throw new Error('OpenAI returned an empty response.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(response.output_text);
  } catch {
    throw new Error('OpenAI did not return valid JSON.');
  }

  const generatedTests = validateGeneratedTests(
    parsed,
    approvedTests,
    inspection
  );

  const source = generatePlaywrightCode(
    generatedTests,
    inspection.url
  );

  await mkdir('tests', { recursive: true });
  await mkdir('generated-tests', { recursive: true });

  await writeFile(OUTPUT_PATH, source, 'utf-8');

  await writeFile(
    INSTRUCTIONS_PATH,
    JSON.stringify(generatedTests, null, 2),
    'utf-8'
  );

  console.log('\nInteraction test generation completed.');
  console.log(`Tests generated: ${generatedTests.length}`);
  console.log(`Playwright file: ${OUTPUT_PATH}`);
  console.log(`Instructions: ${INSTRUCTIONS_PATH}`);
}

main().catch((error: unknown) => {
  console.error('\nInteraction test generation failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});
