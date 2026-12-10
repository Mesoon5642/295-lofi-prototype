import { createHash } from 'node:crypto'
import { Router } from 'express'
import { requireSession } from '../auth/middleware.js'
import { getImage, listWords } from '../repository.js'
import { notFound } from './errors.js'

export const wordsRouter = Router()

// The word list: [{ word, hint, pictureId }].
wordsRouter.get('/', requireSession, async (_req, res) => {
  res.json(await listWords())
})

export const imagesRouter = Router()

// An image's bytes. Public so <img> tags work without credentials; pictures are not
// private. The CSP keeps an SVG from running scripts if it is opened directly.
// Browsers may keep a copy but must check it on every use (no-cache): the ETag is a
// hash of the bytes, so an unchanged picture costs a body-less 304, and a picture
// replaced under the same id shows up straight away instead of after an hour.
imagesRouter.get('/:imageId', async (req, res) => {
  const image = await getImage(req.params.imageId)
  if (!image) throw notFound('No image with that id')
  res.set({
    'Content-Type': image.contentType,
    'Cache-Control': 'public, no-cache',
    ETag: `"${createHash('sha256').update(image.data).digest('base64url')}"`,
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'X-Content-Type-Options': 'nosniff',
  })
  res.send(image.data)
})
