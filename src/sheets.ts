// A mobile Back gesture closes the top sheet, including a dish opened from the saved list.
const stack: HTMLDialogElement[] = []
const mobile = matchMedia('(max-width: 900px)')

export function openSheet(dialog: HTMLDialogElement) {
  if (dialog.open) return
  dialog.showModal()
  dialog.scrollTop = 0
  if (mobile.matches) {
    history.pushState({ ...history.state, sheet: dialog.id }, '')
    stack.push(dialog)
  }
}

export function closeSheet(dialog: HTMLDialogElement) {
  if (!dialog.open || dialog.dataset.closing) return
  if (stack.at(-1) === dialog) {
    dialog.dataset.closing = 'true'
    history.back()
  } else dialog.close()
}

// A submitted search or category replaces the temporary entry with the new list.
export function commitSheet(dialog: HTMLDialogElement, url: URL) {
  if (stack.at(-1) === dialog) {
    stack.pop()
    history.replaceState(null, '', url)
  } else history.pushState(null, '', url)
  dialog.close()
}

window.addEventListener('popstate', () => {
  const top = stack.pop()
  if (!top) return
  delete top.dataset.closing
  top.close()
})

export function setupSheet(dialog: HTMLDialogElement, swipe?: (step: number) => void) {
  dialog.querySelectorAll<HTMLElement>('[data-close]').forEach((btn) => {
    btn.onclick = () => closeSheet(dialog)
  })
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault()
    closeSheet(dialog)
  })
  dialog.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a')
    if (
      link &&
      link.origin === location.origin &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      // Replace the temporary sheet entry so Back returns directly to the list.
      if (stack.at(-1) === dialog) {
        event.preventDefault()
        stack.pop()
        dialog.close()
        location.replace(link.href)
      } else dialog.close()
      return
    }
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      closeSheet(dialog)
  })

  let start: { x: number; y: number; canClose: boolean } | undefined
  let dragging = false
  function reset() {
    start = undefined
    dragging = false
    dialog.style.removeProperty('translate')
  }
  dialog.addEventListener(
    'touchstart',
    (event) => {
      reset()
      if (event.touches.length !== 1 || !mobile.matches) return
      const target = event.target as Element
      if (target.closest('input, [data-pan]')) return
      const finger = event.touches[0]
      const scrollable = target.closest('.dish-content,.saved-list,.panel-list,nav') || dialog
      start = { x: finger.clientX, y: finger.clientY, canClose: scrollable.scrollTop <= 0 }
    },
    { passive: true },
  )
  dialog.addEventListener(
    'touchmove',
    (event) => {
      if (!start || event.touches.length !== 1) return
      const dy = event.touches[0].clientY - start.y
      const dx = event.touches[0].clientX - start.x
      if (!dragging && start.canClose && dy > 7 && dy > Math.abs(dx) * 1.4 && event.cancelable) {
        dragging = true
      }
      if (dragging || (swipe && Math.abs(dx) > Math.abs(dy) * 1.4 && Math.abs(dx) > 8)) {
        if (event.cancelable) event.preventDefault()
        if (dragging && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          dialog.style.translate = '0 ' + Math.max(0, dy) + 'px'
      } else if (Math.abs(dy) > 10) reset()
    },
    { passive: false },
  )
  dialog.addEventListener('touchend', (event) => {
    if (!start) return
    const dx = event.changedTouches[0].clientX - start.x
    const dy = event.changedTouches[0].clientY - start.y
    if (start.canClose && dy > 64 && dy > Math.abs(dx) * 1.4) closeSheet(dialog)
    else if (!dragging && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4)
      swipe?.(dx < 0 ? 1 : -1)
    reset()
  })
  dialog.addEventListener('touchcancel', reset)
}
