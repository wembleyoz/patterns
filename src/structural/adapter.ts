/**
 * Adapter: let objects with incompatible interfaces work together by wrapping
 * one of them in a translator that exposes the interface the client expects.
 */

/** Base for class-style adapters: `class XmlToJson extends Adapter<XmlApi> implements JsonApi`. */
export abstract class Adapter<Adaptee> {
  protected readonly adaptee: Adaptee;

  constructor(adaptee: Adaptee) {
    this.adaptee = adaptee;
  }
}

/** Each member of `Target` computed from the adaptee; methods are `(adaptee) => (...args) => …`. */
export type AdapterMapping<Adaptee, Target> = { readonly [K in keyof Target]: (adaptee: Adaptee) => Target[K] };

/**
 * Object adapter without a class. Members are live getters, so the adapter always
 * reflects the adaptee's current state.
 */
export function adaptObject<Adaptee, Target extends object>(
  adaptee: Adaptee,
  mapping: AdapterMapping<Adaptee, Target>,
): Target {
  const target = {} as Target;
  for (const key of Reflect.ownKeys(mapping) as (keyof Target)[]) {
    Object.defineProperty(target, key, {
      enumerable: true,
      get: () => mapping[key](adaptee),
    });
  }
  return target;
}

/**
 * Function adapter: converts the caller's arguments into the ones `fn` expects and
 * converts `fn`'s result back. Use to plug a third-party function into your API.
 */
export function adaptFunction<FromArgs extends unknown[], FromResult, ToArgs extends unknown[], ToResult>(
  fn: (...args: FromArgs) => FromResult,
  adapt: {
    args: (...args: ToArgs) => FromArgs;
    result: (result: FromResult) => ToResult;
  },
): (...args: ToArgs) => ToResult {
  return (...args) => adapt.result(fn(...adapt.args(...args)));
}
