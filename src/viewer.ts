import { setupSheet, openSheet } from './sheets'

export function dishViewer(toggle: (item: HTMLElement) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#dish-viewer')!
  const picture = dialog.querySelector<HTMLElement>('.picture')!
  const zoom = dialog.querySelector<HTMLButtonElement>('.zoom')!
  const full = document.querySelector<HTMLDialogElement>('#dish-zoom')!
  const viewport = full.querySelector<HTMLElement>('.zoom-window')!
  const scale = full.querySelector<HTMLButtonElement>('.scale')!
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
    dialog.querySelector('.eyebrow')!.textContent =
      row.dataset.category || row.closest('section')!.querySelector('h2')!.textContent
    dialog.querySelector('.counter')!.textContent = current + 1 + ' / ' + gallery.length
    dialog.querySelector('.portion span')!.textContent = row.querySelector('.food span')!.textContent
    dialog.querySelector('.portion strong')!.textContent = row.querySelector('.amount')!.textContent
    dialog.querySelector('.details')!.textContent = row.querySelector('.food p')?.textContent || ''
    zoom.hidden = picture.hidden = !link
    picture.replaceChildren()
    if (link) {
      // The preview stays visible until the full photo is ready, even on a slow connection.
      const source = link.querySelector('img')!
      const preview = new Image()
      preview.alt = name
      preview.src = source.currentSrc || source.src
      preview.onerror = () => {
        if (preview.src !== source.src) preview.src = source.src
        else if (picture.contains(preview)) zoom.hidden = picture.hidden = true
      }
      picture.append(preview)
      const photo = new Image()
      photo.alt = name
      photo.src = link.href
      photo
        .decode()
        .then(() => {
          if (!picture.contains(preview)) return
          // Preserve the touch target if loading finishes mid-swipe.
          preview.src = photo.src
          zoom.hidden = picture.hidden = false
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
    syncHeart()
  }
  like.onclick = () => {
    toggle(gallery[current])
    syncHeart()
  }
  function resizePhoto(enlarged: boolean) {
    viewport.classList.toggle('enlarged', enlarged)
    scale.textContent = enlarged ? 'Вписать' : 'Увеличить'
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2
    viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2
  }
  zoom.onclick = () => {
    const source = picture.querySelector('img')
    if (!source) return
    const photo = new Image()
    photo.alt = source.alt
    photo.onerror = () => {
      photo.onerror = null
      photo.src = source.src
    }
    photo.src = gallery[current].querySelector<HTMLAnchorElement>('.dish-photo')!.href
    viewport.replaceChildren(photo)
    openSheet(full)
    resizePhoto(true)
  }
  scale.onclick = () => resizePhoto(!viewport.classList.contains('enlarged'))

  let startX: number | undefined
  picture.onpointerdown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    event.preventDefault()
    startX = event.clientX
    picture.setPointerCapture(event.pointerId)
  }
  picture.onpointerup = (event) => {
    if (startX === undefined) return
    const dx = event.clientX - startX
    startX = undefined
    if (Math.abs(dx) > 44) show(dx < 0 ? 1 : -1)
    else zoom.click()
  }
  picture.onpointercancel = () => (startX = undefined)
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    show(event.key === 'ArrowRight' ? 1 : -1)
  })
  setupSheet(full)
  setupSheet(dialog, show)
  return (item: HTMLElement, rows: HTMLElement[], fromSaved = false) => {
    gallery = rows
    current = rows.indexOf(item)
    dialog.querySelector('.primary')!.textContent = fromSaved ? 'К выбору' : 'К меню'
    show(0)
    openSheet(dialog)
  }
}
