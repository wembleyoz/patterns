import { describe, expect, it } from 'vitest';
import { State, StateContext, StateMachine, createStateMachine } from '../../src/behavioral/state.js';

// classic: an audio player whose buttons behave differently per state
abstract class PlayerState extends State<AudioPlayer> {
  abstract clickPlay(): void;
  abstract clickLock(): void;
}
class ReadyState extends PlayerState {
  clickPlay() {
    this.context.log.push('start playback');
    this.context.transitionTo(new PlayingState());
  }
  clickLock() {
    this.context.transitionTo(new LockedState());
  }
}
class PlayingState extends PlayerState {
  override onEnter() {
    this.context.log.push('enter playing');
  }
  clickPlay() {
    this.context.log.push('pause');
    this.context.transitionTo(new ReadyState());
  }
  clickLock() {
    this.context.transitionTo(new LockedState());
  }
}
class LockedState extends PlayerState {
  clickPlay() {
    this.context.log.push('locked');
  }
  clickLock() {
    this.context.transitionTo(new ReadyState());
  }
}
class AudioPlayer extends StateContext<PlayerState> {
  log: string[] = [];
  constructor() {
    super(new ReadyState());
  }
  play() {
    this.state.clickPlay();
  }
  lock() {
    this.state.clickLock();
  }
}

describe('State', () => {
  it('delegates behaviour to the current state object', () => {
    const player = new AudioPlayer();
    player.play();
    player.lock();
    player.play();
    player.lock();
    player.play();
    player.play();
    expect(player.state).toBeInstanceOf(ReadyState);
    expect(player.log).toEqual(['start playback', 'enter playing', 'locked', 'start playback', 'enter playing', 'pause']);
  });

  it('runs a declarative state machine with guards and actions', () => {
    type Doc = 'draft' | 'moderation' | 'published';
    type Ev = 'SUBMIT' | 'APPROVE' | 'REJECT';
    const doc = createStateMachine<Doc, Ev, { isAdmin: boolean; reviews: number }>({
      initial: 'draft',
      context: { isAdmin: false, reviews: 0 },
      states: {
        draft: {
          on: {
            SUBMIT: [
              { target: 'published', guard: (ctx) => ctx.isAdmin },
              { target: 'moderation' },
            ],
          },
        },
        moderation: {
          on: { APPROVE: { target: 'published', action: (ctx) => ctx.reviews++ }, REJECT: 'draft' },
        },
        published: {},
      },
    });

    const transitions: string[] = [];
    doc.subscribe((to, from, event) => transitions.push(`${from} -${event}-> ${to}`));

    expect(doc.can('APPROVE')).toBe(false);
    expect(doc.send('APPROVE')).toBe(false);
    expect(doc.events()).toEqual(['SUBMIT']);
    doc.send('SUBMIT');
    expect(doc.state).toBe('moderation');
    doc.send('APPROVE');
    expect(doc.matches('published')).toBe(true);
    expect(doc.context.reviews).toBe(1);
    expect(transitions).toEqual(['draft -SUBMIT-> moderation', 'moderation -APPROVE-> published']);
  });

  it('calls onEnter/onExit and rejects unknown initial states', () => {
    const log: string[] = [];
    const light = new StateMachine<'on' | 'off', 'TOGGLE'>({
      initial: 'off',
      states: {
        off: { on: { TOGGLE: 'on' }, onExit: () => log.push('exit off') },
        on: { on: { TOGGLE: 'off' }, onEnter: () => log.push('enter on') },
      },
    });
    light.send('TOGGLE');
    expect(log).toEqual(['exit off', 'enter on']);
    expect(() => new StateMachine({ initial: 'x' as 'on', states: { on: {} } })).toThrow(/Unknown initial/);
  });
});
