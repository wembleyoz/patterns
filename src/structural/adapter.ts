/**
 * Adapter: pozwala współpracować obiektom o niezgodnych interfejsach. Jeden z nich
 * opakowujemy w „tłumacza”, który wystawia interfejs oczekiwany przez klienta.
 */

/** Baza adapterów klasowych: `class XmlToJson extends Adapter<XmlApi> implements JsonApi`. */
export abstract class Adapter<Adaptee> {
  protected readonly adaptee: Adaptee;

  constructor(adaptee: Adaptee) {
    this.adaptee = adaptee;
  }
}

/** Każde pole `Target` wyliczane z obiektu adaptowanego. Metody mają postać `(adaptee) => (...args) => …`. */
export type AdapterMapping<Adaptee, Target> = { readonly [K in keyof Target]: (adaptee: Adaptee) => Target[K] };

/**
 * Adapter obiektu bez klasy. Pola są getterami liczonymi na bieżąco, więc adapter
 * zawsze odzwierciedla aktualny stan obiektu adaptowanego.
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
 * Adapter funkcji: zamienia argumenty wywołującego na te, których oczekuje `fn`,
 * a wynik `fn` z powrotem. Przydaje się do włączenia obcej funkcji do własnego API.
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
