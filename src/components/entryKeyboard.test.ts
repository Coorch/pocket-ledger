import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { handleEntryKey } from './entryKeyboard';

class Target {
  constructor(readonly tag: string, readonly isContentEditable = false) {}
  closest(selector: string) { return selector.split(', ').includes(this.tag) ? this : null; }
}
beforeEach(() => vi.stubGlobal('HTMLElement', Target));
afterEach(() => vi.unstubAllGlobals());

function press(key: string, target: Target, flags = {}) {
  const actions = { save: vi.fn(), append: vi.fn(), close: vi.fn() };
  const preventDefault = vi.fn();
  handleEntryKey({ key, target, preventDefault, ...flags } as unknown as KeyboardEvent, actions);
  return { ...actions, preventDefault };
}
it.each([new Target('input'), new Target('textarea'), new Target('select'), new Target('span', true)])(
  '表单内保留原生输入，Escape 关闭弹窗', target => {
    for (const key of ['2', '+', '-', '.', 'Backspace', 'Enter']) {
      const result = press(key, target);
      expect(result.append).not.toHaveBeenCalled();
      expect(result.save).not.toHaveBeenCalled();
      expect(result.preventDefault).not.toHaveBeenCalled();
    }
    expect(press('Escape', target).close).toHaveBeenCalledOnce();
  }
);
it('物理键盘与触屏键盘共享操作，跳过输入法、系统快捷键和长按提交', () => {
  const target = new Target('div');
  expect(press('Backspace', target).append).toHaveBeenCalledWith('⌫');
  expect(press('=', target).append).toHaveBeenCalledWith('=');
  expect(press('Enter', target).save).toHaveBeenCalledOnce();
  for (const flags of [{ isComposing: true }, { repeat: true }, { metaKey: true }]) {
    expect(press('Enter', target, flags).save).not.toHaveBeenCalled();
  }
});
