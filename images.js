// Decode one file at a time so a folder of full-resolution photos doesn't
// have to fit in memory. Only square thumbnails survive import.
async function decodePhoto(file) {
  const image = new Image()
  const url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

function surface(width, height, readOften = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', {willReadFrequently: readOften})
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  return ctx
}

async function importTiles(files, progress) {
  const tiles = []
  const candidates = Array.from(files).filter(file =>
    /^image\/(?!svg)/.test(file.type) || /\.(jpe?g|png|avif|webp|gif|bmp|heic)$/i.test(file.name))
  const size = Math.min(256, Math.max(48, Math.floor(Math.sqrt(32000000 / Math.max(1, candidates.length)))))
  const sample = surface(16, 16, true)
  for (const [index, file] of candidates.entries()) {
    let image
    try {
      image = await decodePhoto(file)
    } catch {
      continue
    } finally {
      progress(index + 1, candidates.length)
    }
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    const tile = surface(size, size)
    tile.drawImage(image, (image.naturalWidth - side)/2, (image.naturalHeight - side)/2,
      side, side, 0, 0, size, size)
    image.src = ''
    sample.drawImage(tile.canvas, 0, 0, 16, 16)
    const data = sample.getImageData(0, 0, 16, 16).data
    const rgb = [0, 0, 0]
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) rgb[c] += data[i + c] / 256
    }
    tiles.push({image: tile.canvas, rgb})
    if (index % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0))
  }
  return {tiles, skipped: candidates.length - tiles.length}
}

async function saveImage(canvas, format) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/' + format, 0.95))
  if (!blob) throw new Error('Could not encode image')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'picture-mesh.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
