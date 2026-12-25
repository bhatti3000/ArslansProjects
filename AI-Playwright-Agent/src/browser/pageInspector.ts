
import type { Page } from '@playwright/test';

export interface InspectedElement {
  tagName: string;
  type: string;
  role: string;
  accessibleName: string;
  text?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  href?: string;
  required: boolean;
  disabled: boolean;
  checked?: boolean;
}

export interface PageInspection {
  url: string;
  title: string;
  elements: InspectedElement[];
  totalElements: number;
}

export class PageInspector {

  async inspect(page: Page): Promise<PageInspection> {

    const elements = await page.locator(
      'button, input, textarea, select, a, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="combobox"], [role="tab"]'
    ).evaluateAll((nodes) => {

      return nodes.flatMap((node) => {

        const element = node as HTMLElement;
        const style = window.getComputedStyle(element);

        // Ignore hidden elements
        const visible =
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          element.getClientRects().length > 0;

        if (!visible) {
          return [];
        }

        // Identify HTML element types
        const input =
          element instanceof HTMLInputElement ? element : null;

        const select =
          element instanceof HTMLSelectElement ? element : null;

        const textarea =
          element instanceof HTMLTextAreaElement ? element : null;

        const tagName = element.tagName.toLowerCase();

        // Extract visible text
        const text = (
          element.innerText || element.textContent || ''
        ).trim().replace(/\s+/g, ' ').slice(0, 120);

        // Extract associated labels
        const labels = input?.labels
          ? Array.from(input.labels)
              .map(label => label.innerText.trim())
              .filter(Boolean)
              .join(' ')
          : '';

        // Identify button value
        const buttonValue =
          input && ['button', 'submit', 'reset'].includes(input.type)
            ? input.value
            : '';

        // Identify element type
        const type = input?.type || tagName;

        // Identify accessible role
        const role =
          element.getAttribute('role') ||
          (
            tagName === 'button' ||
            (tagName === 'input' && input?.type === 'submit') ||
            (tagName === 'input' && input?.type === 'button')
              ? 'button'
              : tagName === 'a'
                ? 'link'
                : tagName === 'select'
                  ? 'combobox'
                  : tagName === 'textarea'
                    ? 'textbox'
                    : tagName === 'input' &&
                      ['text', 'email', 'password', 'search', 'number'].includes(type)
                      ? 'textbox'
                      : tagName === 'input' && type === 'checkbox'
                        ? 'checkbox'
                        : tagName === 'input' && type === 'radio'
                          ? 'radio'
                          : 'other'
          );

        // Identify accessible name
        const accessibleName =
          element.getAttribute('aria-label') ||
          labels ||
          element.getAttribute('title') ||
          buttonValue ||
          text ||
          input?.placeholder ||
          select?.name ||
          textarea?.name ||
          element.getAttribute('name') ||
          element.id ||
          '';

        return [{
          tagName,
          type,
          role,
          accessibleName,
          text: text || undefined,
          id: element.id || undefined,
          name: element.getAttribute('name') || undefined,
          placeholder:
            input?.placeholder ||
            textarea?.placeholder ||
            undefined,
          href: element instanceof HTMLAnchorElement
            ? element.href
            : undefined,
          required: Boolean(
            input?.required ||
            select?.required ||
            textarea?.required
          ),
          disabled: Boolean(
            input?.disabled ||
            select?.disabled ||
            textarea?.disabled ||
            element.getAttribute('aria-disabled') === 'true'
          ),
          checked: input &&
            ['checkbox', 'radio'].includes(input.type)
              ? input.checked
              : undefined
        }];
      });
    });

    return {
      url: page.url(),
      title: await page.title(),
      elements,
      totalElements: elements.length
    };
  }
}
