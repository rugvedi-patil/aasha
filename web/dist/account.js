const form = document.querySelector('#account-form');
const status = document.querySelector('#account-status');
const signedIn = document.querySelector('#signed-in');
const password = document.querySelector('#password');
const submit = document.querySelector('#account-submit');
const toggle = document.querySelector('#account-toggle');
let signingUp = false;

async function request(path, options) {
  const response = await fetch('/api/' + path, options);
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Start Aasha with node server.mjs to use accounts.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not complete this request.');
  return data;
}

function showSession(phone) {
  form.hidden = Boolean(phone);
  signedIn.hidden = !phone;
  status.textContent = phone ? 'Signed in as ' + phone : '';
  form.reset();
}

toggle.addEventListener('click', () => {
  signingUp = !signingUp;
  const heading = signingUp ? 'Create account' : 'Sign in';
  document.querySelector('#account-heading').textContent = heading;
  submit.textContent = heading;
  toggle.textContent = signingUp ? 'Back to sign in' : 'Create an account';
  password.autocomplete = signingUp ? 'new-password' : 'current-password';
  password.value = '';
  status.textContent = '';
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = toggle.disabled = true;
  try {
    const { phone } = await request(signingUp ? 'signup' : 'login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: document.querySelector('#phone').value, password: password.value }),
    });
    showSession(phone);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = toggle.disabled = false;
  }
});

document.querySelector('#logout').addEventListener('click', async () => {
  try {
    await request('logout', { method: 'POST' });
    showSession(null);
  } catch (error) {
    status.textContent = error.message;
  }
});

request('session').then(({ phone }) => showSession(phone)).catch(error => {
  status.textContent = error.message;
});
