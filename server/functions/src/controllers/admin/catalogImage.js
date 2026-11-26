exports.imageDataUrl = (file) => {
  if (!file?.buffer || file.size > 400 * 1024) throw new Error('Image must be 400 KiB or smaller')
  const bytes = file.buffer
  const jpeg = file.mimetype === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const png = file.mimetype === 'image/png' && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)
  const gif = file.mimetype === 'image/gif' && ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString())
  const webp = file.mimetype === 'image/webp' && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
  if (!jpeg && !png && !gif && !webp) throw new Error('File does not match its image type')
  return `data:${file.mimetype};base64,${bytes.toString('base64')}`
}
