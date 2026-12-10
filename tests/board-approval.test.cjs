const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '..', 'javascripts', 'board-approval.js'), 'utf8')
  .replace(/^import .*;\r?\n/gm, '');

function setup({ member = true, entries = [], writeError = false } = {}) {
  const elements = {};
  const listeners = {};
  const writes = [];
  for (const id of ['signIn', 'signOut', 'approve', 'boardArea', 'message', 'approvalState', 'approvalList', 'emptyApprovals', 'userEmail']) {
    elements[id] = {
      hidden: false, disabled: false, textContent: '', children: [],
      classList: { toggle() {} },
      replaceChildren() { this.children = []; },
      appendChild(child) { this.children.push(child); },
      addEventListener(type, handler) { listeners[id] = handler; }
    };
  }
  const auth = { currentUser: null };
  let onAuth;
  const sandbox = {
    document: { getElementById: id => elements[id], createElement: () => ({ textContent: '' }) },
    console: { error() {} },
    initializeApp: () => ({}), getAuth: () => auth, getFirestore: () => ({}),
    collection: () => ({}), doc: (...args) => args.at(-1),
    getDocFromServer: async () => ({ exists: () => member }),
    getDocsFromServer: async () => ({ docs: entries.map(entry => ({ id: entry.id, data: () => entry })) }),
    setDoc: async (ref, data) => {
      if (writeError) throw new Error('unavailable');
      writes.push({ ref, data });
      entries.push({ id: ref, email: data.email, approvedAt: timestamp });
    },
    serverTimestamp: () => 'server timestamp',
    onAuthStateChanged: (instance, callback) => { onAuth = callback; },
    signInWithPopup: async () => {}, signOut: async () => {}, GoogleAuthProvider: class {}
  };
  vm.runInNewContext(script, sandbox);
  return {
    elements, listeners, writes,
    async changeUser(user) { auth.currentUser = user; await onAuth(user); }
  };
}

const timestamp = { toMillis: () => 1, toDate: () => new Date(0) };
const user = { uid: 'member-id', email: 'member@example.com', emailVerified: true };

test('only an authorized member can reach the approval button', async () => {
  const session = setup({ member: false });
  await session.changeUser(null);
  assert.equal(session.elements.signIn.disabled, false);
  await session.changeUser(user);
  assert.equal(session.elements.approve.hidden, true);
  assert.match(session.elements.message.textContent, /not authorized/);
  assert.equal(session.writes.length, 0);
});

test('an authorized member can record an approval and see it as recorded', async () => {
  const session = setup();
  await session.changeUser(user);
  assert.equal(session.elements.approve.disabled, false);
  await session.listeners.approve();
  assert.equal(session.writes.length, 1);
  assert.equal(session.writes[0].ref, user.uid);
  assert.equal(session.writes[0].data.email, user.email);
  assert.equal(session.elements.approve.disabled, true);
  assert.match(session.elements.approvalState.textContent, /recorded/);
  assert.match(session.elements.approvalList.children[0].textContent, /member@example.com/);
});

test('an existing approval cannot be submitted again and a failed write is not reported as success', async () => {
  const existing = setup({ entries: [{ id: user.uid, email: user.email, approvedAt: timestamp }] });
  await existing.changeUser(user);
  assert.equal(existing.elements.approve.disabled, true);
  const failed = setup({ writeError: true });
  await failed.changeUser(user);
  await failed.listeners.approve();
  assert.match(failed.elements.message.textContent, /could not be confirmed/);
  assert.equal(failed.elements.approve.disabled, true);
});
