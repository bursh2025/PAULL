import { createBaker, smooth } from './renderer'
import './scroll.css'

const get = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const root = get('.journey')
const hero = get('.hero')
const canvas = get<HTMLCanvasElement>('.pastry')
const actions = get('.headline .actions')
const quick = get('.quick')
const text = get('.headline p')
const scene = get('.scene')
const photo = get('.scene img')
const bar = get('header .bar')
const motion = matchMedia('(prefers-reduced-motion: reduce), (max-height: 480px), print')
const network = (
  navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
).connection
const image = new Image()
let baker: ReturnType<typeof createBaker> | undefined
let frame = 0,
  request = 0,
  active = false
let height = 0,
  width = 0,
  travel = 0,
  center = 0,
  span = 0,
  phone = false,
  down = 0,
  across = 0,
  top = 0
let last = -1
function paint() {
  frame = 0
  if (!active || !baker) return
  const p = Math.min(1, Math.max(0, (scrollY - top) / travel))
  if (last === p) return
  last = p
  const show = smooth(0.06, 0.3, p)
  const lift = smooth(0.065, 0.35, p)
  const detail = smooth(0.01, 0.24, p)
  const stage = hero.style
  stage.setProperty('--reveal', String(show))
  stage.setProperty('--leave', String(detail))
  stage.setProperty('--scrim', String(smooth(0.01, 0.16, p) * (1 - 0.68 * smooth(0.26, 0.41, p))))
  stage.setProperty('--rise', -detail * height * 0.22 + 'px')
  stage.setProperty('--shift', across * smooth(0, 0.19, p) + 'px')
  stage.setProperty('--lower', down * detail + 'px')
  if (show === 0) return
  baker.draw(p, center + (1 - lift) * (phone ? 0.115 : 0.39), span * (1 + 0.07 * smooth(0.25, 0.98, p)))
}
function queue() {
  if (!frame && active) frame = requestAnimationFrame(paint)
}
function resize() {
  if (!active) return
  const header = bar.offsetHeight
  phone = matchMedia('(max-width:760px)').matches
  height = hero.offsetHeight
  width = hero.offsetWidth
  top = root.getBoundingClientRect().top + scrollY
  travel = header + Math.round(Math.min(phone ? 380 : 590, Math.max(300, innerHeight * 0.59)))
  root.style.setProperty('--track', travel - header + 'px')
  root.style.setProperty('--header', header + 'px')
  const ratio = Math.min(devicePixelRatio, 2, 2140 / width, Math.sqrt(2350000 / (width * height)))
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  // Position a short wisp over the cup after object-fit cropping.
  const cover = Math.max(width / 1881, scene.offsetHeight / 836)
  const anchor = parseFloat(getComputedStyle(photo).objectPosition) / 100
  hero.style.setProperty('--cup-x', (width - 1881 * cover) * anchor + 1642 * cover + 'px')
  hero.style.setProperty('--cup-y', (scene.offsetHeight - 836 * cover) * 0.5 + 138 * cover + 'px')
  const stage = get('.stage')
  across = phone ? 0 : stage.clientWidth - quick.offsetWidth
  down = phone ? 0 : height - actions.offsetTop - actions.offsetHeight - (width < 1020 ? 78 : 28)
  if (phone) {
    // The action row includes its own responsive top padding.
    const textBottom = text.offsetTop + text.offsetHeight
    const buttonsTop = actions.offsetTop + actions.offsetHeight - actions.children[0].clientHeight
    center = ((textBottom + buttonsTop) * 0.5) / height
    span = Math.max(925, (420 * width) / (buttonsTop - textBottom))
  } else {
    center = (header + (height - header - (width < 1020 ? 120 : 75)) * 0.51) / height
    span = Math.min(1410, Math.max(1180, (435 * width) / (height - header - (width < 1020 ? 120 : 75))))
  }
  last = -1
  queue()
}
function retryAtTop() {
  if (scrollY < 2) start()
}
function stop() {
  window.removeEventListener('scroll', retryAtTop)
  active = false
  request++
  root.classList.remove('playing')
  cancelAnimationFrame(frame)
  frame = 0
  baker?.destroy()
  baker = undefined
}
async function start() {
  stop()
  if (motion.matches || network?.saveData || network?.effectiveType?.includes('2g')) return
  const id = request
  try {
    image.src = '/images/baker.webp'
    await image.decode()
    if (id !== request) return
    if (scrollY >= hero.offsetHeight) {
      // Avoid shifting a deep link while decoding the optional effect.
      window.addEventListener('scroll', retryAtTop, { passive: true })
      return
    }
    baker = createBaker(canvas, image)
    active = true
    root.classList.add('playing')
    resize()
  } catch (error) {
    if (id === request) {
      console.warn('Static cover:', error)
      stop()
    }
  }
}
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault()
  stop()
})
canvas.addEventListener('webglcontextrestored', start)
motion.addEventListener('change', start)
const observer = new ResizeObserver(resize)
observer.observe(hero)
observer.observe(bar)
observer.observe(text)
document.fonts.ready.then(resize)
window.addEventListener('resize', resize)
window.addEventListener('scroll', queue, { passive: true })
start()
