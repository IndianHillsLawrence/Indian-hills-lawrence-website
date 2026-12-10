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

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('error', isError);
  message.hidden = !text;
}

function resetBoard() {
  authorizedUser = null;
  boardArea.hidden = true;
  approveButton.disabled = true;
  approvalList.replaceChildren();
  approvalState.textContent = '';
  emptyApprovals.hidden = true;
}

async function loadApprovals(user) {
  const snapshot = await getDocsFromServer(approvals);
  if (auth.currentUser !== user || authorizedUser !== user) return;
  const entries = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  entries.sort((a, b) => b.approvedAt.toMillis() - a.approvedAt.toMillis());
  approvalList.replaceChildren();
  for (const entry of entries) {
    const item = document.createElement('li');
    item.textContent = `${entry.email} — ${entry.approvedAt.toDate().toLocaleString()}`;
    approvalList.appendChild(item);
  }
  emptyApprovals.hidden = entries.length !== 0;
  const ownApproval = entries.find(entry => entry.id === user.uid);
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
  document.getElementById('userEmail').textContent = user.email || '';
  boardArea.hidden = false;
  approveButton.hidden = true;
  showMessage('Checking board access...');
  try {
    if (!user.email || !user.emailVerified) throw new Error('A verified Google email address is required.');
    const membership = await getDocFromServer(doc(db, 'boardMembers', user.email));
    if (auth.currentUser !== user) return;
    if (!membership.exists()) throw new Error('This account is not authorized. Contact the association to request board access.');
    authorizedUser = user;
    await loadApprovals(user);
    if (auth.currentUser !== user) return;
    approveButton.hidden = false;
    showMessage('');
  } catch (error) {
    if (auth.currentUser !== user) return;
    console.error('Unable to load board approvals:', error);
    showMessage(error.message === 'This account is not authorized. Contact the association to request board access.' || error.message === 'A verified Google email address is required.'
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
  if (!user || auth.currentUser !== user) {
    showMessage('Please sign in again before recording an approval.', true);
    return;
  }
  approveButton.disabled = true;
  showMessage('Recording your approval...');
  try {
    await setDoc(doc(approvals, user.uid), { email: user.email, approvedAt: serverTimestamp() });
    await loadApprovals(user);
    if (auth.currentUser === user) showMessage('Your approval was recorded.');
  } catch (error) {
    console.error('Unable to record or refresh approval:', error);
    if (auth.currentUser === user) {
      showMessage('The approval could not be confirmed. Refresh the page to check before trying again.', true);
    }
  }
});
