/**
 * Bridge: split a large class (or a set of closely related classes) into two
 * independent hierarchies, *abstraction* and *implementation*, connected by
 * composition. Each side can then grow without multiplying subclasses
 * (e.g. Remote × Device instead of AdvancedTvRemote, AdvancedRadioRemote, …).
 */

/** Abstraction side of the bridge; it delegates the real work to `implementation`. */
export abstract class Abstraction<Implementation> {
  protected implementation: Implementation;

  constructor(implementation: Implementation) {
    this.implementation = implementation;
  }

  /** Implementations can be swapped at runtime, which is the main advantage over inheritance. */
  setImplementation(implementation: Implementation): void {
    this.implementation = implementation;
  }

  getImplementation(): Implementation {
    return this.implementation;
  }
}
