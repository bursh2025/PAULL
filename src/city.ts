// Pan the square map in its own coordinate system so pins and type stay legible at any zoom.
const map = document.querySelector<HTMLElement>('.city .viewport')!
const plane = map.querySelector<HTMLElement>('.plane')!
const plus = map.querySelector<HTMLButtonElement>('[data-zoom=in]')!
const minus = map.querySelector<HTMLButtonElement>('[data-zoom=out]')!
const levels = [1, 1.65, 2.7]
const image = plane.querySelector('img')!
const initialSizes = image.sizes
let level = 0
let x = 0.5
let y = 0.5
const limit = (v: number, edge: number) => Math.max(edge, Math.min(v, 1 - edge))

function paint() {
  const scale = levels[level]
  const side = map.clientWidth * scale
  if (!side) return
  x = limit(x, 0.5 / scale)
  y = limit(y, map.clientHeight / (side * 2))
  plane.style.width = scale * 100 + '%'
  plane.style.transform = `translate(${-x * 100}%,${-y * 100}%)`
  map.toggleAttribute('data-zoomed', level > 0)
  plus.disabled = level === levels.length - 1
  minus.disabled = level === 0
}

function center(pin: HTMLElement) {
  x = parseFloat(pin.style.left) / 100
  y = parseFloat(pin.style.top) / 100
}

function zoom(next: number) {
  const wasHome = !level
  level = Math.max(0, Math.min(next, levels.length - 1))
  if (!level) x = y = 0.5
  else if (wasHome) {
    const selected = plane.querySelector<HTMLElement>('[aria-pressed=true]')
    if (selected) center(selected)
  }
  image.sizes = level ? '2200px' : initialSizes
  paint()
}
plus.onclick = () => zoom(level + 1)
minus.onclick = () => zoom(level - 1)
map.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const key = event.key
  if (key === '+' || key === '=') zoom(level + 1)
  else if (key === '-') zoom(level - 1)
  else if (key === 'Home') zoom(0)
  else if (level && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(key)) {
    const step = 0.13 / levels[level]
    x += (Number(key === 'ArrowRight') - Number(key === 'ArrowLeft')) * step
    y += (Number(key === 'ArrowDown') - Number(key === 'ArrowUp')) * step
    paint()
  } else return
  event.preventDefault()
})
let start: { px: number; py: number; x: number; y: number } | undefined
map.addEventListener('pointerdown', (e) => {
  if (!level || e.button !== 0 || !e.isPrimary || (e.target as Element).closest('a,button')) return
  start = { px: e.clientX, py: e.clientY, x, y }
  map.setPointerCapture(e.pointerId)
})
map.addEventListener('pointermove', (e) => {
  if (!start || !map.hasPointerCapture(e.pointerId)) return
  const side = map.clientWidth * levels[level]
  x = start.x - (e.clientX - start.px) / side
  y = start.y - (e.clientY - start.py) / side
  paint()
})
map.addEventListener('lostpointercapture', () => {
  start = undefined
})
function reveal(pin: HTMLElement) {
  if (!level) return
  const box = map.getBoundingClientRect()
  const r = pin.getBoundingClientRect()
  if (r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom - 58) {
    center(pin)
    paint()
  }
}
plane.addEventListener('focusin', (e) => reveal(e.target as HTMLElement))
const observer = new MutationObserver(() => {
  const pin = plane.querySelector<HTMLElement>('[aria-pressed=true]')
  if (pin) reveal(pin)
})
observer.observe(plane, { attributes: true, attributeFilter: ['aria-pressed'], subtree: true })
new ResizeObserver(paint).observe(map)
export {}
