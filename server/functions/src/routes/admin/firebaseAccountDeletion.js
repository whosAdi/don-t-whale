const express = require('express')
const { deleteAccount } = require('../../controllers/admin/deleteAccount')

module.exports = ({ auth, db }) => {
  const router = express.Router()
  router.delete('/api/admin/account-deletion/:uid', async (req, res) => {
    try {
      const result = await deleteAccount({ auth, db }, { authorization: req.headers.authorization, uid: req.params.uid })
      res.status(result.status).json({ success: result.status < 400, message: result.message })
    } catch {
      res.status(500).json({ success: false, message: 'Unable to delete this account. Try again.' })
    }
  })
  return router
}
