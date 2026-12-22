const hero = document.querySelector<HTMLElement>('.hero')!
const scene = hero.querySelector<HTMLElement>('.scene')!
const covers = Array.from(scene.querySelectorAll<HTMLImageElement>('.cover'))
const captions = Array.from(hero.querySelectorAll<HTMLAnchorElement>('.caption'))
const slides = hero.querySelector<HTMLElement>('.slides')!
const counter = slides.querySelector<HTMLElement>('.counter')!
const count = covers.length
const sizes = covers[0].sizes
const motion = matchMedia('(prefers-reduced-motion: no-preference)')
let current = 0

// A short spray of crust. Each fragment follows its own arc and stops after landing.
function scatter(direction: number) {
  if (!motion.matches || !Element.prototype.animate || matchMedia('(max-width: 760px)').matches) return
  const width = scene.clientWidth
  const duration = direction ? 850 : 1100
  scene.querySelectorAll('.flake').forEach((el) => el.remove())
  for (let i = 0; i < 10; i++) {
    const flake = document.createElement('i')
    flake.className = 'flake'
    const side = i % 2 ? 1 : -1
    const speed = side * (0.09 + Math.random() * 0.13) - direction * 0.045
    const rise = 0.14 + Math.random() * 0.25
    flake.style.cssText =
      'left:' +
      (50 + side * (11 + Math.random() * 17)) +
      '%;top:' +
      (38 + Math.random() * 20) +
      '%;width:' +
      (0.45 + Math.random() * 0.83) +
      '%'
    scene.append(flake)
    const frames = Array.from({ length: 13 }, (_, n) => {
      const t = n / 12
      const x = width * speed * t
      const y = width * (0.58 * t * t - rise * t)
      const z = width * side * 0.17 * t
      return {
        opacity: Math.min(1, t * 6, (1 - t) * 3),
        transform: `translate3d(${x}px, ${y}px, ${z}px) rotateY(${i * 30 + t * 285}deg) rotateZ(${t * side * 240}deg)`,
      }
    })
    flake.animate(frames, { duration: duration + i * 20, delay: i * 14, fill: 'both' }).onfinish = () =>
      flake.remove()
  }
}

function show(delta: number) {
  const followFocus = captions[current].matches(':focus')
  current = (current + delta + count) % count
  hero.dataset.flavour = covers[current].dataset.file
  covers.forEach((photo, i) => {
    const offset = (i - current + count) % count
    photo.classList.toggle('previous', offset === count - 1)
    photo.classList.toggle('current', offset === 0)
    photo.classList.toggle('next', offset === 1)
    if (offset === 0) photo.sizes = sizes
    captions[i].hidden = offset !== 0
  })
  if (followFocus) captions[current].focus({ preventScroll: true })
  counter.style.setProperty('--position', String(current))
  counter.querySelector('b')!.textContent = String(current + 1).padStart(2, '0')
  if (delta && !['cappuccino', 'syrniki'].includes(hero.dataset.flavour!)) scatter(delta)
}
slides.querySelectorAll('button').forEach((button, i) => {
  button.onclick = () => show(i ? 1 : -1)
  button.hidden = false
})
slides.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    show(event.key === 'ArrowRight' ? 1 : -1)
  }
})
counter.style.setProperty('--count', String(count))
counter.hidden = false
show(0)
requestAnimationFrame(() => scene.classList.add('ready'))
covers[0]
  .decode()
  .then(() => {
    if (!current && scene.getBoundingClientRect().bottom > 0) scatter(0)
  })
  .catch(() => {
    /* Keep the title, prices and links usable without images. */
  })

// Native vertical scrolling and pinch zoom remain available on the image.
const turntable = scene.querySelector<HTMLElement>('.turntable')!
let drag: PointerEvent | undefined
function release() {
  drag = undefined
  scene.classList.remove('dragging')
  turntable.style.removeProperty('translate')
}
scene.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return
  drag = event
  scene.setPointerCapture(event.pointerId)
})
scene.addEventListener('pointermove', (event) => {
  if (!motion.matches || drag?.pointerId !== event.pointerId) return
  const dx = event.clientX - drag.clientX
  if (Math.abs(dx) < 4) return
  scene.classList.add('dragging')
  turntable.style.translate = Math.max(-55, Math.min(55, dx * 0.32)) + 'px'
})
scene.addEventListener('pointerup', (event) => {
  if (event.pointerId !== drag?.pointerId) return
  const dx = event.clientX - drag.clientX
  const dy = event.clientY - drag.clientY
  release()
  if (Math.abs(dx) > Math.max(38, Math.abs(dy) * 1.5)) show(dx < 0 ? 1 : -1)
})
scene.addEventListener('pointercancel', release)
scene.addEventListener('lostpointercapture', release)
motion.addEventListener('change', () => {
  if (!motion.matches) scene.querySelectorAll('.flake').forEach((el) => el.remove())
})
