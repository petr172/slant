// Přidá jednu fotku jako nový řádek na konec galerie case study.
// Fotku zmenší (max 1920 px delší strana, bez zvětšení), uloží jako JPG q82 bez EXIF/GPS,
// nahraje do Sanity s title/description/originalFilename a patchne jen pole `gallery`.
//
// Spuštění (bez --write jen dry-run, nic nezapisuje):
//   node scripts/add-gallery-image.mjs --doc <_id nebo drafts._id> --file foto.jpg \
//     --name klient-popis --alt "CS alt" --alt-en "EN alt" [--title ..] [--desc ..] [--layout single] [--write]
// Název souboru se doplní o rozměry podle konvence datasetu: klient-popis-1920x1080-px.jpg
import { createClient } from '@sanity/client'
import sharp from 'sharp'
import crypto from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values: a } = parseArgs({ options: {
  doc: { type: 'string' }, file: { type: 'string' }, name: { type: 'string' },
  alt: { type: 'string' }, 'alt-en': { type: 'string' }, title: { type: 'string' }, desc: { type: 'string' },
  layout: { type: 'string', default: 'single' }, write: { type: 'boolean', default: false },
} })
for (const k of ['doc', 'file', 'name', 'alt', 'alt-en']) if (!a[k]) { console.error(`Chybí --${k}`); process.exit(1) }
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.name)) { console.error('--name musí být kebab-case bez diakritiky'); process.exit(1) }

const env = Object.fromEntries(
  readFileSync(resolve('.env'), 'utf8').split('\n')
    .filter(l => l.includes('=') && !l.trim().startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] })
)
const token = process.env.SANITY_WRITE_TOKEN || env.SANITY_WRITE_TOKEN
if (!token) { console.error('Chybí SANITY_WRITE_TOKEN'); process.exit(1) }
const client = createClient({ projectId: 'wgpoci6t', dataset: 'production', apiVersion: '2024-01-01', token, useCdn: false })

// sharp bez .withMetadata() zahodí EXIF/GPS i XMP
const { data: buf, info } = await sharp(a.file).rotate()
  .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
  .jpeg({ quality: 82, mozjpeg: true }).toBuffer({ resolveWithObject: true })
const filename = `${a.name}-${info.width}x${info.height}-px.jpg`
const outMeta = await sharp(buf).metadata()
if (outMeta.exif) throw new Error('Výstup stále obsahuje EXIF')

const doc = await client.getDocument(a.doc)
if (!doc) { console.error(`Dokument ${a.doc} neexistuje`); process.exit(1) }

const key = () => crypto.randomBytes(6).toString('hex')
const row = (assetId) => ({
  _type: 'galleryRow', _key: key(), layout: a.layout,
  items: [{ _type: 'mediaImage', _key: key(), image: { _type: 'image', asset: { _type: 'reference', _ref: assetId } }, alt: a.alt, altEn: a['alt-en'] }],
})

console.log({ doc: doc._id, title: doc.title, galleryRows: (doc.gallery || []).length, filename, size: `${info.width}×${info.height}`, kB: Math.round(buf.length / 1024), alt: a.alt, altEn: a['alt-en'], layout: a.layout })
if (!a.write) { console.log('Dry-run, nic se nezapsalo. Pro zápis přidej --write.'); process.exit(0) }

const asset = await client.assets.upload('image', buf, {
  filename, title: a.title || a.alt, description: a.desc || a['alt-en'], contentType: 'image/jpeg',
})
console.log(`✓ asset ${asset._id}`)
const res = await client.patch(doc._id).ifRevisionId(doc._rev)
  .setIfMissing({ gallery: [] }).append('gallery', [row(asset._id)]).commit()
console.log(`✓ ${res._id} galerie má ${res.gallery.length} řádků`)
