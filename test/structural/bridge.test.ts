import { describe, expect, it } from 'vitest';
import { Abstraction } from '../../src/structural/bridge.js';

interface Device {
  readonly name: string;
  volume: number;
  enabled: boolean;
}
const tv = (): Device => ({ name: 'tv', volume: 30, enabled: false });
const radio = (): Device => ({ name: 'radio', volume: 10, enabled: false });

class Remote extends Abstraction<Device> {
  togglePower() {
    this.implementation.enabled = !this.implementation.enabled;
  }
  volumeUp() {
    this.implementation.volume = Math.min(100, this.implementation.volume + 10);
  }
}
class AdvancedRemote extends Remote {
  mute() {
    this.implementation.volume = 0;
  }
}

describe('Bridge', () => {
  it('combines any abstraction with any implementation', () => {
    const remote = new AdvancedRemote(tv());
    remote.togglePower();
    remote.volumeUp();
    expect(remote.getImplementation()).toEqual({ name: 'tv', volume: 40, enabled: true });

    const r = radio();
    remote.setImplementation(r);
    remote.mute();
    expect(r.volume).toBe(0);
  });
});
