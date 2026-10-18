import { describe, expect, it } from 'vitest';
import { FactoryProvider, defineFactory } from '../../src/creational/abstract-factory.js';

interface Button {
  render(): string;
}
interface Checkbox {
  render(): string;
}
type Gui = { button: Button; checkbox: Checkbox };

const provider = new FactoryProvider<'windows' | 'mac', Gui>({
  windows: {
    button: () => ({ render: () => '[Win Button]' }),
    checkbox: () => ({ render: () => '[Win Checkbox]' }),
  },
  mac: {
    button: () => ({ render: () => '(Mac Button)' }),
    checkbox: () => ({ render: () => '(Mac Checkbox)' }),
  },
});

function renderDialog(os: 'windows' | 'mac') {
  const ui = provider.get(os);
  return [ui.create('button').render(), ui.create('checkbox').render()];
}

describe('Abstract Factory', () => {
  it('produces matching products from one family', () => {
    expect(renderDialog('mac')).toEqual(['(Mac Button)', '(Mac Checkbox)']);
    expect(renderDialog('windows')).toEqual(['[Win Button]', '[Win Checkbox]']);
  });

  it('exposes variants and reuses factories', () => {
    expect(provider.variants()).toEqual(['windows', 'mac']);
    expect(provider.get('mac')).toBe(provider.get('mac'));
    expect(() => provider.get('linux' as 'mac')).toThrow(/Unknown product family/);
  });

  it('builds a single family with defineFactory', () => {
    const factory = defineFactory<{ id: number }>({ id: () => 42 });
    expect(factory.create('id')).toBe(42);
  });
});
