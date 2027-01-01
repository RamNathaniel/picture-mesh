const $ = id => document.getElementById(id)
const paths = {
  lock:'M6 10h12v10H6z M8 10V7a4 4 0 0 1 8 0v3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .4-1 2 M12 17v.1',
  layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M3 17l5-5 4 4 5-6 4 5 M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  folder:'M4 5h6l2 3h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Z',
  plus:'M5 12h14 M12 5v14',
  settings:'M3 7h4m5 0h9M3 17h10m5 0h3 M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  download:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  upload:'M12 15V3m-5 5 5-5 5 5 M4 15v5h16v-5',
  compare:'M12 2v20 M9 5H3v14h6 M15 5h6v14h-6',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'
}
document.querySelectorAll('i').forEach(el => {
  el.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[el.dataset.icon]}"/></svg>`
})

let base, tiles = [], mapping, manual, busy = false, original = false, zoom = 1
let width, height, cols, rows, side
const canvas = $('preview')
const size = $('size')
const cap = $('cap')
const blend = $('blend')
const resolution = $('resolution')
const dimensions = edge => {
  const scale = edge / Math.max(width, height)
  return [width, height].map(n => Math.max(1, Math.round(n * scale)))
}

function updateExport() {
  const custom = resolution.value === '-1'
  $('customRow').hidden = !custom
  $('download').disabled = busy || !mapping || (custom && (!$('custom').value || !$('custom').validity.valid))
}

function paint(target, edge, showBase) {
  const [w,h] = dimensions(edge)
  target.width = w
  target.height = h
  const ctx = target.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0,0,w,h)
  ctx.imageSmoothingQuality = 'high'
  if (!showBase) {
    const step = side * edge / Math.max(width,height)
    mapping.forEach((id,i) => {
      const x = i % cols, y = Math.floor(i / cols)
      const left = Math.round(x*step), top = Math.round(y*step)
      ctx.drawImage(tiles[id].image, left, top,
        Math.round((x+1)*step)-left, Math.round((y+1)*step)-top)
    })
  }
  ctx.globalAlpha = showBase ? 1 : blend.value / 100
  if (ctx.globalAlpha) ctx.drawImage(base,0,0,w,h)
}

function fit() {
  for (const id of ['fit','minus','plus']) $(id).disabled = !base
  if (!base) return
  const view = $('view')
  const scale = Math.min((view.clientWidth-48)/width,(view.clientHeight-48)/height)*zoom
  canvas.style.width = width*scale+'px'
  canvas.style.height = height*scale+'px'
  $('fit').textContent = zoom === 1 ? 'Fit' : Math.round(zoom*100)+'%'
  $('minus').disabled = zoom <= 0.5
  $('plus').disabled = zoom >= 8
}

function preview() {
  if (!base) return
  paint(canvas, Math.min(3072, Math.max(width,height)), original || !mapping)
  $('compare').lastChild.textContent = original ? 'Mosaic' : 'Original'
  fit()
}

function track(input) {
  input.style.setProperty('--fill', (input.value-input.min)/(input.max-input.min || 100)*100+'%')
}

function refresh() {
  side = Number(size.value)
  $('sizeValue').value = side+' px'
  $('blendValue').value = blend.value+'%'
  track(size)
  track(blend)
  $('auto').setAttribute('aria-pressed', manual == null)
  mapping = null
  original = false
  let message = ''
  if (base && tiles.length) {
    cols = Math.ceil(width/side)
    rows = Math.ceil(height/side)
    // Average at grid resolution, preserving partial cells on both edges.
    const sample = surface(cols, rows, true)
    // Stretch only the clipped edge cells to a full pixel to avoid
    // mixing their averages with the white canvas background.
    const x = (cols - 1) * side, y = (rows - 1) * side
    for (const [sx, sw, dx, dw] of [[0,x,0,cols-1],[x,width-x,cols-1,1]]) {
      for (const [sy, sh, dy, dh] of [[0,y,0,rows-1],[y,height-y,rows-1,1]]) {
        if (sw && sh) sample.drawImage(base, sx,sy,sw,sh, dx,dy,dw,dh)
      }
    }
    const pixels = sample.getImageData(0,0,cols,rows).data
    const {minimum,recommended,result} = plan(tiles,pixels,manual)
    cap.placeholder = recommended
    $('advice').textContent = 'Recommended '+recommended+' · Minimum '+minimum
    if (!result) message = 'Set at least '+minimum+' uses, increase tile size or add more photos.'
    mapping = result
    $('stats').lastChild.textContent = (cols*rows).toLocaleString()+' tiles · '+new Set(result).size+' photos used'
  } else if (base) {
    message = 'Choose a folder of tile photos to build your mosaic.'
    $('stats').lastChild.textContent = width+' × '+height+' px'
  }
  $('less').disabled = !(Number(cap.value || cap.placeholder) > 1)
  $('notice').hidden = !message
  $('notice').textContent = message
  $('compare').disabled = !mapping
  updateExport()
  preview()
}

function setLimit(value) {
  manual = value == null ? undefined : Math.max(1, Math.floor(value))
  cap.value = manual ?? ''
  refresh()
}
$('auto').onclick = () => setLimit(null)
cap.oninput = () => setLimit(cap.value ? Number(cap.value) : null)
$('less').onclick = () => setLimit(Number(cap.value || cap.placeholder) - 1 || 1)
$('more').onclick = () => setLimit((Number(cap.value || cap.placeholder) || 0) + 1)
size.oninput = refresh
blend.oninput = () => {
  track(blend)
  $('blendValue').value = blend.value+'%'
  preview()
}
resolution.onchange = $('custom').oninput = updateExport
$('help').onclick = () => document.querySelector('dialog').showModal()
$('compare').onclick = () => { original = !original; preview() }
$('fit').onclick = () => { zoom = 1; fit() }
$('minus').onclick = () => { zoom /= 2; fit() }
$('plus').onclick = () => { zoom *= 2; fit() }
window.onresize = fit

function loading(value, text) {
  busy = value
  for (const id of ['base','tiles','start']) $(id).disabled = busy
  $('status').textContent = text
  updateExport()
}

async function load(files, isBase) {
  if (busy || !files.length) return
  loading(true,'Reading photos…')
  let status = ''
  try {
    if (isBase) {
      const image = await decodePhoto(files[0])
      width = image.naturalWidth
      height = image.naturalHeight
      base = image
      zoom = 1
      const edge = Math.max(width,height)
      size.min = Math.ceil(edge/320)
      size.max = Math.max(1,Math.ceil(edge/8))
      size.value = Math.max(1,Math.round(edge/50))
      resolution.options[0].disabled = edge > 8192
      if (edge > 8192 && resolution.value === '0') resolution.value = '8192'
      for (const option of resolution.options) {
        if (+option.value > 0) option.text = dimensions(+option.value).join(' × ')
      }
      $('base').firstElementChild.replaceWith(image)
      $('base').querySelector('span').textContent = files[0].name
      $('empty').hidden = true
      $('view').hidden = false
    } else {
      const imported = await importTiles(files,(i,n) => $('status').textContent = 'Reading photo '+i+' of '+n)
      if (!imported.tiles.length) throw new Error()
      tiles = imported.tiles
      $('tiles').querySelector('span').textContent = tiles.length+' tile photos'
      if (imported.skipped) status = 'Skipped '+imported.skipped+' unreadable images.'
    }
    refresh()
  } catch {
    status = isBase ? 'Cannot read this image. Try a JPG or PNG.' : 'Could not read tile photos. Try another folder.'
  } finally {
    loading(false,status)
  }
}

$('start').onclick = $('base').onclick = () => $('baseFile').click()
$('tiles').onclick = () => ($('folder').webkitdirectory === undefined ? $('photos') : $('folder')).click()
for (const id of ['baseFile','folder','photos']) {
  $(id).onchange = async e => {
    await load(e.target.files,id === 'baseFile')
    e.target.value = ''
  }
}
window.ondragover = e => {
  e.preventDefault()
  $('stage').classList.add('drag')
}
window.ondragleave = e => { if (!e.relatedTarget) $('stage').classList.remove('drag') }
window.ondrop = e => {
  e.preventDefault()
  $('stage').classList.remove('drag')
  load(e.dataTransfer.files,!base || e.dataTransfer.files.length === 1)
}

$('download').onclick = async () => {
  const edge = resolution.value === '-1' ? Number($('custom').value) : Number(resolution.value) || Math.max(width,height)
  loading(true,'Preparing download…')
  const output = document.createElement('canvas')
  try {
    paint(output,edge,false)
    await saveImage(output,$('format').value)
    loading(false,'')
  } catch {
    loading(false,'Export failed. Try a smaller output size.')
  } finally {
    output.width = 0
  }
}
refresh()
fit()
