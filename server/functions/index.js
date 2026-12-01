const express = require('express')
const { onRequest } = require('firebase-functions/v2/https')
const { defineSecret } = require('firebase-functions/params')
const { initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore } = require('firebase-admin/firestore')
const accountDeletion = require('./src/routes/admin/firebaseAccountDeletion')
const catalogImages = require('./src/routes/admin/catalogImages')
const { googleAuthRoutes } = require('./src/googleAuth/routes')

initializeApp()
const googleClientSecret = defineSecret('GOOGLE_OAUTH_CLIENT_SECRET')
const adminApp = express()
adminApp.use(accountDeletion({ auth: getAuth(), db: getFirestore() }))
adminApp.use(catalogImages({ auth: getAuth(), db: getFirestore() }))

const googleApp = express()
googleApp.use(googleAuthRoutes({
  auth: getAuth(), db: getFirestore(),
  getConfig: () => ({
    clientId: process.env.GOOGLE_OAUTH_CLIENT_ID,
    clientSecret: googleClientSecret.value(),
    redirectUri: process.env.GOOGLE_OAUTH_REDIRECT_URI,
  }),
}))

exports.adminApi = onRequest({ region: 'us-central1' }, adminApp)
exports.googleAuthApi = onRequest({ region: 'us-central1', secrets: [googleClientSecret] }, googleApp)
