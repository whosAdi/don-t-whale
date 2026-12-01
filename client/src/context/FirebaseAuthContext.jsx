import { useEffect, useRef, useState } from 'react'
import {
    createUserWithEmailAndPassword,
    deleteUser,
    getAdditionalUserInfo,
    GoogleAuthProvider,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
    updateProfile,
} from 'firebase/auth'
import { collection, doc, getDoc, getDocs, onSnapshot, writeBatch } from 'firebase/firestore'
import { firebaseAuth, firestore } from '../api/firebase'
import AuthContext from './authContext'
import { accountStatusMessage } from '../utils/accountStatus'
import { suspensionEnd } from '../utils/suspension'
import { googleUsername } from '../utils/googleAuth'

const safeUser = (account) => ({
    id: account.id,
    username: account.username,
    email: account.email,
    role: account.role,
    status: account.status,
    onboarding_complete: account.onboarding_complete,
    profile_completed: account.profile_completed,
    suspended_until: account.suspended_until || null,
    avatar: account.avatar,
})

function authError(error) {
    const messages = {
        'auth/invalid-credential': 'Invalid email or password.',
        'auth/user-disabled': 'Your account is unavailable.',
        'auth/email-already-in-use': 'That email is already in use.',
        'auth/weak-password': 'Password must be at least 8 characters.',
        'auth/network-request-failed': 'Unable to connect. Please check your connection and try again.',
        'auth/popup-closed-by-user': 'Google sign-in was canceled.',
        'auth/cancelled-popup-request': 'Google sign-in was canceled.',
        'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.',
        'auth/operation-not-allowed': 'Google sign-in is not enabled for this app yet.',
        'auth/unauthorized-domain': 'Google sign-in is not available on this site yet.',
        'auth/account-exists-with-different-credential': 'An account already uses this email. Log in with your password first.',
    }
    const message = messages[error?.code] || error?.message || 'Unable to complete the request.'
    const wrapped = new Error(message)
    wrapped.code = error?.code
    wrapped.response = { data: { message } }
    return wrapped
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(() => Boolean(firebaseAuth && firestore))
    const creatingRef = useRef(false)
    const loggingInRef = useRef(false)
    const watchRef = useRef(null)
    const expiryRef = useRef(null)

    useEffect(() => {
        if (!firebaseAuth || !firestore) {
            return
        }
        let stopAccount = null
        watchRef.current = (current) => {
            if (stopAccount) stopAccount()
            stopAccount = onSnapshot(doc(firestore, 'users', current.uid), (snapshot) => {
                if (expiryRef.current) clearInterval(expiryRef.current)
                const account = snapshot.data()
                if (!account || !['active', 'suspended'].includes(account.status)) {
                    sessionStorage.setItem('auth_notice', accountStatusMessage(account?.status))
                    setUser(null)
                    signOut(firebaseAuth)
                } else {
                    setUser(safeUser(account))
                    const end = suspensionEnd(account)
                    if (account.status === 'suspended' && end && end > Date.now()) {
                        expiryRef.current = setInterval(() => {
                            if (Date.now() >= end) {
                                clearInterval(expiryRef.current)
                                expiryRef.current = null
                                setUser(safeUser(account))
                            }
                        }, 1000)
                    }
                }
                setLoading(false)
            }, () => {
                setUser(null)
                setLoading(false)
                sessionStorage.setItem('auth_notice', 'Unable to load your account. Please try again.')
            })
        }
        const stopAuth = onAuthStateChanged(firebaseAuth, (current) => {
            if (stopAccount) { stopAccount(); stopAccount = null }
            if (!current) {
                setUser(null)
                setLoading(false)
                return
            }
            if (!creatingRef.current && !loggingInRef.current) watchRef.current(current)
        })
        return () => { stopAuth(); if (stopAccount) stopAccount(); if (expiryRef.current) clearInterval(expiryRef.current); watchRef.current = null }
    }, [])

    const login = async (email, password) => {
        loggingInRef.current = true
        let credential
        try {
            credential = await signInWithEmailAndPassword(firebaseAuth, email, password)
            const snapshot = await getDoc(doc(firestore, 'users', credential.user.uid))
            const account = snapshot.data()
            if (!account || !['active', 'suspended'].includes(account.status)) {
                await signOut(firebaseAuth)
                const denial = new Error(accountStatusMessage(account?.status))
                denial.code = account?.status === 'banned' ? 'account/banned' : 'account/unavailable'
                throw denial
            }
            const result = safeUser(account)
            setUser(result)
            watchRef.current?.(credential.user)
            return result
        } catch (error) {
            if (credential && firebaseAuth.currentUser) await signOut(firebaseAuth).catch(() => {})
            throw authError(error)
        } finally {
            loggingInRef.current = false
        }
    }

    const register = async (username, email, password) => {
        const name = username.trim()
        const existing = await getDocs(collection(firestore, 'public_profiles'))
        if (existing.docs.some((item) => item.data().username?.toLowerCase() === name.toLowerCase())) {
            throw authError(new Error('That username is already in use.'))
        }
        creatingRef.current = true
        let credential
        try {
            credential = await createUserWithEmailAndPassword(firebaseAuth, email, password)
            const uid = credential.user.uid
            await updateProfile(credential.user, { displayName: name })
            const account = { id: uid, username: name, email: credential.user.email, role: 'user', status: 'active', profile_completed: true, avatar: null, bio: null, preferred_platform: null, created_at: new Date().toISOString() }
            const batch = writeBatch(firestore)
            batch.set(doc(firestore, 'users', uid), account)
            batch.set(doc(firestore, 'public_profiles', uid), {
                id: uid, username: name, avatar: null, bio: null, preferred_platform: null, status: 'active',
            })
            await batch.commit()
            const result = safeUser(account)
            setUser(result)
            setLoading(false)
            watchRef.current?.(credential.user)
            return result
        } catch (error) {
            if (credential) await deleteUser(credential.user).catch(() => {})
            await signOut(firebaseAuth)
            throw authError(error)
        } finally {
            creatingRef.current = false
        }
    }

    const signInWithGoogle = async (intent) => {
        loggingInRef.current = true
        let credential
        try {
            if (!['signin', 'signup'].includes(intent)) throw new Error('Invalid Google authentication request.')
            credential = await signInWithPopup(firebaseAuth, new GoogleAuthProvider())
            const googleUser = credential.user
            if (!googleUser.email) throw new Error('Your Google account did not provide an email address.')
            const snapshot = await getDoc(doc(firestore, 'users', googleUser.uid))
            let account = snapshot.data()
            if (account && !['active', 'suspended'].includes(account.status)) {
                const denial = new Error(accountStatusMessage(account.status))
                denial.code = account.status === 'banned' ? 'account/banned' : 'account/unavailable'
                throw denial
            }
            if (intent === 'signin' && !account) {
                if (getAdditionalUserInfo(credential)?.isNewUser) await deleteUser(googleUser).catch(() => {})
                const denial = new Error('No account found for this Google email. Please sign up first.')
                denial.code = 'account/signup-required'
                throw denial
            }
            if (intent === 'signup' && account) {
                const denial = new Error('Account already exists, please sign in')
                denial.code = 'account/already-exists'
                throw denial
            }
            if (!account) {
                const name = googleUsername(googleUser.displayName, googleUser.email, googleUser.uid)
                account = { id: googleUser.uid, username: name, email: googleUser.email, role: 'user', status: 'active', profile_completed: false, onboarding_complete: false, avatar: googleUser.photoURL || null, bio: null, preferred_platform: null, created_at: new Date().toISOString() }
                const batch = writeBatch(firestore)
                batch.set(doc(firestore, 'users', googleUser.uid), account)
                batch.set(doc(firestore, 'public_profiles', googleUser.uid), {
                    id: googleUser.uid, username: name, avatar: account.avatar, bio: null, preferred_platform: null, status: 'active',
                })
                await batch.commit()
            }
            const result = safeUser(account)
            setUser(result)
            setLoading(false)
            watchRef.current?.(googleUser)
            return result
        } catch (error) {
            if (credential && firebaseAuth.currentUser) await signOut(firebaseAuth).catch(() => {})
            throw authError(error)
        } finally {
            loggingInRef.current = false
        }
    }

    const logout = async () => {
        await signOut(firebaseAuth)
        setUser(null)
    }

    const updateUser = (updatedUser) => {
        setUser((current) => current ? { ...current, ...updatedUser } : current)
    }

    return <AuthContext.Provider value={{ user, loading, login, register, signInWithGoogle, logout, updateUser }}>{children}</AuthContext.Provider>
}
