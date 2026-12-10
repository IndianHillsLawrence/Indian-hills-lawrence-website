import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { collection, doc, getDocFromServer, getDocsFromServer, getFirestore, serverTimestamp, setDoc } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyBhNfc_t8UkXStggilD6fpXOG7EHPXMqCk',
  authDomain: 'project-c768e080-527f-43e3-92e.firebaseapp.com',
  projectId: 'project-c768e080-527f-43e3-92e',
  appId: '1:627697798299:web:112c99fb3a99042dd48a3e'
});
const auth = getAuth(app);
const db = getFirestore(app);
const approvals = collection(db, 'boardApprovals', 'records-retention-a57343c2', 'entries');
const signInButton = document.getElementById('signIn');
const signOutButton = document.getElementById('signOut');
const approveButton = document.getElementById('approve');
const boardArea = document.getElementById('boardArea');
const message = document.getElementById('message');
const approvalState = document.getElementById('approvalState');
const approvalList = document.getElementById('approvalList');
const emptyApprovals = document.getElementById('emptyApprovals');
let authorizedUser = null;
let authorizedMember = null;

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('error', isError);
  message.hidden = !text;
}

function resetBoard() {
  authorizedUser = null;
  authorizedMember = null;
  boardArea.hidden = true;
  approveButton.disabled = true;
  approvalList.replaceChildren();
  approvalState.textContent = '';
  document.getElementById('memberStatus').textContent = '';
  document.getElementById('memberTitle').textContent = '';
  emptyApprovals.hidden = true;
}

async function loadApprovals(user, member) {
  const snapshot = await getDocsFromServer(approvals);
  if (auth.currentUser !== user || authorizedUser !== user || authorizedMember !== member) return;
  const entries = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  if (entries.some(entry =>
    typeof entry.firstName !== 'string'
    || !entry.firstName.trim()
    || typeof entry.lastName !== 'string'
    || !entry.lastName.trim()
    || typeof entry.title !== 'string'
    || !entry.title.trim()
    || !['active', 'inactive'].includes(entry.status)
    || typeof entry.email !== 'string'
    || !entry.email.trim()
    || !entry.approvedAt
    || typeof entry.approvedAt.toMillis !== 'function'
    || typeof entry.approvedAt.toDate !== 'function'
  )) {
    throw new Error('An existing approval record is incomplete. Contact the association to review stored approvals.');
  }
  entries.sort((a, b) => b.approvedAt.toMillis() - a.approvedAt.toMillis());
  approvalList.replaceChildren();
  for (const entry of entries) {
    const item = document.createElement('li');
    const status = entry.status === 'active' ? 'Active' : 'Inactive';
    item.textContent = `${entry.firstName} ${entry.lastName} — ${entry.title} — ${status} — ${entry.email} — ${entry.approvedAt.toDate().toLocaleString()}`;
    approvalList.appendChild(item);
  }
  emptyApprovals.hidden = entries.length !== 0;
  const ownApproval = entries.find(entry => entry.id === member.memberId);
  approvalState.textContent = ownApproval ? 'Your approval has been recorded.' : 'You have not yet approved this version.';
  approveButton.disabled = Boolean(ownApproval);
}

onAuthStateChanged(auth, async user => {
  resetBoard();
  signInButton.hidden = Boolean(user);
  signInButton.disabled = true;
  if (!user) {
    showMessage('');
    signInButton.disabled = false;
    return;
  }
  boardArea.hidden = false;
  approveButton.hidden = true;
  showMessage('Checking board access...');
  try {
    if (!user.email || !user.emailVerified) throw new Error('A verified Google email address is required.');
    const membership = await getDocFromServer(doc(db, 'boardMembers', user.email));
    if (auth.currentUser !== user) return;
    if (!membership.exists()) throw new Error('This account is not authorized. Contact the association to request board access.');
    const member = membership.data();
    if (
      member.role !== 'board'
      || typeof member.memberId !== 'string'
      || !member.memberId.trim()
      || typeof member.firstName !== 'string'
      || !member.firstName.trim()
      || typeof member.lastName !== 'string'
      || !member.lastName.trim()
      || typeof member.title !== 'string'
      || !member.title.trim()
      || !['active', 'inactive'].includes(member.status)
    ) {
      throw new Error('This board member record is incomplete. Contact the association to update your access.');
    }
    document.getElementById('memberStatus').textContent = member.status === 'active' ? 'Active' : 'Inactive';
    document.getElementById('memberTitle').textContent = member.title;
    if (member.status !== 'active') {
      throw new Error('This board membership is inactive. Contact the association to request access.');
    }
    document.getElementById('userEmail').textContent = `${member.firstName} ${member.lastName} (${user.email})`;
    authorizedUser = user;
    authorizedMember = member;
    await loadApprovals(user, member);
    if (auth.currentUser !== user) return;
    approveButton.hidden = false;
    showMessage('');
  } catch (error) {
    if (auth.currentUser !== user) return;
    console.error('Unable to load board approvals:', error);
    showMessage(error.message === 'This account is not authorized. Contact the association to request board access.'
      || error.message === 'A verified Google email address is required.'
      || error.message === 'This board membership is inactive. Contact the association to request access.'
      || error.message === 'This board member record is incomplete. Contact the association to update your access.'
      || error.message === 'An existing approval record is incomplete. Contact the association to review stored approvals.'
      ? error.message
      : 'Unable to verify access or load approvals. Please try again later.', true);
  }
});

signInButton.addEventListener('click', async () => {
  signInButton.disabled = true;
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    console.error('Google sign-in failed:', error);
    showMessage('Sign-in was not completed. Please try again.', true);
    signInButton.disabled = false;
  }
});

signOutButton.addEventListener('click', async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Sign-out failed:', error);
    showMessage('Unable to sign out. Please try again.', true);
  }
});

approveButton.addEventListener('click', async () => {
  const user = authorizedUser;
  const member = authorizedMember;
  if (!user || !member || auth.currentUser !== user) {
    showMessage('Please sign in again before recording an approval.', true);
    return;
  }
  approveButton.disabled = true;
  showMessage('Recording your approval...');
  try {
    await setDoc(doc(approvals, member.memberId), {
      memberId: member.memberId,
      firstName: member.firstName,
      lastName: member.lastName,
      title: member.title,
      status: member.status,
      email: user.email,
      approvedAt: serverTimestamp()
    });
    await loadApprovals(user, member);
    if (auth.currentUser === user) showMessage('Your approval was recorded.');
  } catch (error) {
    console.error('Unable to record or refresh approval:', error);
    if (auth.currentUser === user) {
      showMessage('The approval could not be confirmed. Refresh the page to check before trying again.', true);
    }
  }
});
