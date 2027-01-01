// Weighted RGB coordinates give more importance to differences in green.
function color(r, g, b) {
  return [r * 0.8, g, b * 0.65]
}

// Group identical colors so even exact duplicates share the demand.
function palette(tiles) {
  const groups = new Map()
  tiles.forEach(({rgb}, index) => {
    const key = rgb.join()
    if (!groups.has(key)) groups.set(key, {point: color(...rgb), ids: [], uses: 0})
    groups.get(key).ids.push(index)
  })
  function split(items, depth) {
    if (!items.length) return null
    const axis = depth % 3
    items.sort((a,b) => a.point[axis] - b.point[axis])
    const mid = items.length >> 1
    const node = items[mid]
    node.axis = axis
    node.left = split(items.slice(0, mid), depth + 1)
    node.right = split(items.slice(mid + 1), depth + 1)
    return node
  }
  return {root: split([...groups.values()], 0), groups}
}

function nearest(root, target, limit = Infinity, exclude) {
  let best, distance = Infinity
  function visit(node) {
    if (!node || node.full) return
    const {point, axis, left, right} = node
    const delta = target[axis] - point[axis]
    if (node !== exclude && node.uses < limit * node.ids.length) {
      const d = (target[0]-point[0])**2 + (target[1]-point[1])**2 + (target[2]-point[2])**2
      if (d < distance) {
        best = node
        distance = d
      }
    } else if (!exclude && (!left || left.full) && (!right || right.full)) {
      node.full = true
      return
    }
    visit(delta < 0 ? left : right)
    if (delta * delta < distance) visit(delta < 0 ? right : left)
  }
  visit(root)
  return best
}

function plan(tiles, pixels, cap) {
  const {groups, root} = palette(tiles)
  const count = pixels.length / 4
  const minimum = Math.ceil(count / tiles.length)
  const targets = Array.from({length: count}, (_, i) =>
    color(pixels[i*4], pixels[i*4+1], pixels[i*4+2]))
  for (const target of targets) nearest(root, target).uses++
  // Cover 90% of first choices without letting isolated colors dominate.
  let low = minimum, high = minimum
  for (const n of groups.values()) high = Math.max(high, Math.ceil(n.uses / n.ids.length))
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    let covered = 0
    for (const n of groups.values()) covered += Math.min(n.uses, mid * n.ids.length)
    if (covered >= count * 0.9) high = mid
    else low = mid + 1
  }
  // Protect dominant colors that have no visually similar substitute.
  // Otherwise a small palette can scatter unrelated colors across flat areas.
  for (const group of groups.values()) {
    const need = Math.ceil(group.uses / group.ids.length)
    if (need <= low) continue
    const next = nearest(root, group.point, Infinity, group)
    if (!next || Math.hypot(...next.point.map((v,i) => v - group.point[i])) > 70) low = need
  }
  const recommended = low
  const limit = cap ?? recommended
  if (limit < minimum) return {minimum, recommended}
  for (const n of groups.values()) n.uses = 0
  // Scatter placement order deterministically to avoid exhausting colors
  // in the top rows and leaving all poor matches at the bottom.
  const order = targets.map((_, i) => i)
  const result = new Uint32Array(count)
  let seed = 71
  for (let i = count - 1; i >= 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor(seed / 4294967296 * (i + 1))
    const index = order[j]
    order[j] = order[i]
    const group = nearest(root, targets[index], limit)
    result[index] = group.ids[group.uses++ % group.ids.length]
  }
  return {minimum, recommended, result}
}
