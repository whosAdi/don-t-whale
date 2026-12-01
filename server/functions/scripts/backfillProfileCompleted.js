const { initializeApp } = require('firebase-admin/app')
const { getFirestore } = require('firebase-admin/firestore')

initializeApp()
const db = getFirestore()

async function main() {
  let cursor = null
  let updated = 0
  while (true) {
    let query = db.collection('users').orderBy('__name__').limit(400)
    if (cursor) query = query.startAfter(cursor)
    const page = await query.get()
    if (page.empty) break
    const batch = db.batch()
    let pageUpdates = 0
    for (const snapshot of page.docs) {
      const account = snapshot.data()
      if (typeof account.profile_completed !== 'boolean') {
        batch.update(snapshot.ref, { profile_completed: account.onboarding_complete !== false })
        pageUpdates += 1
      }
    }
    if (pageUpdates) await batch.commit()
    updated += pageUpdates
    cursor = page.docs.at(-1)
  }
  process.stdout.write(`Backfilled profile_completed for ${updated} accounts.\n`)
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error}\n`)
  process.exitCode = 1
})
