import { branches, defaultBranch, type Branch } from './site'

const all = <T extends HTMLElement = HTMLElement>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector))
const picker = document.querySelector<HTMLDialogElement>('#picker')!
const key = 'paul-minsk:branch'
const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Europe/Minsk' })
let selected = defaultBranch
const options = all('[data-branch]')
const photo = document.querySelector<HTMLImageElement>('[data-branch-photo]')
const announcement = document.getElementById('branch-announcement')!

photo?.addEventListener('load', () => {
  if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    photo.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
  }
})

function today(b: Branch) {
  const weekend = ['Sat', 'Sun'].includes(day.format(new Date()))
  const h = (weekend && b.hours[1]) || b.hours[0]
  return h.open + ' – ' + h.close
}
function refreshDay() {
  const el = document.getElementById('today')
  if (el) {
    const prefix = document.createElement('span')
    prefix.className = 'prefix'
    prefix.textContent = 'Сегодня · '
    el.replaceChildren(prefix, today(selected))
  }
  for (const b of branches) {
    const row = picker.querySelector<HTMLElement>('[data-schedule="' + b.id + '"]')!
    row.textContent = 'Сегодня · ' + today(b)
  }
}
function render(b: Branch) {
  selected = b
  for (const [selector, value] of Object.entries({
    '[data-label]': b.label,
    '[data-branch-number]': String(branches.indexOf(b) + 1).padStart(2, '0'),
    '[data-phone]': b.phone,
    '[data-street]': b.street,
    '[data-landmark]': b.landmark,
  }))
    all(selector).forEach((el) => (el.textContent = value))
  for (const [selector, value] of Object.entries({
    '[data-tel]': b.tel,
    '[data-map]': b.map,
    '[data-route]': b.route,
  }))
    all<HTMLAnchorElement>(selector).forEach((el) => {
      el.href = value
      if (el.hasAttribute('data-tel'))
        el.setAttribute('aria-label', 'Позвонить в PAUL · ' + b.label + ' · ' + b.phone)
    })
  all('[data-hours]').forEach((box) =>
    box.replaceChildren(
      ...b.hours.map((h) => {
        const row = document.createElement('div')
        for (const text of [h.days, h.open + ' – ' + h.close]) {
          const cell = document.createElement('span')
          cell.textContent = text
          row.append(cell)
        }
        return row
      }),
    ),
  )
  if (photo && photo.getAttribute('src') !== b.photo + '-1080.webp') {
    photo.alt = b.alt
    photo.srcset = b.photo + '-600.webp 600w, ' + b.photo + '-1080.webp 1080w'
    photo.src = b.photo + '-1080.webp'
  }
  options.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.branch === b.id)))
  all('[data-mall]').forEach((el) => (el.hidden = b.street.includes(b.label)))
  all('[data-breakfast-note]').forEach((el) => (el.hidden = b.breakfast))
  refreshDay()
}
function restore() {
  let id: string | null
  try {
    id = localStorage.getItem(key)
  } catch {
    id = selected.id
  }
  const b = branches.find((item) => item.id === id) || defaultBranch
  if (b !== selected || !options[0].hasAttribute('aria-pressed')) render(b)
}
options.forEach((btn) => {
  // Without JS, pins are ordinary links to the corresponding contact entry.
  if (btn.matches('a')) {
    btn.setAttribute('role', 'button')
    btn.addEventListener('keydown', (event) => {
      if (event.key === ' ') {
        event.preventDefault()
        btn.click()
      }
    })
  }
  btn.addEventListener('click', (event) => {
    event.preventDefault()
    const b = branches.find((item) => item.id === btn.dataset.branch)!
    render(b)
    try {
      localStorage.setItem(key, b.id)
    } catch {
      /* Сохраняем выбор в открытой вкладке. */
    }
    picker.close()
    announcement.textContent = 'Выбрана пекарня PAUL · ' + b.label
  })
})
all('[data-picker]').forEach((el) => {
  el.setAttribute('aria-haspopup', 'dialog')
  el.setAttribute('aria-controls', picker.id)
  el.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    picker.showModal()
  })
})
picker.querySelector('button')!.onclick = () => picker.close()
picker.querySelector('.on-map')!.addEventListener('click', () => picker.close())
picker.addEventListener('click', (e) => {
  if (e.target !== picker) return
  const { left, right, top, bottom } = picker.getBoundingClientRect()
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) picker.close()
})
restore()
window.addEventListener('pageshow', restore)
window.addEventListener('storage', (e) => {
  if (e.key === key || !e.key) restore()
})
document.addEventListener('visibilitychange', refreshDay)
setInterval(refreshDay, 60000)
document.documentElement.classList.add('has-branches')
