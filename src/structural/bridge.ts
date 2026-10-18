/**
 * Bridge (most): dzieli dużą klasę (lub grupę powiązanych klas) na dwie niezależne
 * hierarchie, *abstrakcję* i *implementację*, połączone kompozycją. Każda strona
 * rozwija się osobno, bez mnożenia podklas (Pilot × Urządzenie zamiast
 * AdvancedTvRemote, AdvancedRadioRemote, …).
 */

/** Strona abstrakcji. Właściwą pracę deleguje do `implementation`. */
export abstract class Abstraction<Implementation> {
  protected implementation: Implementation;

  constructor(implementation: Implementation) {
    this.implementation = implementation;
  }

  /** Implementację można wymienić w trakcie działania. To główna przewaga nad dziedziczeniem. */
  setImplementation(implementation: Implementation): void {
    this.implementation = implementation;
  }

  getImplementation(): Implementation {
    return this.implementation;
  }
}
