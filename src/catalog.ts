import { money } from './site'

const all = <T extends HTMLElement>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector))
const filters = all<HTMLAnchorElement>('[data-filter]')
const groups = all('.group')
const items = all('li[data-key]')
const input = document.querySelector<HTMLInputElement>('input[type=search]')!
const savedButton = document.querySelector<HTMLButtonElement>('.fav')!
const empty = document.querySelector<HTMLElement>('.empty')!
const status = document.querySelector<HTMLElement>('.status')!
const key = 'paul-minsk:selection-v1'
const norm = (s: string) => s.toLowerCase().replaceAll('ё', 'е').trim()
const saved = new Set<string>()
try {
  const previous = JSON.parse(localStorage.getItem(key) || '[]')
  for (const item of items)
    if (Array.isArray(previous) && previous.includes(item.dataset.key)) saved.add(item.dataset.key!)
} catch {}
let section = 'all'
const haystack = items.map((item) =>
  norm(
    item.querySelector('.food')!.textContent +
      ' ' +
      item.closest('section')!.querySelector('h2')!.textContent,
  ),
)

function render() {
  const tokens = norm(input.value).split(/\s+/)
  const favorite = section === 'saved'
  let count = 0,
    total = 0
  items.forEach((item, index) => {
    const chosen = saved.has(item.dataset.key!)
    const matches = favorite ? chosen : section === 'all' || item.closest('section')!.id === section
    item.hidden = !matches || !tokens.every((t) => haystack[index].includes(t))
    if (!item.hidden) count++
    if (chosen) total += Math.round(Number(item.dataset.price) * 100)
    item.querySelector('button')!.setAttribute('aria-pressed', String(chosen))
  })
  groups.forEach((group) => (group.hidden = !group.querySelector('li:not([hidden])')))
  filters.forEach((a) =>
    a.dataset.filter === section
      ? a.setAttribute('aria-current', 'true')
      : a.removeAttribute('aria-current'),
  )
  savedButton.setAttribute('aria-pressed', String(favorite))
  savedButton.querySelector('span')!.textContent = String(saved.size)
  status.textContent =
    favorite && count
      ? 'Итого ' + money(total / 100) + ' · По одной порции каждого блюда. Заказ не оформлен.'
      : input.value
        ? 'Найдено позиций: ' + count
        : ''
  empty.hidden = !!count
  empty.querySelector('h2')!.textContent = favorite ? 'Список пока пуст' : 'Ничего не нашли'
  empty.querySelector('p')!.textContent = favorite
    ? 'Нажмите на сердце рядом с блюдом, чтобы сохранить его здесь.'
    : 'Попробуйте другое название или сбросьте поиск.'
}
function url() {
  const u = new URL(location.pathname, location.href)
  if (section !== 'all') u.searchParams.set('section', section)
  if (input.value) u.searchParams.set('q', input.value)
  return u
}
function restore() {
  const params = new URLSearchParams(location.search)
  const s = params.get('section') || location.hash.slice(1)
  section = s === 'saved' || groups.some((g) => g.id === s) ? s : 'all'
  input.value = section === 'saved' ? '' : (params.get('q') || '').slice(0, 80)
  render()
}
function select(s: string) {
  section = s
  input.value = ''
  history.pushState({ returnToList: s === 'saved' }, '', url())
  render()
  window.scrollTo({ top: 0, behavior: 'instant' })
}
filters.forEach((a) =>
  a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    select(a.dataset.filter!)
  }),
)
input.addEventListener('input', () => {
  section = 'all'
  history.replaceState(null, '', url())
  if (scrollY > 200) document.querySelector('.results')!.scrollIntoView({ behavior: 'instant' })
  render()
})
savedButton.onclick = () => {
  if (section === 'saved' && history.state?.returnToList) history.back()
  else select(section === 'saved' ? 'all' : 'saved')
}
empty.querySelector('button')!.onclick = () => {
  select('all')
  input.focus()
}
items.forEach((item) => {
  const button = item.querySelector('button')!
  button.onclick = () => {
    const id = item.dataset.key!
    if (saved.has(id)) saved.delete(id)
    else saved.add(id)
    try {
      localStorage.setItem(key, JSON.stringify([...saved]))
    } catch {}
    render()
    if (item.hidden)
      (
        document.querySelector<HTMLButtonElement>('.group:not([hidden]) li:not([hidden]) button') ||
        savedButton
      ).focus()
  }
})
window.addEventListener('popstate', restore)
window.addEventListener('pageshow', restore)
restore()
document.documentElement.classList.add('enhanced')
const jump = document.querySelector<HTMLElement>('.jump')!
new IntersectionObserver(
  ([entry]) => {
    jump.hidden = entry.isIntersecting
  },
  { rootMargin: '350px' },
).observe(document.querySelector('.intro')!)
jump.addEventListener('click', (e) => {
  e.preventDefault()
  filters[0].focus({ preventScroll: true })
  window.scrollTo({ top: 0 })
})
