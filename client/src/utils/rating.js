// Stored scores use the original regret scale (1 = best, 5 = worst).
export const ratingFromRegret = (value) => value == null || value === '' ? '' : 6 - Number(value)
export const regretFromRating = (value) => value == null || value === '' ? null : 6 - Number(value)
