import { describe, expect, it } from 'vitest';
import { Creator, FactoryRegistry } from '../../src/creational/factory-method.js';

interface Transport {
  deliver(cargo: string): string;
}
class Truck implements Transport {
  deliver(cargo: string) {
    return `${cargo} by road`;
  }
}
class Ship implements Transport {
  deliver(cargo: string) {
    return `${cargo} by sea`;
  }
}

abstract class Logistics extends Creator<Transport> {
  planDelivery(cargo: string): string {
    return this.create().deliver(cargo);
  }
}
class RoadLogistics extends Logistics {
  protected factoryMethod() {
    return new Truck();
  }
}
class SeaLogistics extends Logistics {
  protected factoryMethod() {
    return new Ship();
  }
}

describe('Factory Method', () => {
  it('lets subclasses decide which product to create', () => {
    expect(new RoadLogistics().planDelivery('apples')).toBe('apples by road');
    expect(new SeaLogistics().planDelivery('cars')).toBe('cars by sea');
  });

  it('creates products by key with arguments', () => {
    const registry = new FactoryRegistry<'truck' | 'ship', Transport, [id: number]>([
      ['truck', () => new Truck()],
    ]).register('ship', () => new Ship());

    expect(registry.create('ship', 1)).toBeInstanceOf(Ship);
    expect(registry.keys()).toEqual(['truck', 'ship']);
    expect(() => registry.register('ship', () => new Ship())).toThrow(/already registered/);
    registry.register('ship', () => new Truck(), { override: true });
    expect(registry.create('ship', 2)).toBeInstanceOf(Truck);
    registry.unregister('truck');
    expect(() => registry.create('truck', 3)).toThrow(/No factory/);
  });
});
