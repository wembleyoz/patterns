import { describe, expect, it } from 'vitest';
import { Colleague, Mediator } from '../../src/behavioral/mediator.js';

type DialogEvents = {
  loginToggled: boolean;
  submitted: void;
};

class Checkbox extends Colleague<DialogEvents> {
  checked = false;
  toggle() {
    this.checked = !this.checked;
    this.notify('loginToggled', this.checked);
  }
}
class TextField {
  visible = false;
}
class SubmitButton extends Colleague<DialogEvents> {
  click() {
    this.notify('submitted');
  }
}

describe('Mediator', () => {
  it('coordinates components that do not know each other', () => {
    const dialog = new Mediator<DialogEvents>();
    const rememberMe = new Checkbox(dialog);
    const password = new TextField();
    const submit = new SubmitButton();
    submit.setMediator(dialog);

    const log: unknown[] = [];
    dialog.on('loginToggled', (isLogin, sender) => {
      password.visible = isLogin;
      log.push(sender);
    });
    const off = dialog.on('submitted', () => log.push('submitted'));

    rememberMe.toggle();
    expect(password.visible).toBe(true);
    expect(log[0]).toBe(rememberMe);

    submit.click();
    off();
    submit.click();
    expect(log).toEqual([rememberMe, 'submitted']);
  });
});
