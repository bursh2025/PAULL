import { openSheet, setupSheet, commitSheet, closeSheet } from './sheets'
import { dishViewer } from './viewer'
import { money } from './site'

const all = <T extends HTMLElement>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector))
const filters = all<HTMLAnchorElement>('[data-filter]')
const groups = all('.group[id]')
const items = all('li[data-key]')
const recommended = document.querySelector<HTMLElement>('[data-recommended]')!
// Move the actual cards, preserving their position, click handlers and saved state.
const picks = items
  .filter((item) => item.dataset.pick !== undefined)
  .sort((a, b) => Number(a.dataset.pick) - Number(b.dataset.pick))
  .map((item) => {
    item.dataset.category = item.closest('section')!.querySelector('h2')!.textContent!
    const marker = document.createComment('')
    item.before(marker)
    return { item, marker }
  })
const input = document.querySelector<HTMLInputElement>('.controls input')!
const savedButton = document.querySelector<HTMLButtonElement>('.fav')!
const empty = document.querySelector<HTMLElement>('.empty')!
const status = document.querySelector<HTMLElement>('.status')!
const selection = document.querySelector<HTMLDialogElement>('#selection')!
const savedList = selection.querySelector<HTMLElement>('.saved-list')!
const badge = document.querySelector<HTMLElement>('.dock [aria-controls=selection] span')!
const search = document.querySelector<HTMLDialogElement>('#search')!
const query = search.querySelector('input')!
const sections = document.querySelector<HTMLDialogElement>('#sections')!
const choices = all<HTMLButtonElement>('[data-section]')
const clear = document.querySelector<HTMLButtonElement>('.clear')!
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

const matchesQuery = (text: string, tokens: string[]) => tokens.every((word) => text.includes(word))

function render() {
  const term = norm(input.value)
  const tokens = term.split(/\s+/)
  const showPicks = section === 'all' && !term && picks.length > 0
  if (recommended.hidden === showPicks) {
    recommended.hidden = !showPicks
    for (const { item, marker } of picks) {
      if (showPicks) recommended.querySelector('ul')!.append(item)
      else marker.after(item)
    }
  }
  const favorite = section === 'saved'
  let count = 0,
    total = 0
  items.forEach((item, index) => {
    const chosen = saved.has(item.dataset.key!)
    const matches = favorite ? chosen : section === 'all' || item.closest('section')!.id === section
    item.hidden = !matches || !matchesQuery(haystack[index], tokens)
    if (!item.hidden) count++
    if (chosen) total += Math.round(Number(item.dataset.price) * 100)
    item.querySelector('.like')!.setAttribute('aria-pressed', String(chosen))
  })
  groups.forEach((group) => (group.hidden = !group.querySelector('li:not([hidden])')))
  filters.forEach((a) =>
    a.dataset.filter === section
      ? a.setAttribute('aria-current', 'true')
      : a.removeAttribute('aria-current'),
  )
  choices.forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.section === section)),
  )
  badge.hidden = !saved.size
  badge.textContent = String(saved.size)
  selection.querySelector<HTMLElement>('.saved-empty')!.hidden = !!saved.size
  selection.querySelector<HTMLElement>('.subtotal')!.hidden = !saved.size
  selection.querySelector('.total')!.textContent = 'Итого ' + money(total / 100)
  clear.hidden = !input.value && !favorite
  savedButton.setAttribute('aria-pressed', String(favorite))
  savedButton.querySelector('span')!.textContent = String(saved.size)
  status.textContent =
    favorite && count
      ? 'Итого ' + money(total / 100) + ' · По одной порции каждого блюда. Заказ не оформлен.'
      : input.value
        ? '«' + input.value + '» · ' + count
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
  centerFilter()
}

function centerFilter() {
  const active = filters.find((link) => link.hasAttribute('aria-current'))
  if (!active) return
  const strip = active.parentElement!
  strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2
}

function select(s: string, panel?: HTMLDialogElement, value = '') {
  section = s
  input.value = value
  if (panel) commitSheet(panel, url())
  else history.pushState({ returnToList: s === 'saved' }, '', url())
  render()
  centerFilter()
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
clear.onclick = () => select('all')
empty.querySelector('button')!.onclick = () => {
  select('all')
  if (input.offsetWidth) input.focus()
}

function toggle(item: HTMLElement) {
  const id = item.dataset.key!
  if (saved.has(id)) saved.delete(id)
  else saved.add(id)
  try {
    localStorage.setItem(key, JSON.stringify([...saved]))
  } catch {}
  render()
  if (selection.open) renderSaved()
}

const view = dishViewer(toggle)
items.forEach((item) => {
  const button = item.querySelector<HTMLButtonElement>('.like')!
  button.onclick = () => {
    toggle(item)
    if (item.hidden)
      (
        document.querySelector<HTMLButtonElement>('.group:not([hidden]) li:not([hidden]) .like') ||
        savedButton
      ).focus()
  }
  const link = item.querySelector('.dish-photo')
  if (!link) {
    const title = item.querySelector('h3')!
    const trigger = document.createElement('button')
    trigger.textContent = title.textContent
    trigger.setAttribute('aria-haspopup', 'dialog')
    title.replaceChildren(trigger)
  }
  item.addEventListener('click', (event) => {
    if (
      button.contains(event.target as Node) ||
      event.ctrlKey ||
      event.shiftKey ||
      event.metaKey ||
      event.altKey
    )
      return
    event.preventDefault()
    view(item, all('.group li[data-key]:not([hidden])'))
  })
})

function renderSaved() {
  const selected = items.filter((item) => saved.has(item.dataset.key!))
  const rows = selected.map((item, index) => {
    const row = document.createElement('div')
    row.dataset.saved = item.dataset.key!
    const open = document.createElement('button')
    open.setAttribute('aria-haspopup', 'dialog')
    const name = document.createElement('span')
    name.textContent = item.querySelector('h3')!.textContent
    const amount = document.createElement('small')
    amount.textContent =
      item.querySelector('.food span')!.textContent + ' · ' + item.querySelector('.amount')!.textContent
    const photo = item.querySelector('img')
    if (photo) {
      const thumb = new Image()
      thumb.alt = ''
      thumb.src = photo.src
      open.append(thumb)
    }
    open.append(name, amount)
    open.onclick = () => view(item, selected, true)
    const remove = item.querySelector('.like')!.cloneNode(true) as HTMLButtonElement
    remove.setAttribute('aria-label', 'Убрать из выбора — ' + name.textContent)
    remove.onclick = () => {
      toggle(item)
      const next = savedList.querySelectorAll<HTMLButtonElement>('.like')
      ;(
        next[index] ||
        next[index - 1] ||
        selection.querySelector<HTMLButtonElement>('[data-close]')!
      ).focus()
    }
    row.append(open, remove)
    return row
  })
  savedList.replaceChildren(...rows)
}

function previewSearch() {
  const tokens = norm(query.value).split(/\s+/)
  const count = haystack.filter((entry) => matchesQuery(entry, tokens)).length
  search.querySelector('[type=submit]')!.textContent = !query.value.trim()
    ? 'Показать всё'
    : count
      ? 'Показать · ' + count
      : 'Нет совпадений'
}
query.oninput = previewSearch
query.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !event.isComposing) {
    event.preventDefault()
    closeSheet(search)
  }
})
search.querySelector('form')!.onsubmit = (e) => {
  e.preventDefault()
  select('all', search, query.value.trim())
}
choices.forEach((btn) => {
  btn.onclick = () => select(btn.dataset.section!, sections)
})
const navigation = document.querySelector<HTMLDialogElement>('#navigation')!
const summary = document.querySelector<HTMLElement>('header .mobile summary')!
navigation.querySelector('.sheet-actions')!.before(document.querySelector('header .mobile nav')!)
summary.setAttribute('aria-haspopup', 'dialog')
summary.setAttribute('aria-controls', navigation.id)
summary.onclick = (event) => {
  event.preventDefault()
  openSheet(navigation)
}

for (const panel of [sections, search, selection, navigation]) setupSheet(panel)
all<HTMLButtonElement>('.dock button:not([data-picker])').forEach((btn) => {
  btn.onclick = () => {
    const panel = document.getElementById(btn.getAttribute('aria-controls')!) as HTMLDialogElement
    if (panel === search) {
      query.value = input.value
      previewSearch()
    }
    if (panel === selection) renderSaved()
    openSheet(panel)
    if (panel === selection) savedList.scrollTop = 0
    if (panel === search) {
      query.select()
      fitSearch()
    }
  }
})
// Keep the input and submit button above the virtual keyboard, including iOS Safari.
const viewport = window.visualViewport
function fitSearch() {
  if (!viewport || !search.open || viewport.scale !== 1) return
  search.style.bottom = Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + 'px'
  search.style.maxHeight = viewport.height + 'px'
}
if (viewport) {
  viewport.addEventListener('resize', fitSearch)
  viewport.addEventListener('scroll', fitSearch)
}
window.addEventListener('popstate', restore)
window.addEventListener('pageshow', restore)
restore()
document.documentElement.classList.add('enhanced')
