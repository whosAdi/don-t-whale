const assert = require('node:assert/strict')

const root = 'http://127.0.0.1:5001/demo-dont-whale/us-central1/adminApi'
const authUrl = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key'

async function token(email) {
  const response = await fetch(authUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'DemoPass123!', returnSecureToken: true }) })
  assert.equal(response.status, 200)
  return (await response.json()).idToken
}

async function upload(idToken, bytes) {
  const form = new FormData()
  form.append('image', new Blob([bytes], { type: 'image/png' }), 'test.png')
  const response = await fetch(`${root}/api/admin/catalog-images`, { method: 'POST', headers: { Authorization: `Bearer ${idToken}` }, body: form })
  return { status: response.status, body: await response.json() }
}

async function main() {
  const admin = await token('admin@example.test')
  const member = await token('member@example.test')
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0])
  const good = await upload(admin, png)
  assert.equal(good.status, 200)
  assert.match(good.body.data.image_url, /^data:image\/png;base64,/)
  assert.equal((await upload(member, png)).status, 403)
  assert.equal((await upload(admin, Buffer.from('fake'))).status, 400)
  process.stdout.write('Catalog upload accepted a valid admin image and rejected member and disguised uploads.\n')
}

main().catch((error) => { process.stderr.write(`${error.stack}\n`); process.exitCode = 1 })
