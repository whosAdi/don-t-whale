import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'

export default function useLogout() {
  const { logout } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  const signOut = async () => {
    if (busy) return
    setBusy(true)
    try {
      await logout()
      navigate('/')
    } catch {
      showToast('Unable to log out. Please try again.', 'error')
      setBusy(false)
    }
  }

  return { busy, signOut }
}
