import assert from 'node:assert/strict'
import { chromium, webkit, firefox } from 'playwright'
const base = (process.env.TEST_URL || 'http://localhost:4321').replace(/\/?$/, '/')
for (const engine of [chromium, webkit, firefox]) {
  const b = await engine.launch()
  const failures = []
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'no-preference',
      hasTouch: true,
    })
    p.on('pageerror', (e) => failures.push(e.message))
    p.setDefaultTimeout(7500)
    await p.goto(base)
    await p.locator('.scene.ready').waitFor()
    const forward = p.locator('.slides button').last()
    const back = p.locator('.slides button').first()
    const selected = () => p.locator('.hero').getAttribute('data-flavour')
    const scene = p.locator('.scene')
    assert.equal(await selected(), 'croissant')
    assert.equal(await p.locator('.cover').count(), 6)
    assert.equal(await p.locator('.choice').count(), 6)

    await forward.tap()
    assert.equal(await selected(), 'almond')
    await back.focus()
    await p.keyboard.press('ArrowLeft')
    assert.equal(await selected(), 'croissant')
    await p.waitForFunction(() => !document.querySelector('.flake'))
    const box = await scene.boundingBox()
    const x = box.x + box.width * 0.64,
      y = box.y + box.height * 0.52
    for (const [dx, dy, expected] of [
      [-90, 0, 'almond'],
      [7, 75, 'almond'],
      [84, 6, 'croissant'],
    ]) {
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + dx, y + dy, { steps: 5 })
      await p.mouse.up()
      assert.equal(await selected(), expected)
    }

    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.waitForFunction(() => !document.querySelector('.flake'))
    const widths = engine === chromium ? [320, 390, 480, 600, 768, 1024, 1440, 1920] : [390, 1440]
    for (const width of widths) {
      await p.setViewportSize({ width, height: width === 320 ? 568 : width < 761 ? 844 : 930 })
      const report = await p.evaluate(async () => {
        await document.fonts.ready
        const rect = (selector) => document.querySelector(selector).getBoundingClientRect()
        const initial = rect('.hero').height
        const errors = []
        for (let i = 0; i < 6; i++) {
          const image = document.querySelector('.cover.current')
          const link = document.querySelector('.caption:not([hidden])')
          if (
            getComputedStyle(image).opacity !== '1' ||
            document.querySelectorAll('.cover.current').length !== 1
          )
            errors.push('cover visibility')
          if (!new URL(link.href).searchParams.get('q').startsWith(image.alt)) errors.push('wrong link')
          if (Number(document.querySelector('.counter b').textContent) !== i + 1) errors.push('counter')
          if (innerWidth <= 760) {
            if (rect('.counter').width || rect('.hero .tagline').width) errors.push('mobile clutter')
            if (rect('.scene').height < Math.min(innerWidth * 0.85, innerHeight * 0.42))
              errors.push('small dish')
            if (
              document.querySelector('.cover:not(.current)') &&
              [...document.querySelectorAll('.cover:not(.current)')].some(
                (el) => getComputedStyle(el).opacity !== '0',
              )
            )
              errors.push('mobile neighbours')
          }
          if (Math.abs(rect('.hero').height - initial) > 1) errors.push('layout shift: ' + image.alt)
          const button = rect('.hero .button'),
            address = rect('.quick')
          if (
            button.bottom > address.top ||
            address.bottom > initial ||
            document.documentElement.scrollWidth > innerWidth + 1
          )
            errors.push('overlap')
          if (document.querySelector('.flake') || getComputedStyle(image).transitionDuration !== '0s')
            errors.push('reduced motion')
          document.querySelector('.slides button:last-child').click()
        }
        return errors
      })
      assert.deepEqual(report, [], engine.name() + ' ' + width + ': ' + report)
    }

    await p.setViewportSize({ width: 390, height: 844 })
    await back.tap()
    assert.equal(await selected(), 'lemon')
    await forward.tap()
    assert.equal(await selected(), 'croissant')
    const next = p.locator('.picks button').last()
    const index = p.locator('.picks .progress span').first()
    for (let i = 2; i <= 6; i++) {
      await next.tap()
      await index.filter({ hasText: '0' + i }).waitFor()
    }
    assert.ok(await next.isDisabled())
    await p.locator('.picks button').first().tap()
    await index.filter({ hasText: '05' }).waitFor()
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.locator('#breakfast').scrollIntoViewIfNeeded()
    await p.locator('#breakfast .layers.arrive').waitFor()
    await p.locator('#breakfast .plate').evaluate((img) => img.decode())
    assert.equal(await p.locator('#breakfast .blueberry').isVisible(), true)
    await p.locator('.hero .caption:visible').click()
    await p.locator('html.enhanced').waitFor()
    assert.deepEqual(await p.locator('li[data-key]:visible h3').allTextContents(), ['Круассан'])
    assert.deepEqual(failures, [])
    console.log(
      engine.name(),
      widths.length,
      'widths, 6 dishes, gestures, keys, motion, gallery and menu passed',
    )
  } finally {
    await b.close()
  }
}
