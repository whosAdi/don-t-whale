import {
  collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction,
  setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore'
import { firebaseAuth, firestore } from './firebase'
import { canUseApp } from '../utils/suspension'

export const sameId = (left, right) => left != null && right != null && String(left) === String(right)
export const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ')
export const dateOnly = (value) => String(value || '').slice(0, 10)
export const monthNow = () => dateOnly(new Date().toISOString()).slice(0, 7)
export const newest = (left, right) => String(right.created_at || '').localeCompare(String(left.created_at || '')) || Number(right.id) - Number(left.id)
export const sum = (rows, field) => rows.reduce((total, row) => total + Number(row[field] || 0), 0)

export function nextId() {
  const random = new Uint16Array(1)
  crypto.getRandomValues(random)
  return Date.now() * 1000 + random[0] % 1000
}

export function ref(table, id) {
  return doc(firestore, table, String(id))
}

export async function one(table, id) {
  const snapshot = await getDoc(ref(table, id))
  return snapshot.exists() ? snapshot.data() : null
}

export async function all(table) {
  const snapshot = await getDocs(collection(firestore, table))
  return snapshot.docs.map((item) => item.data())
}

export async function matching(table, field, value) {
  const snapshot = await getDocs(query(collection(firestore, table), where(field, '==', value)))
  return snapshot.docs.map((item) => item.data())
}

export async function account() {
  const current = firebaseAuth?.currentUser
  if (!current) throw new Error('Please log in again.')
  const row = await one('users', current.uid)
  if (!canUseApp(row)) throw new Error('Your account is unavailable.')
  return row
}

export async function profileAccount() {
  const current = firebaseAuth?.currentUser
  if (!current) throw new Error('Please log in again.')
  const row = await one('users', current.uid)
  if (!row || !['active', 'suspended'].includes(row.status)) throw new Error('Your account is unavailable.')
  return row
}

export async function own(table) {
  const user = await account()
  return matching(table, 'user_id', user.id)
}

export async function create(table, fields) {
  const id = nextId()
  const row = { id, ...fields }
  await setDoc(ref(table, id), row)
  return row
}

export async function modify(table, id, fields) {
  await updateDoc(ref(table, id), fields)
  return one(table, id)
}

export async function remove(table, id) {
  await deleteDoc(ref(table, id))
}

export { firestore, firebaseAuth, setDoc, getDoc, getDocs, collection, doc, query, where, writeBatch, runTransaction }
