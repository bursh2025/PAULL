import type { APIRoute } from 'astro'
import sharp from 'sharp'
import photos from '../../../../dish-photos.json'

// Generate the middle resolution at build time. Keep the originals for the viewer.
export function getStaticPaths() {
  const files = new Set(Object.values(photos).map(({ file }) => file))
  return [...files].map((file) => ({ params: { file } }))
}

export const GET: APIRoute = async ({ params }) => {
  const image = await sharp('public/images/dishes/large/' + params.file)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 79 })
    .toBuffer()
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } })
}
