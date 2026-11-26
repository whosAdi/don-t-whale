const express = require('express')
const multer = require('multer')
const { Readable } = require('node:stream')
const { imageDataUrl } = require('../../controllers/admin/catalogImage')

module.exports = ({ auth, db }) => {
  const router = express.Router()
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 400 * 1024, files: 1 } })
  const parseImage = (req, res, next) => {
    if (!req.rawBody) return upload.single('image')(req, res, next)
    const source = Readable.from(req.rawBody)
    source.headers = req.headers
    upload.single('image')(source, res, (error) => { req.file = source.file; next(error) })
  }
  router.post('/api/admin/catalog-images', async (req, res, next) => {
    const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null
    if (!token) return res.status(401).json({ success: false, message: 'Sign in required' })
    try {
      const decoded = await auth.verifyIdToken(token)
      const actor = await db.collection('users').doc(decoded.uid).get()
      if (!actor.exists || actor.data().role !== 'admin' || actor.data().status !== 'active') {
        return res.status(403).json({ success: false, message: 'Admin role required' })
      }
      next()
    } catch { res.status(401).json({ success: false, message: 'Invalid session' }) }
  }, parseImage, (req, res) => {
    try { res.json({ success: true, data: { image_url: imageDataUrl(req.file) } }) }
    catch (error) { res.status(400).json({ success: false, message: error.message }) }
  })
  router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) return res.status(400).json({ success: false, message: error.code === 'LIMIT_FILE_SIZE' ? 'Image must be 400 KiB or smaller' : 'Invalid image upload' })
    res.status(400).json({ success: false, message: 'Invalid image upload' })
  })
  return router
}
