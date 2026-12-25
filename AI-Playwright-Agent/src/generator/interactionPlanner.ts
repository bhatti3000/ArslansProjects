import 'dotenv/config';
import { aiClient } from '../agent/aiClient.js';
import type {
  DiscoveredInteraction,
  InteractionDiscoveryResult
} from '../browser/interactionDiscovery.js';

export interface PlannedAction {
  action: string;
  value?: string;
}

export interface PlannedInteraction {
  elementSelector: string;
  accessibleName: string;
  testObjective: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  actions: PlannedAction[];
}

export interface AIInteractionPlan {
  pageUrl: string;
  pageTitle: string;
  generatedAt: string;
  interactions: PlannedInteraction[];
  rejectedElements: {
    elementSelector: string;
    accessibleName: string;
    reason: string;
  }[];
}

interface AIResponse {
  interactions: PlannedInteraction[];
}

const ALLOWED_ACTIONS = [
  'fill',
  'clear',
  'selectOption',
  'check',
  'uncheck'
];

function validateInteraction(
  interaction: PlannedInteraction,
  discoveredElements: DiscoveredInteraction[]
): void {
  if (
    !interaction ||
    typeof interaction.elementSelector !== 'string' ||
    typeof interaction.accessibleName !== 'string' ||
    typeof interaction.testObjective !== 'string' ||
    typeof interaction.reason !== 'string' ||
    !['high', 'medium', 'low'].includes(interaction.priority) ||
    !Array.isArray(interaction.actions) ||
    interaction.actions.length === 0
  ) {
    throw new Error('AI returned an interaction with an invalid structure.');
  }

  const element = discoveredElements.find(
    item => item.selector === interaction.elementSelector
  );

  if (!element) {
    throw new Error(
      `AI selected an element that was not discovered: ${interaction.elementSelector}`
    );
  }

  if (element.accessibleName !== interaction.accessibleName) {
    throw new Error(
      `Accessible name mismatch for ${interaction.elementSelector}.`
    );
  }

  if (!element.visible || !element.enabled) {
    throw new Error(
      `AI selected an element that is hidden or disabled: ${interaction.elementSelector}`
    );
  }

  if (element.requiresApproval || element.risk !== 'low') {
    throw new Error(
      `AI selected an element requiring approval: ${interaction.elementSelector}`
    );
  }

  for (const action of interaction.actions) {
    if (
      !action ||
      typeof action.action !== 'string' ||
      !ALLOWED_ACTIONS.includes(action.action)
    ) {
      throw new Error(
        `AI proposed an unsupported action for ${interaction.elementSelector}.`
      );
    }

    if (!element.availableActions.includes(action.action)) {
      throw new Error(
        `Action "${action.action}" is not available for ${interaction.elementSelector}.`
      );
    }

    if (
      action.value !== undefined &&
      typeof action.value !== 'string'
    ) {
      throw new Error('AI returned a non-string action value.');
    }

    if (
      action.action === 'fill' &&
      (!action.value || action.value.length > 200)
    ) {
      throw new Error('AI returned an invalid value for a fill action.');
    }

    if (
      action.action !== 'fill' &&
      action.value !== undefined
    ) {
      throw new Error(
        `Action "${action.action}" must not contain a value.`
      );
    }
  }
}

export async function createAIInteractionPlan(
  discovery: InteractionDiscoveryResult
): Promise<AIInteractionPlan> {
  const model = process.env.OPENAI_MODEL;

  if (!model) {
    throw new Error('OPENAI_MODEL is missing from your .env file.');
  }

  const prompt = `
You are an experienced Playwright test automation engineer.

Analyse the discovered website elements and propose safe interaction tests.

WEBSITE:
${JSON.stringify({
  url: discovery.url,
  title: discovery.title
}, null, 2)}

DISCOVERED ELEMENTS:
${JSON.stringify(discovery.elements, null, 2)}

RULES:
1. Only select elements with visible=true and enabled=true.
2. Only select elements with risk="low".
3. Never select elements with requiresApproval=true.
4. Never click buttons or links.
5. Never submit forms.
6. Only use actions listed in the element's availableActions.
7. For text and password fields, useful actions include fill and clear.
8. Use synthetic test values only. Never use real credentials or personal data.
9. For fill actions, provide a short synthetic value.
10. Do not invent selectors or element names.
11. Avoid duplicate or unnecessary interactions.
12. Return only valid JSON. Do not include Markdown or explanations outside JSON.

EXPECTED JSON STRUCTURE:
{
  "interactions": [
    {
      "elementSelector": "#user-name",
      "accessibleName": "Username",
      "testObjective": "Verify username entry and editing",
      "priority": "high",
      "reason": "The visible text field supports safe text entry.",
      "actions": [
        {
          "action": "fill",
          "value": "automation-test-user"
        },
        {
          "action": "clear"
        }
      ]
    }
  ]
}

The JSON must contain an "interactions" array.
`;

  console.log('Sending discovered elements to OpenAI...');

  const response = await aiClient.responses.create({
    model,
    input: prompt
  });

  const output = response.output_text;

  if (!output) {
    throw new Error('OpenAI returned an empty interaction plan.');
  }

  let parsed: AIResponse;

  try {
    parsed = JSON.parse(output) as AIResponse;
  } catch {
    throw new Error(
      `OpenAI returned invalid JSON. Response: ${output}`
    );
  }

  if (!Array.isArray(parsed.interactions)) {
    throw new Error(
      'AI response does not contain a valid interactions array.'
    );
  }

  const rejectedElements: AIInteractionPlan['rejectedElements'] = [];

  for (const element of discovery.elements) {
    if (element.requiresApproval || element.risk !== 'low') {
      rejectedElements.push({
        elementSelector: element.selector,
        accessibleName: element.accessibleName,
        reason: `Excluded because risk is ${element.risk} and approval is ${element.requiresApproval ? 'required' : 'not required'}.`
      });
    }
  }

  const seenSelectors = new Set<string>();

  for (const interaction of parsed.interactions) {
    validateInteraction(interaction, discovery.elements);

    if (seenSelectors.has(interaction.elementSelector)) {
      throw new Error(
        `Duplicate interaction for ${interaction.elementSelector}.`
      );
    }

    seenSelectors.add(interaction.elementSelector);
  }

  return {
    pageUrl: discovery.url,
    pageTitle: discovery.title,
    generatedAt: new Date().toISOString(),
    interactions: parsed.interactions,
    rejectedElements
  };
}