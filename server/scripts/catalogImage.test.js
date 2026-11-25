const test = require('node:test')
const assert = require('node:assert/strict')
const { imageDataUrl } = require('../functions/src/controllers/admin/catalogImage')

test('accepts a real PNG upload and rejects a disguised file', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0])
  assert.match(imageDataUrl({ mimetype: 'image/png', buffer: png, size: png.length }), /^data:image\/png;base64,/)
  assert.throws(() => imageDataUrl({ mimetype: 'image/png', buffer: Buffer.from('fake'), size: 4 }), /image type/i)
})
