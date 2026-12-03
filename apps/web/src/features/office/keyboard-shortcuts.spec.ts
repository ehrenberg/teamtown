import { afterEach, describe, expect, it } from 'vitest';
import { shortcutAllowed } from './keyboard-shortcuts.ts';

const press = (target: EventTarget, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { code: 'KeyM', bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

describe('shortcutAllowed', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('allows a plain key while nothing is focused', () => {
    expect(shortcutAllowed(press(document.body))).toBe(true);
  });

  it('skips keys aimed at a focused control, such as a button or a text field', () => {
    const button = document.createElement('button');
    const input = document.createElement('input');
    document.body.append(button, input);
    expect(shortcutAllowed(press(button))).toBe(false);
    expect(shortcutAllowed(press(input))).toBe(false);
  });

  it('skips keys another handler already used', () => {
    const event = new KeyboardEvent('keydown', { code: 'KeyM', cancelable: true });
    event.preventDefault();
    document.body.dispatchEvent(event);
    expect(shortcutAllowed(event)).toBe(false);
  });

  it('skips keys while a dialog or popover is open', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);
    expect(shortcutAllowed(press(document.body))).toBe(false);
  });

  it('leaves combinations with modifier keys to the browser', () => {
    expect(shortcutAllowed(press(document.body, { ctrlKey: true }))).toBe(false);
    expect(shortcutAllowed(press(document.body, { altKey: true }))).toBe(false);
    expect(shortcutAllowed(press(document.body, { metaKey: true }))).toBe(false);
  });
});
