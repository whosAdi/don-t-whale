export function accountStatusMessage(status) {
  if (status === 'banned') return 'Your account has been banned. You cannot log in.'
  if (status === 'suspended') return 'Your account is suspended.'
  return status ? `Your account is ${status}.` : 'Account profile is unavailable.'
}
