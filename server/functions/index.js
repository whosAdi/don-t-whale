const express = require('express')
const { onRequest } = require('firebase-functions/v2/https')
const { initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore } = require('firebase-admin/firestore')
const accountDeletion = require('./src/routes/admin/firebaseAccountDeletion')
const catalogImages = require('./src/routes/admin/catalogImages')

initializeApp()
const app = express()
app.use(accountDeletion({ auth: getAuth(), db: getFirestore() }))
app.use(catalogImages({ auth: getAuth(), db: getFirestore() }))

exports.adminApi = onRequest({ region: 'us-central1' }, app)
