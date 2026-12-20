import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'

const base = process.env.TEST_URL || 'http://localhost:4321'
const branches = [
  ['106379170969', '+375291772212', 53.903647, 27.558302],
  ['210637050046', '+375293299775', 53.896436, 27.553947],
  ['210720313594', '+375296242636', 53.91468, 27.583085],
  ['192106098226', '+375293127814', 53.93397, 27.653372],
  ['174417984424', '+375291227237', 53.926223, 27.518499],
]

for (const engine of [chromium, webkit, firefox]) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 568 },
      reducedMotion: 'reduce',
      locale: 'ru-RU',
      hasTouch: true,
    })
    page.setDefaultTimeout(5000)
    const dialog = page.locator('dialog#picker')
    const options = dialog.locator('button[data-branch]')
    const hero = page.locator('.hero [data-picker]').first()
    const label = page.locator('.quick [data-label]')
    const call = page.locator('header .tools .call')
    const labels = []

    async function choose(trigger, index) {
      await trigger.tap()
      await dialog.waitFor()
      assert.equal(await options.count(), branches.length)
      assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      const option = options.nth(index)
      await option.scrollIntoViewIfNeeded()
      const box = await option.boundingBox()
      assert.ok(box && box.x >= 0 && box.x + box.width <= page.viewportSize().width + 1)
      await option.tap()
      await dialog.waitFor({ state: 'hidden' })
    }

    await page.goto(base)
    await hero.focus()
    await page.keyboard.press('Enter')
    await dialog.waitFor()
    assert.ok(await dialog.evaluate((el) => el.contains(document.activeElement)))
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    assert.ok(await hero.evaluate((el) => el === document.activeElement))

    for (const [i, [id, phone, lat, lon]] of branches.entries()) {
      await choose(hero, i)
      assert.equal(await call.getAttribute('href'), 'tel:' + phone)
      const contact = await page.locator('#visit [data-phone]').first().innerText()
      assert.equal(contact.replace(/[^+\d]/g, ''), phone)
      const map = await page.locator('#visit [data-map]').getAttribute('href')
      assert.equal(map, 'https://yandex.by/maps/org/paul/' + id + '/')
      const route = new URL(await page.locator('#visit [data-route]').getAttribute('href'))
      const target = route.searchParams.get('rtext').split('~').at(-1)
      assert.deepEqual(target.split(',').map(Number), [lat, lon])
      assert.ok(await label.isVisible())
      labels.push((await label.innerText()).trim())
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    }
    assert.ok(labels.every(Boolean))
    assert.equal(new Set(labels).size, branches.length)

    await page.setViewportSize({ width: 1280, height: 850 })
    await page.locator('.hero .cream').click()
    await page.waitForURL('**/menu/')
    const menuLabel = page.locator('.intro [data-label]')
    assert.equal((await menuLabel.innerText()).trim(), labels[4])
    const search = page.locator('input[type=search]')
    await search.fill('миндальным')
    const results = page.locator('li[data-key]:visible')
    assert.equal(await results.count(), 2)
    await choose(page.locator('.intro [data-picker]'), 1)
    assert.equal((await menuLabel.innerText()).trim(), labels[1])
    assert.equal(await call.getAttribute('href'), 'tel:' + branches[1][1])
    assert.equal(await search.inputValue(), 'миндальным')
    assert.equal(await results.count(), 2)
    await page.reload()
    await page.locator('html.enhanced').waitFor()
    assert.equal((await menuLabel.innerText()).trim(), labels[1])
    assert.equal(await search.inputValue(), 'миндальным')
    await page.goto(base)
    assert.equal((await label.innerText()).trim(), labels[1])
    console.log(engine.name(), 'all five branches, contacts, keyboard and search passed')
  } finally {
    await browser.close()
  }
}
