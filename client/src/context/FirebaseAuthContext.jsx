import { useEffect, useRef, useState } from 'react'
import {
    createUserWithEmailAndPassword,
    deleteUser,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
} from 'firebase/auth'
import { collection, doc, getDoc, getDocs, onSnapshot, writeBatch } from 'firebase/firestore'
import { firebaseAuth, firestore } from '../api/firebase'
import AuthContext from './authContext'
import { accountStatusMessage } from '../utils/accountStatus'
import { suspensionEnd } from '../utils/suspension'

const safeUser = (account) => ({
    id: account.id,
    username: account.username,
    email: account.email,
    role: account.role,
    status: account.status,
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
            const account = { id: uid, username: name, email: credential.user.email, role: 'user', status: 'active', avatar: null, bio: null, preferred_platform: null, created_at: new Date().toISOString() }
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

    const logout = async () => {
        await signOut(firebaseAuth)
        setUser(null)
    }

    const updateUser = (updatedUser) => {
        setUser((current) => current ? { ...current, ...updatedUser } : current)
    }

    return <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>{children}</AuthContext.Provider>
}
