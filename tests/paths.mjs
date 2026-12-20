import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = process.argv[2] || 'dist'
const site = new URL(process.env.SITE_URL || 'http://localhost:4321/')
const read = (file) => readFileSync(join(dist, file), 'utf8')
const checked = new Set()

function verify(path, parent) {
  const url = new URL(path, parent)
  if (url.origin !== site.origin || checked.has(url.pathname)) return
  assert.ok(url.pathname.startsWith(site.pathname), 'URL outside site: ' + url)
  const file =
    url.pathname.slice(site.pathname.length) + (url.pathname.endsWith('/') ? 'index.html' : '')
  assert.ok(existsSync(join(dist, file)), 'Missing file for ' + url)
  checked.add(url.pathname)
}

for (const path of ['', 'menu/']) {
  const html = read(path + 'index.html')
  const page = new URL(path, site)
  assert.ok(html.includes('rel="canonical" href="' + page.href + '"'), 'Canonical URL: ' + page)
  for (const [, value] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) verify(value, page)
  for (const [, set] of html.matchAll(/\bsrcset="([^"]+)"/g)) {
    for (const candidate of set.split(',')) verify(candidate.trim().split(/\s+/)[0], page)
  }
  assert.ok(read('sitemap.xml').includes('<loc>' + page.href + '</loc>'))
}
assert.ok(read('robots.txt').includes('Sitemap: ' + new URL('sitemap.xml', site)))
console.log('Verified', checked.size, 'local paths at', site.href)
