import { initializeApp } from 'firebase/app'
import {
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  deleteUser,
  sendPasswordResetEmail,
  sendEmailVerification,
} from 'firebase/auth'
import { FIREBASE } from '../config'

export const app = initializeApp(FIREBASE)
export const auth = getAuth(app)

export const onAuth = (cb) => onAuthStateChanged(auth, cb)
export const googleSignIn = () => signInWithPopup(auth, new GoogleAuthProvider())
export const emailSignIn = (email, password) => signInWithEmailAndPassword(auth, email, password)
export async function emailSignUp(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password)
  try { await sendEmailVerification(cred.user) } catch { /* not fatal */ }
  return cred
}
export const resetPassword = (email) => sendPasswordResetEmail(auth, email)
export const resendVerification = () => (auth.currentUser ? sendEmailVerification(auth.currentUser) : Promise.resolve())
export const signOut = () => fbSignOut(auth)
export const deleteLogin = () => (auth.currentUser ? deleteUser(auth.currentUser) : Promise.resolve())
export const currentToken = async () => (auth.currentUser ? auth.currentUser.getIdToken() : null)
