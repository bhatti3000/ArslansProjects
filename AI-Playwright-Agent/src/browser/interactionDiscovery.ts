
import type { Page } from '@playwright/test';

export interface DiscoveredInteraction {
  tagName: string;
  type: string;
  selector: string;
  accessibleName: string;
  text: string;
  placeholder?: string;
  name?: string;
  inputValue?: string;
  href?: string;
  options?: string[];
  visible: boolean;
  enabled: boolean;
  availableActions: string[];
  risk: 'low' | 'medium' | 'high';
  requiresApproval: boolean;
}

export interface InteractionDiscoveryResult {
  url: string;
  title: string;
  discoveredAt: string;
  totalElements: number;
  elements: DiscoveredInteraction[];
}

export async function discoverInteractions(
  page: Page
): Promise<InteractionDiscoveryResult> {
  const result = await page.evaluate(() => {
    const selector = [
      'button',
      'input',
      'textarea',
      'select',
      'a[href]',
      '[role="button"]',
      '[role="link"]',
      '[role="checkbox"]',
      '[role="radio"]',
      '[role="combobox"]',
      '[role="switch"]'
    ].join(',');

    const elements = Array.from(
      document.querySelectorAll(selector)
    );

    return elements.map(element => {
      const htmlElement = element as HTMLElement;
      const tagName = element.tagName.toLowerCase();

      const input = element instanceof HTMLInputElement
        ? element
        : null;

      const select = element instanceof HTMLSelectElement
        ? element
        : null;

      const textarea = element instanceof HTMLTextAreaElement
        ? element
        : null;

      const role = element.getAttribute('role') ?? '';
      const type = input?.type ?? (role || tagName);

      const labelText =
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement ||
        element instanceof HTMLSelectElement
          ? Array.from(element.labels ?? [])
              .map(label => label.innerText.trim())
              .filter(Boolean)
              .join(' ')
          : '';

      const accessibleName =
        element.getAttribute('aria-label') ||
        element.getAttribute('title') ||
        labelText ||
        htmlElement.innerText?.trim() ||
        input?.value ||
        '';

      // Generate a unique CSS selector without a named helper function.
      let generatedSelector = '';

      const id = element.getAttribute('id');

      if (id) {
        const candidate = `#${CSS.escape(id)}`;

        if (document.querySelectorAll(candidate).length === 1) {
          generatedSelector = candidate;
        }
      }

      if (!generatedSelector) {
        const testId = element.getAttribute('data-testid');

        if (testId) {
          const candidate =
            `[data-testid="${CSS.escape(testId)}"]`;

          if (document.querySelectorAll(candidate).length === 1) {
            generatedSelector = candidate;
          }
        }
      }

      if (!generatedSelector) {
        const name = element.getAttribute('name');

        if (name) {
          const candidate =
            `${tagName}[name="${CSS.escape(name)}"]`;

          if (document.querySelectorAll(candidate).length === 1) {
            generatedSelector = candidate;
          }
        }
      }

      if (!generatedSelector) {
        const ariaLabel = element.getAttribute('aria-label');

        if (ariaLabel) {
          const candidate =
            `${tagName}[aria-label="${CSS.escape(ariaLabel)}"]`;

          if (document.querySelectorAll(candidate).length === 1) {
            generatedSelector = candidate;
          }
        }
      }

      if (!generatedSelector) {
        const path: string[] = [];
        let current: Element | null = element;

        while (current && current !== document.body) {
          const currentTag = current.tagName.toLowerCase();
		  const parent: Element | null = current.parentElement;

		  if (!parent) {
		    path.unshift(currentTag);
		    break;
		  }

		  const siblings: Element[] = Array.from(parent.children).filter(
		    (child: Element) => child.tagName === current!.tagName
		  );

          const position = siblings.indexOf(current) + 1;

          path.unshift(
            `${currentTag}:nth-of-type(${position})`
          );

          current = parent;
        }

        generatedSelector = `body > ${path.join(' > ')}`;
      }

      const visibleStyle = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();

      const visible =
        visibleStyle.display !== 'none' &&
        visibleStyle.visibility !== 'hidden' &&
        Number(visibleStyle.opacity) > 0 &&
        rect.width > 0 &&
        rect.height > 0;

      const enabled =
        !(
          'disabled' in element &&
          Boolean((element as HTMLButtonElement).disabled)
        ) &&
        element.getAttribute('aria-disabled') !== 'true';

      const availableActions: string[] = [];

      let risk: 'low' | 'medium' | 'high' = 'low';
      let requiresApproval = false;

      if (
        input &&
        [
          'text',
          'email',
          'search',
          'tel',
          'url',
          'password',
          'number'
        ].includes(input.type)
      ) {
        availableActions.push('fill', 'clear');
      } else if (textarea) {
        availableActions.push('fill', 'clear');
      } else if (select) {
        availableActions.push('selectOption');
      } else if (
        input?.type === 'checkbox' ||
        role === 'checkbox'
      ) {
        availableActions.push('check', 'uncheck');
      } else if (
        input?.type === 'radio' ||
        role === 'radio'
      ) {
        availableActions.push('check');
      }

      const isSubmit =
        input?.type === 'submit' ||
        input?.type === 'image' ||
        (
          element instanceof HTMLButtonElement &&
          element.type === 'submit'
        );

      const isButton =
        tagName === 'button' ||
        input?.type === 'button' ||
        input?.type === 'submit' ||
        role === 'button';

      const isLink =
        tagName === 'a' ||
        role === 'link';

      if (isButton || isLink) {
        availableActions.push('click');
        requiresApproval = true;
        risk = isSubmit ? 'high' : 'medium';
      }

      if (element.closest('form') && isSubmit) {
        risk = 'high';
        requiresApproval = true;
      }

      return {
        tagName,
        type,
        selector: generatedSelector,
        accessibleName,
        text: htmlElement.innerText?.trim() ?? '',
        placeholder:
          input?.placeholder ||
          textarea?.placeholder ||
          undefined,
        name: element.getAttribute('name') || undefined,
        inputValue:
          input && !['password', 'hidden'].includes(input.type)
            ? input.value
            : undefined,
        href:
          element instanceof HTMLAnchorElement
            ? element.href
            : undefined,
        options: select
          ? Array.from(select.options).map(
              option => option.text.trim()
            )
          : undefined,
        visible,
        enabled,
        availableActions,
        risk,
        requiresApproval
      };
    });
  });

  return {
    url: page.url(),
    title: await page.title(),
    discoveredAt: new Date().toISOString(),
    totalElements: result.length,
    elements: result
  };
}
