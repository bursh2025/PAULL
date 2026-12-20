import assert from 'node:assert/strict'
import { chromium, webkit, firefox } from 'playwright'
import { mkdirSync } from 'node:fs'
const base = process.env.TEST_URL || 'http://localhost:4321'
mkdirSync('screenshots', { recursive: true })
const failures = []
for (const engine of [chromium, webkit, firefox]) {
  const b = await engine.launch()
  try {
    for (const width of engine === chromium ? [320, 390, 600, 768, 1024, 1440, 1920] : [390, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: width === 320 ? 568 : width < 760 ? 844 : 930 },
        reducedMotion: 'no-preference',
        hasTouch: width < 760,
      })
      p.on('pageerror', (e) => failures.push(e.message))
      p.setDefaultTimeout(5000)
      await p.goto(base)
      await p.waitForSelector('.playing')
      await p.evaluate(() => document.fonts.ready)
      const length = await p.evaluate(
        () =>
          parseFloat(document.querySelector('.journey').style.getPropertyValue('--track')) +
          document.querySelector('.bar').offsetHeight,
      )
      async function jump(value) {
        await p.evaluate(
          async (top) => {
            window.scrollTo({ top, behavior: 'instant' })
            for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r))
          },
          Math.round(length * value),
        )
      }
      for (const pos of [0.32, 0.54, 0.91]) {
        await jump(pos)
        const state = await p.evaluate(() => {
          const a = document.querySelector('.hero .cream').getBoundingClientRect()
          const quick = document.querySelector('.quick').getBoundingClientRect()
          return [
            getComputedStyle(document.querySelector('canvas')).opacity,
            document.documentElement.scrollWidth <= innerWidth,
            a.right <= quick.left || a.bottom <= quick.top,
            document.querySelector('.playing') !== null,
          ]
        })
        assert.deepEqual(
          state,
          ['1', true, true, true],
          engine.name() + ' ' + width + ' ' + pos + ' ' + state,
        )
        if (engine === chromium && [390, 1440].includes(width))
          await p.screenshot({
            path: 'screenshots/tear-' + width + '-' + Math.round(pos * 100) + '.jpg',
            quality: 92,
          })
      }
      await jump(0)
      assert.equal(await p.locator('.pastry').evaluate((c) => getComputedStyle(c).opacity), '0')
      await jump(0.96)
      await p.locator('.hours summary').click()
      await p.locator('.timebox').waitFor()
      await p.keyboard.press('Escape')
      await p.locator('.hero .outline').click()
      await p.locator('#picker').waitFor()
      await p.keyboard.press('Escape')
      await p.locator('.quick a').click()
      await p.waitForURL('**/#visit')
      await p.waitForFunction(
        () => document.querySelector('#visit').getBoundingClientRect().top < innerHeight,
      )
      await jump(0)
      await p.emulateMedia({ reducedMotion: 'reduce' })
      await p.locator('.playing').waitFor({ state: 'detached' })
      await p.locator('.hero .cream').click()
      await p.waitForURL('**/menu/')
      await p.close()
      console.log(engine.name(), width, 'passed')
    }
    if (engine === chromium) {
      const p = await b.newPage()
      await p.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null
      })
      await p.goto(base)
      await p.waitForLoadState('networkidle')
      assert.equal(await p.locator('.playing').count(), 0)
      await p.locator('.hero .cream').click()
      await p.waitForURL('**/menu/')
    }
  } finally {
    await b.close()
  }
}
assert.deepEqual(failures, [])
