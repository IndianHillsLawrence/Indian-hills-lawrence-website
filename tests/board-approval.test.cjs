const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '..', 'javascripts', 'board-approval.js'), 'utf8')
  .replace(/^import .*;\r?\n/gm, '');

const boardMember = {
  role: 'board',
  memberId: 'board-member-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  title: 'President',
  status: 'active'
};

function setup({ member = boardMember, entries = [], writeError = false } = {}) {
  const elements = {};
  const listeners = {};
  const writes = [];
  let approvalReads = 0;
  for (const id of ['signIn', 'signOut', 'approve', 'boardArea', 'message', 'approvalState', 'approvalList', 'emptyApprovals', 'userEmail', 'memberStatus', 'memberTitle']) {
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
    getDocFromServer: async () => ({ exists: () => Boolean(member), data: () => member }),
    getDocsFromServer: async () => {
      approvalReads += 1;
      return { docs: entries.map(entry => ({ id: entry.id, data: () => entry })) };
    },
    setDoc: async (ref, data) => {
      if (writeError) throw new Error('unavailable');
      writes.push({ ref, data });
      entries.push({ id: ref, ...data, approvedAt: timestamp });
    },
    serverTimestamp: () => 'server timestamp',
    onAuthStateChanged: (instance, callback) => { onAuth = callback; },
    signInWithPopup: async () => {}, signOut: async () => {}, GoogleAuthProvider: class {}
  };
  vm.runInNewContext(script, sandbox);
  return {
    elements, listeners, writes, get approvalReads() { return approvalReads; },
    async changeUser(user) { auth.currentUser = user; await onAuth(user); }
  };
}

const timestamp = { toMillis: () => 1, toDate: () => new Date(0) };
const user = { uid: 'member-id', email: 'member@example.com', emailVerified: true };

test('only an authorized member can reach the approval button', async () => {
  const session = setup({ member: null });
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
  assert.equal(session.elements.memberStatus.textContent, 'Active');
  assert.equal(session.elements.memberTitle.textContent, 'President');
  await session.listeners.approve();
  assert.equal(session.writes.length, 1);
  assert.equal(session.writes[0].ref, boardMember.memberId);
  assert.equal(session.writes[0].data.memberId, boardMember.memberId);
  assert.equal(session.writes[0].data.firstName, boardMember.firstName);
  assert.equal(session.writes[0].data.lastName, boardMember.lastName);
  assert.equal(session.writes[0].data.title, boardMember.title);
  assert.equal(session.writes[0].data.status, boardMember.status);
  assert.equal(session.writes[0].data.email, user.email);
  assert.equal(session.elements.approve.disabled, true);
  assert.match(session.elements.approvalState.textContent, /recorded/);
  assert.match(session.elements.approvalList.children[0].textContent, /Ada Lovelace/);
  assert.match(session.elements.approvalList.children[0].textContent, /President — Active/);
  assert.match(session.elements.approvalList.children[0].textContent, /member@example.com/);
});

test('a second account mapped to the same member cannot submit another approval', async () => {
  const existing = setup({
    entries: [{
      id: boardMember.memberId,
      ...boardMember,
      email: user.email,
      approvedAt: timestamp
    }]
  });
  await existing.changeUser({ ...user, uid: 'alias-account', email: 'alias@example.com' });
  assert.equal(existing.elements.approve.disabled, true);
  assert.equal(existing.writes.length, 0);
});

test('an incomplete board member record cannot reach the approval button', async () => {
  const session = setup({ member: { role: 'board', memberId: 'board-member-1', firstName: 'Ada' } });
  await session.changeUser(user);
  assert.equal(session.elements.approve.hidden, true);
  assert.match(session.elements.message.textContent, /record is incomplete/);
  assert.equal(session.writes.length, 0);
});

test('an inactive board member cannot access or submit approvals', async () => {
  const session = setup({ member: { ...boardMember, status: 'inactive' } });
  await session.changeUser(user);
  assert.equal(session.elements.approve.hidden, true);
  assert.equal(session.elements.memberStatus.textContent, 'Inactive');
  assert.equal(session.elements.memberTitle.textContent, 'President');
  assert.match(session.elements.message.textContent, /membership is inactive/);
  assert.equal(session.approvalReads, 0);
  assert.equal(session.writes.length, 0);
});

test('legacy approval entries without title or status are reported for migration', async () => {
  const session = setup({
    entries: [{
      id: 'legacy-entry',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: user.email,
      approvedAt: timestamp
    }]
  });
  await session.changeUser(user);
  assert.equal(session.elements.approve.hidden, true);
  assert.match(session.elements.message.textContent, /approval record is incomplete/);
  assert.equal(session.writes.length, 0);
});

test('a failed write is not reported as success', async () => {
  const failed = setup({ writeError: true });
  await failed.changeUser(user);
  await failed.listeners.approve();
  assert.match(failed.elements.message.textContent, /could not be confirmed/);
  assert.equal(failed.elements.approve.disabled, true);
});
