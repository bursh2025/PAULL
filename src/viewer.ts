import { setupSheet, openSheet } from './sheets'

export function dishViewer(toggle: (item: HTMLElement) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#dish-viewer')!
  const picture = dialog.querySelector<HTMLElement>('.picture')!
  const arrows = dialog.querySelector<HTMLElement>('.arrows')!
  const like = dialog.querySelector<HTMLButtonElement>('.like')!
  let current = 0
  let gallery: HTMLElement[] = []
  function syncHeart() {
    const chosen = gallery[current].querySelector('.like')!.getAttribute('aria-pressed')!
    like.setAttribute('aria-pressed', chosen)
    like.setAttribute('aria-label', chosen === 'true' ? 'Убрать из выбора' : 'В мой выбор')
  }
  function show(step: number) {
    current = (current + step + gallery.length) % gallery.length
    const row = gallery[current]
    const link = row.querySelector<HTMLAnchorElement>('.dish-photo')
    const name = row.querySelector('h3')!.textContent!
    dialog.querySelector('h2')!.textContent = name
    dialog.querySelector('.eyebrow')!.textContent = row
      .closest('section')!
      .querySelector('h2')!.textContent
    dialog.querySelector('.counter')!.textContent = current + 1 + ' / ' + gallery.length
    dialog.querySelector('.portion span')!.textContent = row.querySelector('.food span')!.textContent
    dialog.querySelector('.portion strong')!.textContent = row.querySelector('.amount')!.textContent
    dialog.querySelector('.details')!.textContent = row.querySelector('.food p')?.textContent || ''
    picture.hidden = !link
    picture.replaceChildren()
    if (link) {
      // The preview stays visible until the full photo is ready, even on a slow connection.
      const source = link.querySelector('img')!
      const preview = new Image()
      preview.alt = name
      preview.src = source.currentSrc || source.src
      preview.onerror = () => {
        if (preview.src !== source.src) preview.src = source.src
        else if (picture.contains(preview)) picture.hidden = true
      }
      picture.append(preview)
      const photo = new Image()
      photo.alt = name
      photo.src = link.href
      photo
        .decode()
        .then(() => {
          if (!picture.contains(preview)) return
          preview.replaceWith(photo)
          picture.hidden = false
        })
        .catch(() => {})
    }
    const content = dialog.querySelector<HTMLElement>('.dish-content')!
    content.scrollTop = 0
    if (step && matchMedia('(prefers-reduced-motion:no-preference)').matches) {
      content.getAnimations().forEach((animation) => animation.cancel())
      content.animate(
        [
          { opacity: 0.6, transform: 'translateX(' + step * 30 + 'px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 180, easing: 'ease-out' },
      )
    }
    arrows.hidden = gallery.length < 2
    syncHeart()
  }
  like.onclick = () => {
    toggle(gallery[current])
    syncHeart()
  }
  arrows.querySelectorAll('button').forEach((btn, i) => (btn.onclick = () => show(i ? 1 : -1)))
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') show(1)
    if (event.key === 'ArrowLeft') show(-1)
  })
  setupSheet(dialog, show)
  return (item: HTMLElement, rows: HTMLElement[], fromSaved = false) => {
    gallery = rows
    current = rows.indexOf(item)
    dialog.querySelector('.primary')!.textContent = fromSaved ? 'К выбору' : 'К меню'
    show(0)
    openSheet(dialog)
  }
}
