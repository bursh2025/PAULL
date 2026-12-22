import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'
import { mkdirSync } from 'node:fs'
const base = (process.env.TEST_URL || 'http://localhost:4321').replace(/\/?$/, '/')
mkdirSync('screenshots', { recursive: true })
const failures = []
for (const engine of [chromium, webkit, firefox]) {
  const name = engine.name()
  const browser = await engine.launch()
  const page = async (width, height, options = {}) => {
    const p = await browser.newPage({
      viewport: { width, height },
      locale: 'ru-RU',
      reducedMotion: 'reduce',
      ...options,
    })
    p.setDefaultTimeout(4500)
    p.setDefaultNavigationTimeout(30000)
    p.on('pageerror', (err) => failures.push(name + ' ' + err))
    p.on('response', (res) => {
      if (res.status() >= 400) failures.push(name + ' ' + res.url() + ' ' + res.status())
    })
    p.on('console', (m) => {
      if (m.type() === 'error' && !p.url().includes('test=broken')) failures.push(name + ' ' + m.text())
    })
    return p
  }
  async function size(p) {
    await p.evaluate(() => document.fonts.ready)
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.ok(
      overflow <= 1,
      name + ' ' + p.url() + ' ' + p.viewportSize().width + ' overflow ' + overflow,
    )
  }
  try {
    const widths =
      engine === chromium
        ? [320, 360, 375, 390, 430, 540, 640, 760, 768, 900, 1024, 1101, 1280, 1440, 1920]
        : [320, 390, 768, 1440]
    for (const width of widths) {
      const p = await page(width, width === 320 ? 568 : width < 760 ? 844 : 940)
      await p.goto(base)
      await size(p)
      assert.equal(await p.locator('h1').count(), 1)
      await p.evaluate(async () => {
        for (const img of document.images) {
          img.loading = 'eager'
          await img.decode()
        }
      })
      const over = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.quick,.bar,.headline,.actions,.section-head,.choice,.split,.when',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 3)
          .map((e) => e.className),
      )
      assert.deepEqual(over, [], name + ' ' + width + ' check widths: ' + over.join(', '))
      if (engine === chromium && [320, 390, 768, 1280, 1440].includes(width)) {
        await p.screenshot({ path: 'screenshots/home-' + width + '.png' })
        if ([390, 1440].includes(width))
          await p.screenshot({
            path: 'screenshots/full-' + width + '.png',
            fullPage: true,
          })
      }
      await p.goto(base + 'menu/')
      await size(p)
      await p.locator('html.enhanced').waitFor()
      if (engine === chromium && [390, 1440].includes(width))
        await p.screenshot({ path: 'screenshots/menu-' + width + '.png' })
      await p.close()
    }
    const p = await page(390, 830, { hasTouch: true })
    await p.goto(base)
    await p.locator('.mobile summary').tap()
    await p.locator('.mobile nav a').nth(1).tap()
    await p.waitForURL('**/#breakfast')
    assert.equal(await p.locator('.mobile').getAttribute('open'), null)
    await p.locator('#breakfast .button').tap()
    await p.waitForURL('**/?section=breakfast')
    assert.equal(await p.locator('.group:visible').count(), 1)
    const search = p.locator('.controls input[type=search]')
    const zoom = p.locator('.dish-photo:visible').first()
    await zoom.tap()
    const viewer = p.locator('#dish-viewer')
    await viewer.waitFor()
    await viewer.locator('img').evaluate((img) => img.decode())
    const title = await viewer.locator('h2').textContent()
    await p.keyboard.press('ArrowRight')
    assert.notEqual(await viewer.locator('h2').textContent(), title)
    await p.keyboard.press('Escape')
    await viewer.waitFor({ state: 'hidden' })
    assert.equal(await p.locator('.group:visible').count(), 1)
    // Continue through the separate desktop controls, including history after reload.
    await p.setViewportSize({ width: 1024, height: 830 })
    await search.fill('неттакогоблюда')
    await p.locator('.empty button').click()
    const count = await p.locator('li[data-key]:visible').count()
    assert.ok(count > 100)
    await search.fill('миндальным')
    assert.equal(await p.locator('li:visible').count(), 2)
    await p.locator('li:visible .like').first().tap()
    await p.locator('.fav').tap()
    await p.locator('.status').filter({ hasText: '9,90' }).waitFor()
    await p.reload()
    await p.locator('.status').filter({ hasText: '9,90' }).waitFor()
    await p.goBack()
    await p.waitForFunction(() => document.querySelector('input').value === 'миндальным')
    await p.locator('[data-filter=coffee]').click()
    await p.locator('li:visible .like').first().click()
    await p.locator('.fav').click()
    await p.locator('.status').filter({ hasText: '14,90' }).waitFor()
    await p.locator('li:visible .like').first().tap()
    await p.locator('li:visible .like').first().tap()
    await p.locator('.empty').filter({ hasText: 'Список пока пуст' }).waitFor()
    await p.setViewportSize({ width: 390, height: 830 })
    await p.goto(base)
    await p.locator('.mobile summary').focus()
    await p.keyboard.press('Enter')
    await p.keyboard.press('Escape')
    assert.ok(
      await p
        .locator('.mobile summary')
        .evaluate((el) => el === document.activeElement && !el.parentElement.open),
    )
    await p.locator('.hours summary').click()
    await p.locator('.timebox').waitFor()
    await p.keyboard.press('Escape')
    assert.ok(await p.locator('.timebox').isHidden())
    await p.locator('.slides button').last().click()
    assert.equal(await p.locator('.slides b').textContent(), '02')
    await p.locator('.slides button').first().click()
    assert.equal(await p.locator('.slides b').textContent(), '01')
    await p.locator('.quick a').click()
    await p.locator('#picker').waitFor()
    await p.keyboard.press('Escape')
    await p.locator('footer nav a').last().click()
    await p.waitForURL('**/#visit')
    assert.match(await p.locator('#visit .button').getAttribute('href'), /53.903647%2C27.558302/)
    assert.equal(await p.locator('#visit [data-tel]').getAttribute('href'), 'tel:+375291772212')
    await p.setViewportSize({ width: 844, height: 390 })
    await p.evaluate(() => (document.documentElement.style.fontSize = '125%'))
    await size(p)
    await p.locator('header nav a').first().click()
    await p.waitForURL('**/menu/')
    await size(p)
    await p.close()
    const no = await page(360, 680, { javaScriptEnabled: false })
    await no.goto(base)
    await no.locator('.hero [data-picker]').click()
    assert.equal(await no.locator('#addresses article:visible').count(), 5)
    await no.locator('.hero .cream').click()
    await no.waitForURL('**/menu/', { waitUntil: 'load' })
    assert.equal(await no.locator('.group:visible').count(), 8)
    assert.equal(await no.locator('.like:visible').count(), 0)
    await no.close()
    console.log(name, widths.length, 'widths,', count, 'items, complete')
    if (engine === chromium) {
      const slow = await page(390, 700, { reducedMotion: 'no-preference' })
      await slow.route('**/images/**', async (r) => {
        await new Promise((resolve) => setTimeout(resolve, 300))
        return r.abort()
      })
      await slow.goto(base + '?test=broken', { waitUntil: 'networkidle' })
      assert.equal(await slow.locator('.cover.current').evaluate((img) => img.naturalWidth), 0)
      // Only the home page is under simulated image failure.
      await slow.unroute('**/images/**')
      await size(slow)
      assert.ok(await slow.locator('h1').isVisible())
      await slow.locator('.hero .cream').click()
      await slow.waitForURL('**/menu/')
    }
  } catch (err) {
    console.error(name, err)
    failures.push(name + ' failed')
  } finally {
    await browser.close()
  }
}
assert.deepEqual(failures, [])
