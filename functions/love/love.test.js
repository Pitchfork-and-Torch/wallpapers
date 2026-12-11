import assert from 'node:assert/strict'
import test from 'node:test'
import { onRequest } from './[id].js'

function countsStore() {
  const store = new Map()
  return {
    get(key) {
      return Promise.resolve(store.get(key) || null)
    },
    put(key, value) {
      store.set(key, value)
      return Promise.resolve()
    },
  }
}

function envFor(id) {
  const catalog = {
    version: '1.3.33',
    wallpapers: [{
      id,
      file: `/files/${id}.jpg`,
      filename: `${id}.jpg`,
      preview: { src: `/previews/${id}.webp` },
    }],
  }
  return {
    ASSETS: {
      fetch() {
        return Promise.resolve(new Response(JSON.stringify(catalog), { status: 200 }))
      },
    },
    COUNTS: countsStore(),
  }
}

test('a love returns to the picture, including one that is not in the large view', async () => {
  const id = 'grimy-neon-alley'
  const env = envFor(id)
  const posted = await onRequest({
    request: new Request(`https://wallpaper.jonbailey.xyz/love/${id}`, {
      method: 'POST',
      headers: {
        origin: 'https://wallpaper.jonbailey.xyz',
        'sec-fetch-site': 'same-origin',
      },
    }),
    env,
    params: { id },
  })
  assert.equal(posted.status, 303)
  assert.equal(posted.headers.get('location'), `https://wallpaper.jonbailey.xyz/#${id}`)

  const opened = await onRequest({
    request: new Request(`https://wallpaper.jonbailey.xyz/love/${id}`),
    env,
    params: { id },
  })
  assert.equal(opened.status, 303)
  assert.equal(opened.headers.get('location'), `https://wallpaper.jonbailey.xyz/#${id}`)
})
