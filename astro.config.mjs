import { defineConfig } from 'astro/config'
const site = new URL(process.env.SITE_URL || 'http://localhost:4321/')
export default defineConfig({
  site: site.origin,
  base: site.pathname,
  trailingSlash: 'always',
  devToolbar: { enabled: false },
})
