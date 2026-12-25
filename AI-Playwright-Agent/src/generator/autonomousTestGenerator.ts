
import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { aiClient } from '../agent/aiClient.js';

type SupportedAction =
  | 'assertTitle'
  | 'assertVisible'
  | 'assertEnabled'
  | 'assertAttribute'
  | 'assertAccessibleName';

type SupportedAttribute = 'type' | 'placeholder' | 'name';

interface InspectedElement {
  tagName: string;
  type: string;
  role: string;
  accessibleName: string;
  id?: string;
  name?: string;
  placeholder?: string;
  required: boolean;
  disabled: boolean;
}

interface PageInspection {
  url: string;
  title: string;
  elements: InspectedElement[];
  totalElements: number;
}

interface PlannedTest {
  id: string;
  title: string;
  objective: string;
  priority: 'high' | 'medium' | 'low';
  automationStatus: string;
  reason: string;
  executionOrder: number;
}

interface TestPlan {
  pageUrl: string;
  pageTitle: string;
  selectedTests: PlannedTest[];
}

interface GeneratedStep {
  action: SupportedAction;
  elementId?: string;
  attribute?: SupportedAttribute;
  expected?: string;
}

interface GeneratedTest {
  id: string;
  title: string;
  objective: string;
  steps: GeneratedStep[];
}

const OUTPUT_PATH = 'tests/sauceDemo.autonomous.spec.ts';

const INSTRUCTIONS_PATH =
  'generated-tests/autonomous-test-instructions.json';

const SUPPORTED_ACTIONS: SupportedAction[] = [
  'assertTitle',
  'assertVisible',
  'assertEnabled',
  'assertAttribute',
  'assertAccessibleName'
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

  const elements: InspectedElement[] = value.elements.map(
    (item: unknown, index: number) => {
      if (
        !isRecord(item) ||
        typeof item.tagName !== 'string' ||
        typeof item.type !== 'string' ||
        typeof item.role !== 'string' ||
        typeof item.accessibleName !== 'string' ||
        typeof item.required !== 'boolean' ||
        typeof item.disabled !== 'boolean'
      ) {
        throw new Error(
          `Invalid inspected element at index ${index}.`
        );
      }

      if (
        item.id !== undefined &&
        typeof item.id !== 'string'
      ) {
        throw new Error(`Invalid element ID at index ${index}.`);
      }

      return {
        tagName: item.tagName,
        type: item.type,
        role: item.role,
        accessibleName: item.accessibleName,
        id: item.id as string | undefined,
        name: item.name as string | undefined,
        placeholder: item.placeholder as string | undefined,
        required: item.required,
        disabled: item.disabled
      };
    }
  );

  return {
    url: value.url,
    title: value.title,
    elements,
    totalElements: elements.length
  };
}

function validateTestPlan(value: unknown): TestPlan {
  if (
    !isRecord(value) ||
    typeof value.pageUrl !== 'string' ||
    typeof value.pageTitle !== 'string' ||
    !Array.isArray(value.selectedTests)
  ) {
    throw new Error('Invalid test plan file.');
  }

  const selectedTests: PlannedTest[] = value.selectedTests.map(
    (item: unknown, index: number) => {
      if (
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.objective !== 'string' ||
        typeof item.priority !== 'string' ||
        typeof item.automationStatus !== 'string' ||
        typeof item.reason !== 'string' ||
        typeof item.executionOrder !== 'number'
      ) {
        throw new Error(
          `Invalid planned test at index ${index}.`
        );
      }

      if (
        !['high', 'medium', 'low'].includes(item.priority)
      ) {
        throw new Error(`Invalid priority for ${item.id}.`);
      }

      return {
        id: item.id,
        title: item.title,
        objective: item.objective,
        priority: item.priority as 'high' | 'medium' | 'low',
        automationStatus: item.automationStatus,
        reason: item.reason,
        executionOrder: item.executionOrder
      };
    }
  );

  return {
    pageUrl: value.pageUrl,
    pageTitle: value.pageTitle,
    selectedTests
  };
}

function validateGeneratedTests(
  value: unknown,
  approvedTests: PlannedTest[],
  inspection: PageInspection
): GeneratedTest[] {
  if (!isRecord(value) || !Array.isArray(value.tests)) {
    throw new Error('OpenAI returned an invalid test structure.');
  }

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
        throw new Error('Invalid generated test structure.');
      }

      const approved = approvedById.get(item.id);

      if (!approved || seenIds.has(item.id)) {
        throw new Error(
          `Unexpected or duplicate test ID: ${item.id}`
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

      if (
        item.steps.length === 0 ||
        item.steps.length > 20
      ) {
        throw new Error(
          `Invalid number of steps for ${item.id}.`
        );
      }

      const steps: GeneratedStep[] = item.steps.map(
        (step: unknown) => {
          if (
            !isRecord(step) ||
            typeof step.action !== 'string' ||
            !SUPPORTED_ACTIONS.includes(
              step.action as SupportedAction
            )
          ) {
            throw new Error(
              `Unsupported action in test ${item.id}.`
            );
          }

          const action = step.action as SupportedAction;

          if (action === 'assertTitle') {
            if (
              typeof step.expected !== 'string' ||
              step.expected !== inspection.title
            ) {
              throw new Error(
                `Incorrect page title assertion in ${item.id}.`
              );
            }

            return {
              action,
              expected: step.expected
            };
          }

          if (
            typeof step.elementId !== 'string' ||
            !/^[A-Za-z][A-Za-z0-9_-]*$/.test(step.elementId)
          ) {
            throw new Error(
              `Invalid element ID in test ${item.id}.`
            );
          }

          const element = inspection.elements.find(
            (entry) => entry.id === step.elementId
          );

          if (!element) {
            throw new Error(
              `Uninspected element in test ${item.id}: ${step.elementId}`
            );
          }

          if (action === 'assertVisible') {
            return {
              action,
              elementId: step.elementId
            };
          }

          if (action === 'assertEnabled') {
            if (element.disabled) {
              throw new Error(
                `Cannot assert enabled for disabled element ${step.elementId}.`
              );
            }

            return {
              action,
              elementId: step.elementId
            };
          }

          if (action === 'assertAttribute') {
            const allowedAttributes: SupportedAttribute[] = [
              'type',
              'placeholder',
              'name'
            ];

            if (
              typeof step.attribute !== 'string' ||
              !allowedAttributes.includes(
                step.attribute as SupportedAttribute
              ) ||
              typeof step.expected !== 'string'
            ) {
              throw new Error(
                `Invalid attribute assertion in ${item.id}.`
              );
            }

            const attribute = step.attribute as SupportedAttribute;
            const actualValue = element[attribute];

            if (
              typeof actualValue !== 'string' ||
              actualValue !== step.expected
            ) {
              throw new Error(
                `Attribute value mismatch for ${step.elementId} in ${item.id}.`
              );
            }

            return {
              action,
              elementId: step.elementId,
              attribute,
              expected: step.expected
            };
          }

          if (action === 'assertAccessibleName') {
            if (
              typeof step.expected !== 'string' ||
              step.expected !== element.accessibleName
            ) {
              throw new Error(
                `Accessible name mismatch for ${step.elementId} in ${item.id}.`
              );
            }

            return {
              action,
              elementId: step.elementId,
              expected: step.expected
            };
          }

          throw new Error(
            `Unhandled action in test ${item.id}.`
          );
        }
      );

      const titleMustBeVerified =
        approved.title.toLowerCase().includes('correct title') ||
        approved.objective.toLowerCase().includes('browser title');

      if (
        titleMustBeVerified &&
        !steps.some(
          (step) =>
            step.action === 'assertTitle' &&
            step.expected === inspection.title
        )
      ) {
        throw new Error(
          `Missing correct browser title assertion in ${item.id}.`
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
      'OpenAI did not generate a test for every approved scenario.'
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
    '// Review generated tests before executing them.',
    '',
    "test.describe('Autonomous AI Generated Tests', () => {"
  ];

  for (const testCase of tests) {
    lines.push(
      `  test(${JSON.stringify(`${testCase.id}: ${testCase.title}`)}, async ({ page }) => {`
    );

    // Navigation is controlled by our generator, not the AI.
    lines.push(
      `    await page.goto(${JSON.stringify(pageUrl)});`
    );

    for (const step of testCase.steps) {
      switch (step.action) {
        case 'assertTitle':
          lines.push(
            `    await expect(page).toHaveTitle(${JSON.stringify(step.expected)});`
          );
          break;

        case 'assertVisible':
          lines.push(
            `    await expect(page.locator(${JSON.stringify('#' + step.elementId)})).toBeVisible();`
          );
          break;

        case 'assertEnabled':
          lines.push(
            `    await expect(page.locator(${JSON.stringify('#' + step.elementId)})).toBeEnabled();`
          );
          break;

        case 'assertAttribute':
          lines.push(
            `    await expect(page.locator(${JSON.stringify('#' + step.elementId)})).toHaveAttribute(${JSON.stringify(step.attribute)}, ${JSON.stringify(step.expected)});`
          );
          break;

        case 'assertAccessibleName':
          lines.push(
            `    await expect(page.locator(${JSON.stringify('#' + step.elementId)})).toHaveAccessibleName(${JSON.stringify(step.expected)});`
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
  console.log('\nStarting Autonomous AI Test Generator...');

  const [inspectionContent, planContent] = await Promise.all([
    readFile('generated-tests/page-inspection.json', 'utf-8'),
    readFile('generated-tests/test-plan.json', 'utf-8')
  ]);

  const inspection = validateInspection(
    JSON.parse(inspectionContent)
  );

  const plan = validateTestPlan(
    JSON.parse(planContent)
  );

  if (inspection.url !== plan.pageUrl) {
    throw new Error(
      'Website URL mismatch between inspection and test plan.'
    );
  }

  if (inspection.title !== plan.pageTitle) {
    throw new Error(
      'Website title mismatch between inspection and test plan.'
    );
  }

  const approvedTests = plan.selectedTests
    .filter((test) => test.automationStatus === 'ready')
    .sort((a, b) => a.executionOrder - b.executionOrder);

  if (approvedTests.length === 0) {
    throw new Error(
      'No approved tests are available for generation.'
    );
  }

  console.log(`Website: ${inspection.url}`);
  console.log(`Inspected elements: ${inspection.elements.length}`);
  console.log(`Approved tests: ${approvedTests.length}`);

  const model = process.env.OPENAI_MODEL;

  if (!model) {
    throw new Error('OPENAI_MODEL is missing from .env.');
  }

  console.log(
    '\nAsking OpenAI to generate structured Playwright tests...'
  );

  const response = await aiClient.responses.create({
    model,
    input: [
      {
        role: 'system',
        content: `
You are an expert Playwright test automation engineer.

Generate structured Playwright test instructions using ONLY:
- The supplied website inspection.
- The supplied approved test plan.
- The supported actions below.

Supported actions:
1. assertTitle
2. assertVisible
3. assertEnabled
4. assertAttribute
5. assertAccessibleName

Rules:
- Generate every approved test exactly once.
- Preserve each test ID, title and objective exactly.
- Use only element IDs present in the inspection.
- Use only observed properties as expected assertion values.
- Do not invent selectors, credentials, test data or expected outcomes.
- Do not generate login submission or other state-changing actions.
- Do not use fill, click, evaluate, JavaScript, arbitrary selectors or network requests.
- Navigation is added automatically by the generator. Do not generate navigation steps.
- Keep assertions relevant to the test objective.
- Every test about verifying the correct browser title MUST include assertTitle.
- For assertTitle, use the exact inspected page title.
- For assertAttribute, the attribute must be type, placeholder or name.
- Only assert that an element is enabled if inspection shows disabled=false.
- Do not omit any approved test.

Return valid JSON only:
{
  "tests": [
    {
      "id": "TC-001",
      "title": "exact approved title",
      "objective": "exact approved objective",
      "steps": [
        {
          "action": "assertTitle",
          "expected": "Swag Labs"
        },
        {
          "action": "assertVisible",
          "elementId": "user-name"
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
          approvedTests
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

  console.log('\nAutonomous test generation completed.');
  console.log(`Tests generated: ${generatedTests.length}`);
  console.log(`Playwright file: ${OUTPUT_PATH}`);
  console.log(`Structured instructions: ${INSTRUCTIONS_PATH}`);
}

main().catch((error: unknown) => {
  console.error('\nAutonomous test generation failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});
