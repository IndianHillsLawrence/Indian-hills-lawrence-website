const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '..', 'javascripts', 'text-disclosures.js'), 'utf8');

class Element {
  constructor(details, interactive = false) {
    this.details = details;
    this.interactive = interactive;
  }
  closest(selector) {
    return selector === 'details' ? this.details : (this.interactive ? this : null);
  }
}

function setup(isCollapsed = true) {
  let click;
  const document = { addEventListener: (type, handler) => { if (type === 'click') click = handler; } };
  const window = { getSelection: () => ({ isCollapsed }) };
  vm.runInNewContext(script, { document, window, Element });
  return (target, defaultPrevented = false) => click({ target, defaultPrevented });
}

function disclosure(open, closeButtonOnly = false) {
  return { open, hasAttribute: (name) => name === 'data-close-button-only' && closeButtonOnly };
}

test('clicking expanded content closes its disclosure', () => {
  const details = disclosure(true);
  setup()(new Element(details));
  assert.equal(details.open, false);
});

test('controls, selected text, and prevented clicks leave disclosures open', () => {
  const details = disclosure(true);
  setup()(new Element(details, true));
  setup(false)(new Element(details));
  setup()(new Element(details), true);
  assert.equal(details.open, true);
});

test('unrelated clicks do not open closed disclosures', () => {
  const details = disclosure(false);
  const click = setup();
  click(new Element(details));
  click(new Element(null));
  click({});
  assert.equal(details.open, false);
});

test('disclosures marked for a close button remain open when content is clicked', () => {
  const details = disclosure(true, true);
  setup()(new Element(details));
  assert.equal(details.open, true);
});
