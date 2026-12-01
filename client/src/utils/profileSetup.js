export const needsProfileSetup = (user) =>
  (user?.profile_completed ?? user?.onboarding_complete) === false
