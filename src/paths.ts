// Astro normalizes BASE_URL with a trailing slash (see trailingSlash in the config).
export const sitePath = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, '')

export const imageSet = (prefix: string, widths: number[]) =>
  widths.map((w) => sitePath(prefix) + '-' + w + '.webp ' + w + 'w').join(', ')
