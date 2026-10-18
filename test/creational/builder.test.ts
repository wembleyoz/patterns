import { describe, expect, it } from 'vitest';
import { Director, ObjectBuilder } from '../../src/creational/builder.js';

interface Car {
  seats: number;
  engine: 'sport' | 'electric';
  tripComputer: boolean;
  gps: boolean;
}

const carBuilder = () =>
  new ObjectBuilder<Car>({
    defaults: { tripComputer: false, gps: false },
    required: ['seats', 'engine'],
    validate: (car) => {
      if (car.seats < 1) throw new Error('A car needs at least one seat');
    },
  });

describe('Builder', () => {
  it('builds step by step with defaults', () => {
    const car = carBuilder().set('seats', 2).set('engine', 'sport').set('gps', true).build();
    expect(car).toEqual({ seats: 2, engine: 'sport', tripComputer: false, gps: true });
  });

  it('enforces required fields and validation', () => {
    expect(() => carBuilder().set('seats', 2).build()).toThrow('Missing required field(s): engine');
    expect(() => carBuilder().merge({ seats: 0, engine: 'electric' }).build()).toThrow(/at least one seat/);
  });

  it('runs reusable recipes through a director', () => {
    const director = new Director(carBuilder());
    const sportsCar = director.make((b) => b.set('seats', 2).set('engine', 'sport').set('tripComputer', true));
    const cityCar = director.make((b) => b.merge({ seats: 4, engine: 'electric' }));

    expect(sportsCar).toEqual({ seats: 2, engine: 'sport', tripComputer: true, gps: false });
    expect(cityCar).toEqual({ seats: 4, engine: 'electric', tripComputer: false, gps: false });
  });
});
