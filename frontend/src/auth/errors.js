const MAP = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/email-already-in-use': 'An account with this email already exists. Try logging in.',
  'auth/weak-password': 'Choose a stronger password (at least 6 characters).',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/unauthorized-domain': 'This website address is not allowed in Firebase yet. Add it under Authentication, Settings, Authorized domains.',
  'auth/operation-not-allowed': 'This login method is not turned on in Firebase yet.',
  'auth/requires-recent-login': 'For safety, log out, log in again, then try this.',
}

/** Returns '' for things that are not errors (the person just closed the Google window). */
export function friendlyAuthError(e) {
  const code = e?.code || ''
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return ''
  return MAP[code] || (e?.message || '').replace('Firebase: ', '') || 'Something went wrong. Try again.'
}
