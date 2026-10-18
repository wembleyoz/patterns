import { describe, expect, it } from 'vitest';
import { Facade, createFacade } from '../../src/structural/facade.js';

const codecs = {
  detect: (file: string) => file.split('.').pop()!,
  decode: (file: string, codec: string) => `raw(${file}:${codec})`,
};
const mixer = { fix: (raw: string) => `fixed(${raw})` };
const encoder = { encode: (raw: string, format: string) => `${format}<${raw}>` };

describe('Facade', () => {
  it('hides a subsystem behind task-level operations', () => {
    const converter = createFacade(
      { codecs, mixer, encoder },
      {
        convert: (s, file: string, format: 'mp4' | 'ogg') =>
          s.encoder.encode(s.mixer.fix(s.codecs.decode(file, s.codecs.detect(file))), format),
      },
    );
    expect(converter.convert('cat.ogg', 'mp4')).toBe('mp4<fixed(raw(cat.ogg:ogg))>');
    expect(Object.isFrozen(converter)).toBe(true);
  });

  it('supports class-style facades', () => {
    class VideoConverter extends Facade<{ mixer: typeof mixer }> {
      clean(raw: string) {
        return this.subsystems.mixer.fix(raw);
      }
    }
    expect(new VideoConverter({ mixer }).clean('x')).toBe('fixed(x)');
  });
});
