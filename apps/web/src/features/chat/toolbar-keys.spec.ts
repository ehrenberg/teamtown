import { describe, expect, it } from 'vitest';
import { syncToolbar, toolbarTarget } from './toolbar-keys.ts';

describe('toolbarTarget', () => {
  it('moves along the toolbar with the arrow keys, wrapping at the ends', () => {
    expect(toolbarTarget('ArrowRight', 0, 4)).toBe(1);
    expect(toolbarTarget('ArrowRight', 3, 4)).toBe(0);
    expect(toolbarTarget('ArrowLeft', 0, 4)).toBe(3);
    expect(toolbarTarget('ArrowLeft', 2, 4)).toBe(1);
  });

  it('jumps to the first and last action with Home and End', () => {
    expect(toolbarTarget('Home', 2, 4)).toBe(0);
    expect(toolbarTarget('End', 0, 4)).toBe(3);
  });

  it('leaves other keys and empty toolbars alone', () => {
    expect(toolbarTarget('Enter', 1, 4)).toBeNull();
    expect(toolbarTarget('ArrowDown', 1, 4)).toBeNull();
    expect(toolbarTarget('ArrowRight', 0, 0)).toBeNull();
  });
});

describe('syncToolbar', () => {
  const toolbar = (count: number) => {
    const element = document.createElement('div');
    for (let index = 0; index < count; index += 1) element.append(document.createElement('button'));
    return element;
  };
  const buttons = (element: HTMLElement) => [...element.querySelectorAll('button')];

  it('puts only the first action in the tab order', () => {
    const element = toolbar(3);

    syncToolbar(element);

    expect(buttons(element).map((button) => button.tabIndex)).toEqual([0, -1, -1]);
  });

  it('keeps the action last moved to', () => {
    const element = toolbar(3);
    syncToolbar(element);
    for (const [index, button] of buttons(element).entries()) button.tabIndex = index === 2 ? 0 : -1;

    syncToolbar(element);

    expect(buttons(element).map((button) => button.tabIndex)).toEqual([-1, -1, 0]);
  });
});
