import assert from 'node:assert/strict'
import { chromium, webkit, firefox } from 'playwright'

const base = (process.env.TEST_URL || 'http://localhost:4321').replace(/\/?$/, '/')
const sizes = [
  [320, 568],
  [375, 667],
  [768, 1024],
  [844, 390],
  [390, 844],
]
const panels = ['sections', 'search', 'selection', 'picker']

async function bottom(el) {
  await el.waitFor()
  const issue = await el.evaluate((node) => {
    const b = node.getBoundingClientRect()
    if (b.top < -1 || b.bottom > innerHeight + 1 || innerHeight - b.bottom > 20)
      return [node.id || node.className, 'bottom', b.bottom, innerHeight]
    if (b.left < -1 || b.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 2)
      return [node.id || node.className, 'overflow', innerWidth]
  })
  assert.equal(issue, undefined, JSON.stringify(issue))
}

async function grid(page) {
  await page.evaluate(() => document.fonts.ready)
  const issues = await page.evaluate(() => {
    const bad = []
    const cards = [...document.querySelectorAll('.group li[data-key]')]
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page overflow')
    const first = cards.find((card) => card.querySelector('.dish-photo'))
    const rect = first.getBoundingClientRect()
    const row = cards.filter((card) => Math.abs(card.getBoundingClientRect().top - rect.top) < 2)
    if (innerWidth <= 540 && (row.length !== 2 || rect.width < innerWidth * 0.34))
      bad.push('two-column layout')
    const photo = first.querySelector('.dish-photo').getBoundingClientRect()
    if (photo.width < Math.max(rect.width * 0.65, innerWidth * 0.23) || photo.height < 80)
      bad.push('small photo')
    for (const card of cards) {
      for (const el of [card, ...card.querySelectorAll('.food h3, .amount, .like')]) {
        if (el.scrollWidth > el.clientWidth + 2) bad.push(card.dataset.key + ' ' + el.className)
      }
    }
    return bad
  })
  assert.deepEqual(issues, [], 'grid at ' + page.viewportSize().width + ': ' + issues.join(', '))
}

// Use browser-level touch input so native scrolling competes with the viewer's gestures.
async function swipe(session, image, dx, dy) {
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const send = (type, fraction) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * fraction, y: y + dy * fraction }],
    })
  await send('touchStart', 0)
  for (const n of [0.2, 0.5, 0.8, 1]) await send('touchMove', n)
  await send('touchEnd', 1)
}

async function test(page, engine) {
  const find = (selector) => page.locator(selector)
  const viewer = find('#dish-viewer')
  const rows = find('.group li[data-key]:visible')
  const item = rows.filter({ has: find('.dish-photo') }).nth(11)
  const closed = (el) => el.waitFor({ state: 'hidden' })
  async function open(id) {
    await find('.dock [aria-controls="' + id + '"]').tap()
    const dialog = find('dialog#' + id)
    await bottom(dialog)
    return dialog
  }
  async function close(dialog) {
    const button = dialog.locator('[data-close]:visible').last()
    if (await button.count()) await button.tap()
    else await page.keyboard.press('Escape')
    await closed(dialog)
  }

  await page.goto(base + 'menu/')
  await find('html.enhanced').waitFor()
  const ids = await rows.evaluateAll((list) => list.map((item) => item.dataset.key))
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(ids.length, await find('li[data-key]').count())
  const picks = find('[data-recommended] .dish-photo')
  assert.equal(await picks.count(), 6)
  assert.equal(await rows.first().locator('h3').innerText(), 'Круассан с миндальным кремом')
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await grid(page)
    await bottom(find('.dock'))
    assert.equal(await find('.dock [aria-controls]').count(), panels.length)
    for (const id of panels) await close(await open(id))
    const menu = find('.mobile summary')
    if (await menu.isVisible()) {
      await menu.tap()
      await bottom(find('dialog#navigation'))
      await close(find('dialog#navigation'))
    }
    await item
      .locator('.dish-photo')
      .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const before = await page.evaluate(() => scrollY)
    assert.ok(before > 0, 'test should start below the top of the menu')
    await item.locator('.dish-photo').tap()
    await bottom(viewer)
    const photo = viewer.locator('.picture img')
    // The viewer swaps the thumbnail src in place. Wait for the full dish, then decode it.
    const expected = await item.locator('.dish-photo').evaluate((link) => link.href)
    await page.waitForFunction((url) => {
      const img = document.querySelector('#dish-viewer .picture img')
      return img?.src === url && img.complete && img.naturalWidth > 0
    }, expected)
    await photo.evaluate((img) => img.decode())
    const title = await item.locator('.food h3').textContent()
    assert.equal(await viewer.locator('h2').textContent(), title)
    if (width <= 390) {
      const closeButton = await viewer.locator('.dismiss').boundingBox()
      assert.ok(closeButton.x + closeButton.width <= width)
      const area = await photo.boundingBox()
      const heading = await viewer.locator('h2').boundingBox()
      assert.equal(area.width, width)
      assert.ok(area.height > width * 0.9 && heading.y < area.y + area.height)
    }
    if (width === 390 && engine === chromium) {
      const session = await page.context().newCDPSession(page)
      await swipe(session, photo, -120, 0)
      await page.waitForFunction(
        (t) => document.querySelector('#dish-viewer h2').textContent !== t,
        title,
      )
      await swipe(session, photo, 120, 0)
      await page.waitForFunction(
        (t) => document.querySelector('#dish-viewer h2').textContent === t,
        title,
      )
      await swipe(session, photo, 0, 150)
      await session.detach()
    } else await page.keyboard.press('Escape')
    await closed(viewer)
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 2, before)
  }

  const before = await page.evaluate(() => scrollY)
  await item.locator('.food h3').tap()
  await viewer.waitFor()
  const title = await viewer.locator('h2').textContent()
  assert.equal(await viewer.locator('.arrows').count(), 0)
  const zoom = find('#dish-zoom')
  await viewer.locator('.zoom').tap()
  await bottom(zoom)
  await zoom.locator('img').evaluate((img) => img.decode())
  assert.equal(await zoom.locator('img').getAttribute('alt'), title)
  assert.ok(await zoom.locator('.zoom-window').evaluate((el) => el.scrollWidth > el.clientWidth))
  await zoom.locator('.scale').tap()
  assert.ok(await zoom.locator('.zoom-window').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.goBack()
  await closed(zoom)
  assert.equal(await viewer.locator('h2').textContent(), title)
  await page.keyboard.press('ArrowRight')
  assert.notEqual(await viewer.locator('h2').textContent(), title)
  await page.keyboard.press('ArrowLeft')
  assert.equal(await viewer.locator('h2').textContent(), title)
  await viewer.locator('.like').tap()
  await page.goBack()
  await closed(viewer)
  await page.waitForFunction((y) => Math.abs(scrollY - y) < 2, before)
  assert.equal(await item.locator('.like').getAttribute('aria-pressed'), 'true')
  const price = await item.locator('.amount').innerText()
  const sections = await open('sections')
  await sections.locator('[data-section=coffee]').tap()
  await closed(sections)
  await find('#coffee.group:visible').waitFor()
  assert.equal(await find('.group:visible').count(), 1)
  assert.equal(await picks.count(), 0)
  assert.equal(await find('#coffee [data-pick]:visible').count(), 1)
  const search = await open('search')
  const input = search.locator('form input[type=search]')
  await input.fill('миндальным')
  await input.press('Enter')
  await page.waitForURL((u) => u.searchParams.get('q') === 'миндальным')
  await closed(search)
  assert.equal(await rows.count(), 2)
  await rows.first().locator('.like').tap()
  const picker = await open('picker')
  const places = picker.locator('.place[data-branch]')
  assert.equal(await places.count(), 5)
  await places.nth(1).tap()
  await closed(picker)
  await page.reload()
  await find('html.enhanced').waitFor()
  assert.equal(await rows.count(), 2)
  assert.equal(await places.nth(1).getAttribute('aria-pressed'), 'true')
  const saved = await open('selection')
  const chosen = saved.locator('[data-saved]')
  assert.equal(await chosen.count(), 2)
  const cents = (text) => Math.round(parseFloat(text.replace(',', '.')) * 100)
  const amount = cents(await rows.first().locator('.amount').innerText())
  const total = async () => cents((await saved.locator('.total').innerText()).replace(/^\D+/, ''))
  assert.equal(await total(), amount + cents(price))
  await chosen.filter({ hasText: 'миндальным' }).locator('.like').tap()
  assert.equal(await chosen.count(), 1)
  assert.equal(await total(), cents(price))
  await chosen.locator('button').first().tap()
  await bottom(viewer)
  await viewer.locator('.like').tap()
  await close(viewer)
  await saved.locator('.saved-empty').waitFor()
  await close(saved)
  assert.equal(await rows.first().locator('.like').getAttribute('aria-pressed'), 'false')
  await open('search')
  await input.fill('другой запрос')
  await page.keyboard.press('Escape')
  await closed(search)
  assert.equal(await rows.count(), 2)
  await open('search')
  await input.fill('неттакогоблюда')
  await input.press('Enter')
  await find('.empty button').tap()
  const plain = find('.group li:not(:has(.dish-photo))').first()
  assert.equal(await rows.count(), ids.length)
  assert.equal(await picks.count(), 6)
  await plain.locator('h3').tap()
  await bottom(viewer)
  assert.equal(await viewer.locator('h2').textContent(), await plain.locator('h3').textContent())
  assert.equal(await viewer.locator('.picture img').count(), 0)
  assert.equal(await viewer.locator('.zoom').isVisible(), false)
  await close(viewer)
}

for (const engine of [chromium, webkit, firefox]) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage({ locale: 'ru-RU', hasTouch: true, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(10000)
    page.setDefaultNavigationTimeout(30000)
    await test(page, engine)
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'mobile menu, sheets, gestures and saved items passed')
  } finally {
    await browser.close()
  }
}
