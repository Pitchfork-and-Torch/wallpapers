import assert from 'node:assert/strict'
import test from 'node:test'
import { renderPage } from './render.js'

function wallpaper(id, title, added) {
  return {
    id,
    title,
    summary: `${title} summary.`,
    added,
    width: 7680,
    height: 3291,
    bytes: 16351154,
    aspect: '21:9',
    filename: `${id}.png`,
    file: `/files/${id}.png`,
    alt: `${title} alt.`,
    preview: { src: `/previews/${id}.webp`, srcset: `/previews/${id}.webp 2400w` },
  }
}

test('a single wallpaper is featured once, with both labels', async () => {
  const { html, csp } = await renderPage({
    wallpapers: [wallpaper('grok-bots-orbs', 'Grok Bots', '2026-09-26')],
    counts: { 'grok-bots-orbs': { loves: 0, downloads: 0 } },
    lovedIds: [],
    version: '1.0.0',
  })
  assert.match(html, /Most loved/)
  assert.match(html, /Newest/)
  assert.match(html, /Download full resolution/)
  assert.match(html, /, PNG, /)
  assert.doesNotMatch(html, /Download for phone/)
  assert.match(html, /Full resolution\. No account\. Free\./)
  assert.match(html, /data-total-downloads>0 downloads</)
  assert.doesNotMatch(html, /data-download-all/)
  assert.match(html, /data-site="wallpapers"/)
  assert.match(html, /15\.6 MB/)
  assert.equal((html.match(/id="wallpaper-grok-bots-orbs"/g) || []).length, 1)
  assert.doesNotMatch(html, /All wallpapers/)
  assert.match(csp, /sha256-/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('loved and newest stay separate when they are different wallpapers', async () => {
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
    ],
    counts: {
      older: { loves: 3, downloads: 1 },
      newer: { loves: 0, downloads: 9 },
    },
    lovedIds: ['older'],
    version: '1.0.0',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  assert.ok(hero.indexOf('id="wallpaper-newer"') > -1)
  assert.ok(hero.indexOf('id="wallpaper-newer"') < hero.indexOf('id="wallpaper-older"'))
  assert.match(html, /Most loved/)
  assert.match(html, /All wallpapers/)
  assert.match(html, /aria-pressed="true"/)
  assert.match(html, />Loved</)
})

test('the newest wallpaper opens the large view ahead of an older pin', async () => {
  const older = wallpaper('older', 'Older Piece', '2026-09-01')
  older.featured = true
  const { html } = await renderPage({
    wallpapers: [older, wallpaper('newer', 'Newer Piece', '2026-09-26')],
    counts: {
      older: { loves: 0, downloads: 0 },
      newer: { loves: 0, downloads: 0 },
    },
    lovedIds: [],
    version: '1.1.0',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  assert.ok(hero.indexOf('id="wallpaper-newer"') < hero.indexOf('id="wallpaper-older"'))
  assert.match(html, /id="wallpaper-older"/)
  assert.match(html, /id="wallpaper-newer"/)
  assert.match(html, /data-hero-rail/)
  assert.match(html, /1 \/ 2/)
  assert.match(html, /id="shelf-newer"/)
  assert.match(html, /<div class="frame" id="older">/)
  assert.equal((html.match(/<div class="frame" id="older">/g) || []).length, 1)
  assert.match(html, /<div class="frame" id="newer">/)
  assert.match(html, />Featured</)
})

test('each preview can copy a link to that wallpaper', async () => {
  const older = wallpaper('older', 'Older Piece', '2026-09-01')
  older.featured = true
  const { html } = await renderPage({
    wallpapers: [older, wallpaper('newer', 'Newer Piece', '2026-09-26')],
    counts: {
      older: { loves: 0, downloads: 0 },
      newer: { loves: 0, downloads: 0 },
    },
    lovedIds: [],
    version: '1.3.3',
  })
  assert.equal((html.match(/data-share-url=/g) || []).length, 4)
  assert.match(html, /data-share-url="https:\/\/wallpaper\.jonbailey\.xyz\/#older"/)
  assert.match(html, /data-share-url="https:\/\/wallpaper\.jonbailey\.xyz\/#newer"/)
  assert.match(html, /aria-label="Copy link to Newer Piece"/)
  assert.match(html, />Share</)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('a phone file adds a second full-resolution download', async () => {
  const item = wallpaper('grok-bots-lake', 'Grok Bots, Lake', '2026-09-25')
  item.mime = 'image/jpeg'
  item.file = '/files/grok-bots-lake.jpg'
  item.filename = 'grok-bots-lake.jpg'
  item.width = 7680
  item.height = 4320
  item.aspect = '16:9'
  item.phone = {
    file: '/files/grok-bots-lake-phone.jpg',
    filename: 'grok-bots-lake-phone.jpg',
    width: 4320,
    height: 7680,
    mime: 'image/jpeg',
    aspect: '9:16',
  }
  const { html } = await renderPage({
    wallpapers: [item],
    counts: { 'grok-bots-lake': { loves: 0, downloads: 0 } },
    lovedIds: [],
    version: '1.3.0',
  })
  assert.match(html, /Download desktop/)
  assert.match(html, /Download for phone/)
  assert.match(html, /href="\/dl\/grok-bots-lake\?screen=phone"/)
  assert.match(html, /7680 &times; 4320 desktop, 4320 &times; 7680 phone, JPEG/)
  assert.doesNotMatch(html, /, PNG,/)
  assert.match(html, /phone-shaped file exists/)
})

test('the header total adds downloads and leaves loves out', async () => {
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
    ],
    counts: {
      older: { loves: 9, downloads: 4 },
      newer: { loves: 2, downloads: 3 },
    },
    lovedIds: [],
    version: '1.3.1',
  })
  assert.match(html, /data-total-downloads>7 downloads</)
  assert.equal((html.match(/data-total-downloads/g) || []).length, 1)
  assert.equal((html.match(/data-downloads-for="older"/g) || []).length, 1)
  assert.equal((html.match(/data-downloads-for="newer"/g) || []).length, 1)
  assert.match(html, /id="shelf-older"[\s\S]*data-downloads-for="older">4 downloads</)
  assert.match(html, /id="shelf-newer"[\s\S]*data-downloads-for="newer">3 downloads</)
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  assert.doesNotMatch(hero, /data-downloads-for/)
})

test('a limited edition stays in its own section', async () => {
  const special = wallpaper('lanterns', 'Lanterns', '2026-09-27')
  special.edition = 'halloween'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      special,
    ],
    counts: {
      older: { loves: 0, downloads: 1 },
      newer: { loves: 0, downloads: 2 },
      lanterns: { loves: 0, downloads: 4 },
    },
    lovedIds: [],
    version: '1.3.9',
  })
  assert.match(html, /id="edition-title"/)
  assert.match(html, />Limited edition</)
  assert.match(html, /Spooky scary Halloween Grok Bot desktop wallpapers/)
  assert.match(html, /id="edition-lanterns"/)
  assert.match(html, /<div class="frame" id="lanterns">/)
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  assert.match(hero, /id="wallpaper-lanterns"/)
  assert.doesNotMatch(html, /id="shelf-lanterns"/)
  assert.equal((html.match(/<div class="frame" id="lanterns">/g) || []).length, 1)
  assert.match(html, /id="shelf-newer"/)
  assert.equal((html.match(/data-downloads-for="lanterns"/g) || []).length, 1)
  assert.match(html, /data-total-downloads>7 downloads</)
  assert.match(html, /What is the limited edition\?/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the newest wallpaper opens ahead of an older pin and the limited edition follows', async () => {
  const special = wallpaper('lanterns', 'Lanterns', '2026-09-27')
  special.edition = 'halloween'
  special.editionFeatured = true
  const older = wallpaper('older', 'Older Piece', '2026-09-01')
  older.featured = true
  const { html } = await renderPage({
    wallpapers: [
      older,
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      special,
    ],
    counts: {
      older: { loves: 0, downloads: 1 },
      newer: { loves: 0, downloads: 2 },
      lanterns: { loves: 0, downloads: 4 },
    },
    lovedIds: [],
    version: '1.3.10',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  assert.ok(hero.indexOf('id="wallpaper-lanterns"') < hero.indexOf('id="wallpaper-newer"'))
  assert.ok(hero.indexOf('id="wallpaper-newer"') < hero.indexOf('id="wallpaper-older"'))
  assert.match(hero, />Limited edition</)
  assert.match(hero, />Featured</)
  assert.equal((html.match(/<div class="frame" id="lanterns">/g) || []).length, 1)
  assert.match(html, /id="edition-lanterns"/)
  assert.doesNotMatch(html, /id="shelf-lanterns"/)
  assert.equal((html.match(/data-downloads-for="lanterns"/g) || []).length, 1)
  assert.match(html, /1 \/ 3/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('a limited edition opens the large view when nothing is featured', async () => {
  const special = wallpaper('lanterns', 'Lanterns', '2026-09-27')
  special.edition = 'halloween'
  special.editionFeatured = true
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      special,
    ],
    counts: {
      older: { loves: 0, downloads: 1 },
      newer: { loves: 0, downloads: 2 },
      lanterns: { loves: 0, downloads: 4 },
    },
    lovedIds: [],
    version: '1.3.14',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  assert.ok(hero.indexOf('id="wallpaper-lanterns"') < hero.indexOf('id="wallpaper-newer"'))
  assert.match(html, /1 \/ 3/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the Mace Windu collection stays in its own section', async () => {
  const special = wallpaper('out-the-window', 'Out the Window', '2026-09-30')
  special.edition = 'mace-windu'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      special,
    ],
    counts: {
      older: { loves: 0, downloads: 1 },
      newer: { loves: 0, downloads: 2 },
      'out-the-window': { loves: 0, downloads: 3 },
    },
    lovedIds: [],
    version: '1.3.13',
  })
  assert.match(html, /id="mace-title"/)
  assert.ok(html.indexOf('id="all-title"') < html.indexOf('id="mace-title"'))
  assert.match(html, />Mace Windu</)
  assert.match(html, /Grok Bots, and a very tall window/)
  assert.match(html, /id="mace-out-the-window"/)
  assert.match(html, /<div class="frame" id="out-the-window">/)
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  assert.doesNotMatch(hero, /out-the-window/)
  assert.doesNotMatch(html, /id="shelf-out-the-window"/)
  assert.match(html, /id="shelf-newer"/)
  assert.equal((html.match(/data-downloads-for="out-the-window"/g) || []).length, 1)
  assert.match(html, /data-total-downloads>6 downloads</)
  assert.match(html, /What is the Mace Windu collection\?/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('a Veil and Vane award stays in its own section', async () => {
  const special = wallpaper('valhallabtc-award', 'Valhallabtc', '2026-10-02')
  special.edition = 'veil-vane'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      special,
    ],
    counts: {
      older: { loves: 0, downloads: 1 },
      newer: { loves: 0, downloads: 2 },
      'valhallabtc-award': { loves: 9, downloads: 9 },
    },
    lovedIds: [],
    version: '1.3.19',
  })
  assert.match(html, /id="veil-title"/)
  assert.ok(html.indexOf('id="all-title"') < html.indexOf('id="veil-title"'))
  assert.match(html, />Veil &amp; Vane Award Winners</)
  assert.match(html, /Honorary wallpapers for the first person to read the hidden phrase/)
  assert.match(html, /id="veil-valhallabtc-award"/)
  assert.match(html, /<div class="frame" id="valhallabtc-award">/)
  assert.match(html, />Veil &amp; Vane</)
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const veilCard = html.slice(html.indexOf('id="veil-valhallabtc-award"'), html.indexOf('id="faq-title"'))
  assert.doesNotMatch(hero, /valhallabtc-award/)
  assert.doesNotMatch(veilCard, />Newest<|>Featured<|>Most loved</)
  assert.doesNotMatch(html, /id="shelf-valhallabtc-award"/)
  assert.match(html, /id="shelf-newer"/)
  assert.match(html, /id="shelf-newer"[\s\S]*?>Newest</)
  assert.equal((html.match(/data-downloads-for="valhallabtc-award"/g) || []).length, 1)
  assert.match(html, /data-total-downloads>12 downloads</)
  assert.match(html, /What is the Veil &amp; Vane Award Winners section\?/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('a featured flag on a Veil and Vane award does not open the large view', async () => {
  const special = wallpaper('valhallabtc-award', 'Valhallabtc', '2026-10-02')
  special.edition = 'veil-vane'
  special.featured = true
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('grok-bots-vinyl-friday', 'Vinyl Friday', '2026-10-02'),
      special,
    ],
    counts: {
      older: { loves: 0, downloads: 1 },
      'grok-bots-vinyl-friday': { loves: 1, downloads: 2 },
      'valhallabtc-award': { loves: 9, downloads: 9 },
    },
    lovedIds: [],
    version: '1.3.21',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const opener = hero.slice(0, hero.indexOf('id="wallpaper-older"'))
  assert.doesNotMatch(hero, /valhallabtc-award/)
  assert.match(opener, /id="wallpaper-grok-bots-vinyl-friday"/)
  assert.match(opener, />Featured</)
  assert.match(opener, />Newest</)
  assert.doesNotMatch(opener, />Veil &amp; Vane</)
  assert.equal((html.match(/<div class="frame" id="valhallabtc-award">/g) || []).length, 1)
  assert.match(html, /id="veil-valhallabtc-award"/)
  assert.doesNotMatch(html, /id="shelf-valhallabtc-award"/)
  assert.match(html, /id="shelf-grok-bots-vinyl-friday"/)
  assert.ok(html.indexOf('id="all-title"') < html.indexOf('id="veil-title"'))
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the Final Fantasy 7 section stays off the main shelf and the newest one opens', async () => {
  const plate = wallpaper('grok-bots-plate-city', 'Grok Bots, Plate City', '2026-10-04T23:00:00')
  plate.edition = 'final-fantasy-7'
  const flowers = wallpaper('grok-bots-slum-flowers', 'Grok Bots, Slum Flowers', '2026-10-04')
  flowers.edition = 'final-fantasy-7'
  const special = wallpaper('valhallabtc-award', 'Valhallabtc', '2026-10-02')
  special.edition = 'veil-vane'
  special.featured = true
  const mace = wallpaper('out-the-window', 'Out the Window', '2026-10-05')
  mace.edition = 'mace-windu'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      plate,
      flowers,
      special,
      mace,
    ],
    counts: {
      older: { loves: 4, downloads: 1 },
      newer: { loves: 0, downloads: 9 },
      'grok-bots-plate-city': { loves: 0, downloads: 1 },
      'grok-bots-slum-flowers': { loves: 8, downloads: 3 },
      'valhallabtc-award': { loves: 9, downloads: 9 },
      'out-the-window': { loves: 9, downloads: 9 },
    },
    lovedIds: [],
    version: '1.3.23',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const opener = hero.slice(0, hero.indexOf('id="wallpaper-newer"'))
  assert.match(opener, /id="wallpaper-grok-bots-plate-city"/)
  assert.match(opener, />Featured</)
  assert.match(opener, />Newest</)
  assert.match(opener, />Final Fantasy 7</)
  assert.doesNotMatch(hero, /valhallabtc-award|out-the-window|slum-flowers/)
  assert.match(html, /id="ff7-title"/)
  assert.match(html, />Final Fantasy 7</)
  assert.doesNotMatch(html, /id="shelf-grok-bots-plate-city"/)
  assert.doesNotMatch(html, /id="shelf-grok-bots-slum-flowers"/)
  assert.match(html, /id="ff7-grok-bots-plate-city"/)
  assert.match(html, /data-added="2026-10-04T23:00:00"/)
  assert.match(html, /data-sort="recent"/)
  assert.match(html, /data-sort="popular"/)
  assert.match(html, />Most recent</)
  assert.match(html, />Most popular</)
  assert.ok(html.indexOf('id="ff7-title"') < html.indexOf('id="all-title"'))
  assert.ok(html.indexOf('id="all-title"') < html.indexOf('id="veil-title"'))
  assert.ok(html.indexOf('id="veil-title"') < html.indexOf('id="mace-title"'))
  assert.match(html, /id="shelf-older"[\s\S]*?>Most loved</)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the Akira (1988) section stays off the main shelf and the newest one opens', async () => {
  const highway = wallpaper('grok-bots-night-highway', 'Grok Bots, Night Highway', '2026-10-06T00:12:00')
  highway.edition = 'akira-1988'
  const alley = wallpaper('grok-bots-steam-alley', 'Grok Bots, Steam Alley', '2026-10-06T00:11:00')
  alley.edition = 'akira-1988'
  const plate = wallpaper('grok-bots-plate-city', 'Grok Bots, Plate City', '2026-10-04T23:00:00')
  plate.edition = 'final-fantasy-7'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      plate,
      alley,
      highway,
    ],
    counts: {
      older: { loves: 4, downloads: 1 },
      newer: { loves: 1, downloads: 2 },
      'grok-bots-plate-city': { loves: 0, downloads: 1 },
      'grok-bots-steam-alley': { loves: 3, downloads: 1 },
      'grok-bots-night-highway': { loves: 0, downloads: 1 },
    },
    lovedIds: [],
    version: '1.3.28',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const opener = hero.slice(0, hero.indexOf('id="wallpaper-newer"'))
  assert.match(opener, /id="wallpaper-grok-bots-night-highway"/)
  assert.match(opener, />Featured</)
  assert.match(opener, />Newest</)
  assert.match(opener, />Akira \(1988\)</)
  assert.doesNotMatch(hero, /steam-alley|plate-city/)
  assert.match(html, /id="akira-title"/)
  assert.match(html, />Akira \(1988\)</)
  assert.doesNotMatch(html, /id="shelf-grok-bots-night-highway"/)
  assert.doesNotMatch(html, /id="shelf-grok-bots-steam-alley"/)
  assert.match(html, /id="akira-grok-bots-night-highway"/)
  assert.match(html, /id="shelf-older"[\s\S]*?>Most loved</)
  assert.ok(html.indexOf('id="akira-title"') < html.indexOf('id="ff7-title"'))
  assert.ok(html.indexOf('id="ff7-title"') < html.indexOf('id="all-title"'))
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the Cowboy Bebop section stays off the main shelf and the newest one opens', async () => {
  const dock = wallpaper('grok-bots-dock-catwalk', 'Grok Bots, Dock Catwalk', '2026-10-10T18:05:00')
  dock.edition = 'cowboy-bebop'
  const bar = wallpaper('grok-bots-dust-bar', 'Grok Bots, Dust Bar', '2026-10-10T18:04:00')
  bar.edition = 'cowboy-bebop'
  const highway = wallpaper('grok-bots-night-highway', 'Grok Bots, Night Highway', '2026-10-06T00:12:00')
  highway.edition = 'akira-1988'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      highway,
      bar,
      dock,
    ],
    counts: {
      older: { loves: 4, downloads: 1 },
      newer: { loves: 1, downloads: 2 },
      'grok-bots-night-highway': { loves: 0, downloads: 1 },
      'grok-bots-dust-bar': { loves: 3, downloads: 1 },
      'grok-bots-dock-catwalk': { loves: 0, downloads: 1 },
    },
    lovedIds: [],
    version: '1.3.30',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const opener = hero.slice(0, hero.indexOf('id="wallpaper-newer"'))
  assert.match(opener, /id="wallpaper-grok-bots-dock-catwalk"/)
  assert.match(opener, />Featured</)
  assert.match(opener, />Newest</)
  assert.match(opener, />Cowboy Bebop</)
  assert.doesNotMatch(hero, /dust-bar|night-highway/)
  assert.match(html, /id="bebop-title"/)
  assert.match(html, />Cowboy Bebop</)
  assert.doesNotMatch(html, /id="shelf-grok-bots-dock-catwalk"/)
  assert.doesNotMatch(html, /id="shelf-grok-bots-dust-bar"/)
  assert.match(html, /id="bebop-grok-bots-dock-catwalk"/)
  assert.match(html, /id="shelf-older"[\s\S]*?>Most loved</)
  assert.ok(html.indexOf('id="bebop-title"') < html.indexOf('id="akira-title"'))
  assert.ok(html.indexOf('id="akira-title"') < html.indexOf('id="all-title"'))
  assert.match(html, /What is the Cowboy Bebop section\?/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the GRIMY section stays off the main shelf and out of the large view', async () => {
  const candy = wallpaper('grimy-candy-bed', 'GRIMY, Candy Bed', '2026-10-17T12:09:00')
  candy.edition = 'grimy'
  const alley = wallpaper('grimy-neon-alley', 'GRIMY, Neon Alley', '2026-10-17T12:08:00')
  alley.edition = 'grimy'
  const dock = wallpaper('grok-bots-dock-catwalk', 'Grok Bots, Dock Catwalk', '2026-10-10T18:05:00')
  dock.edition = 'cowboy-bebop'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      dock,
      alley,
      candy,
    ],
    counts: {
      older: { loves: 4, downloads: 1 },
      newer: { loves: 1, downloads: 2 },
      'grok-bots-dock-catwalk': { loves: 0, downloads: 1 },
      'grimy-neon-alley': { loves: 3, downloads: 1 },
      'grimy-candy-bed': { loves: 0, downloads: 1 },
    },
    lovedIds: [],
    version: '1.3.31',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const opener = hero.slice(0, hero.indexOf('id="wallpaper-newer"'))
  assert.match(opener, /id="wallpaper-grok-bots-dock-catwalk"/)
  assert.match(opener, />Featured</)
  assert.match(opener, />Newest</)
  assert.match(opener, />Cowboy Bebop</)
  assert.doesNotMatch(hero, /grimy-candy-bed|grimy-neon-alley/)
  assert.doesNotMatch(opener, />GRIMY</)
  assert.match(html, /id="grimy-title"/)
  assert.match(html, />GRIMY</)
  assert.doesNotMatch(html, /id="shelf-grimy-candy-bed"/)
  assert.doesNotMatch(html, /id="shelf-grimy-neon-alley"/)
  assert.match(html, /id="grimy-grimy-candy-bed"/)
  assert.match(html, /id="shelf-older"[\s\S]*?>Most loved</)
  assert.ok(html.indexOf('id="bebop-title"') < html.indexOf('id="all-title"'))
  assert.ok(html.indexOf('id="all-title"') < html.indexOf('id="grimy-title"'))
  assert.match(html, /What is the GRIMY section\?/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the Christmas section sits under the large view, before Phones', async () => {
  const gifts = wallpaper('grok-bots-gift-morning', 'Grok Bots, Gift Morning', '2026-12-19T18:13:00')
  gifts.edition = 'christmas'
  const hearth = wallpaper('grok-bots-hearth', 'Grok Bots, Hearth', '2026-12-19T18:12:00')
  hearth.edition = 'christmas'
  const windowLine = wallpaper('grok-bots-window-line', 'Grok Bots, Window Line', '2026-10-26T20:30:00')
  windowLine.edition = 'phones'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      windowLine,
      hearth,
      gifts,
    ],
    counts: {
      older: { loves: 4, downloads: 1 },
      newer: { loves: 1, downloads: 2 },
      'grok-bots-window-line': { loves: 0, downloads: 1 },
      'grok-bots-hearth': { loves: 3, downloads: 1 },
      'grok-bots-gift-morning': { loves: 0, downloads: 1 },
    },
    lovedIds: [],
    version: '1.3.35',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const opener = hero.slice(0, hero.indexOf('id="wallpaper-older"'))
  assert.match(opener, /id="wallpaper-grok-bots-gift-morning"/)
  assert.match(opener, />Featured</)
  assert.match(opener, />Christmas</)
  assert.doesNotMatch(hero, /grok-bots-hearth|grok-bots-window-line/)
  assert.doesNotMatch(html, /id="shelf-grok-bots-gift-morning"/)
  assert.doesNotMatch(html, /id="shelf-grok-bots-hearth"/)
  assert.match(html, /id="christmas-grok-bots-gift-morning"/)
  assert.match(html, /id="christmas-grok-bots-hearth"/)
  assert.match(html, /id="shelf-older"[\s\S]*?>Most loved</)
  const christmasAt = html.indexOf('id="christmas-title"')
  const phonesAt = html.indexOf('id="phones-title"')
  const allAt = html.indexOf('id="all-title"')
  assert.ok(christmasAt > html.indexOf('data-hero-count'))
  assert.ok(christmasAt < phonesAt)
  assert.ok(phonesAt < allAt)
  assert.match(html, /What is the Christmas section\?/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the Phones section sits under the large view and GRIMY is last', async () => {
  const windowLine = wallpaper('grok-bots-window-line', 'Grok Bots, Window Line', '2026-10-26T20:30:00')
  windowLine.edition = 'phones'
  const rain = wallpaper('grok-bots-rain-booth', 'Grok Bots, Rain Booth', '2026-10-26T20:29:00')
  rain.edition = 'phones'
  const dock = wallpaper('grok-bots-dock-catwalk', 'Grok Bots, Dock Catwalk', '2026-10-10T18:05:00')
  dock.edition = 'cowboy-bebop'
  const candy = wallpaper('grimy-candy-bed', 'GRIMY, Candy Bed', '2026-10-17T12:09:00')
  candy.edition = 'grimy'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      dock,
      candy,
      rain,
      windowLine,
    ],
    counts: {
      older: { loves: 4, downloads: 1 },
      newer: { loves: 1, downloads: 2 },
      'grok-bots-dock-catwalk': { loves: 0, downloads: 1 },
      'grimy-candy-bed': { loves: 9, downloads: 9 },
      'grok-bots-rain-booth': { loves: 1, downloads: 1 },
      'grok-bots-window-line': { loves: 0, downloads: 1 },
    },
    lovedIds: [],
    version: '1.3.33',
  })
  const hero = html.slice(html.indexOf('data-hero-rail'), html.indexOf('data-hero-count'))
  const opener = hero.slice(0, hero.indexOf('id="wallpaper-older"'))
  assert.match(opener, /id="wallpaper-grok-bots-window-line"/)
  assert.match(opener, />Featured</)
  assert.match(opener, />Phones</)
  assert.doesNotMatch(hero, /rain-booth|grimy-candy-bed/)
  assert.doesNotMatch(html, /id="shelf-grok-bots-window-line"/)
  assert.doesNotMatch(html, /id="shelf-grok-bots-rain-booth"/)
  assert.match(html, /id="phones-grok-bots-window-line"/)
  assert.match(html, /id="phones-grok-bots-rain-booth"/)
  assert.match(html, /id="shelf-older"[\s\S]*?>Most loved</)
  const phonesAt = html.indexOf('id="phones-title"')
  const bebopAt = html.indexOf('id="bebop-title"')
  const allAt = html.indexOf('id="all-title"')
  const grimyAt = html.indexOf('id="grimy-title"')
  const faqAt = html.indexOf('id="faq-title"')
  assert.ok(phonesAt > html.indexOf('data-hero-count'))
  assert.ok(phonesAt < bebopAt)
  assert.ok(bebopAt < allAt)
  assert.ok(allAt < grimyAt)
  assert.ok(grimyAt < faqAt)
  assert.match(html, /What is the Phones section\?/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('download all lists only the zip parts', async () => {
  const { html } = await renderPage({
    wallpapers: [wallpaper('grok-bots-orbs', 'Grok Bots', '2026-09-26')],
    counts: { 'grok-bots-orbs': { loves: 0, downloads: 2 } },
    lovedIds: [],
    version: '1.3.2',
    packs: [
      { file: '/packs/wallpapers-01.zip', filename: 'wallpapers-01.zip' },
      { file: '/packs/wallpapers-02.zip', filename: 'wallpapers-02.zip' },
      { file: '/files/grok-bots-orbs.png', filename: 'secret.png' },
    ],
  })
  assert.match(html, />Download all \(2\)</)
  assert.match(html, /\/packs\/wallpapers-01\.zip/)
  assert.match(html, /\/packs\/wallpapers-02\.zip/)
  assert.doesNotMatch(html, /secret\.png/)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('the large view is a named carousel with its steps ahead of the slides', async () => {
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
    ],
    counts: {},
    lovedIds: [],
    version: '1.0.0',
  })
  const prevAt = html.indexOf('data-hero="prev"')
  const nextAt = html.indexOf('data-hero="next"')
  const railAt = html.indexOf('data-hero-rail')
  assert.ok(prevAt > -1 && prevAt < nextAt)
  assert.ok(nextAt < railAt)
  assert.match(html, /<div class="hero-rail" id="large_view" data-hero-rail tabindex="0" role="region" aria-roledescription="carousel" aria-label="Large view">/)
  assert.equal((html.match(/aria-controls="large_view"/g) || []).length, 2)
  assert.match(html, /data-hero-position aria-hidden="true">1 \/ 2</)
  assert.match(html, /data-hero-count role="status">Wallpaper 1 of 2</)
  assert.equal((html.match(/fetchpriority="high"/g) || []).length, 1)
  assert.doesNotMatch(html, /\u2014|\u2013/)
})

test('one wallpaper needs no steps, section links, or sorting', async () => {
  const { html } = await renderPage({
    wallpapers: [wallpaper('grok-bots-orbs', 'Grok Bots', '2026-09-26')],
    counts: {},
    lovedIds: [],
    version: '1.0.0',
  })
  assert.doesNotMatch(html, /data-hero="prev"|data-hero="next"|data-hero-position/)
  assert.doesNotMatch(html, /class="toolbar"|data-sort-bar|aria-label="Sections"/)
  assert.match(html, /data-hero-count role="status">Wallpaper 1 of 1</)
  assert.match(html, /role="status" data-status></)
})

test('section links list every shelf on the page, in page order, with its size', async () => {
  const phone = wallpaper('pocket', 'Pocket Piece', '2026-09-20')
  phone.edition = 'phones'
  const grimy = wallpaper('grimy-one', 'Grimy One', '2026-09-10')
  grimy.edition = 'grimy'
  const { html } = await renderPage({
    wallpapers: [
      wallpaper('older', 'Older Piece', '2026-09-01'),
      wallpaper('newer', 'Newer Piece', '2026-09-26'),
      phone,
      grimy,
    ],
    counts: {},
    lovedIds: [],
    version: '1.0.0',
  })
  const nav = html.slice(html.indexOf('<nav class="sections"'), html.indexOf('</nav>'))
  const links = [...nav.matchAll(/href="#([a-z0-9-]+)"/g)].map((match) => match[1])
  assert.deepEqual(links, ['phones-title', 'all-title', 'grimy-title', 'faq-title'])
  for (const target of links) assert.equal((html.match(new RegExp(`id="${target}"`, 'g')) || []).length, 1)
  assert.match(nav, /All wallpapers <span class="n">2<span class="visually-hidden"> wallpapers<\/span><\/span>/)
  assert.match(nav, /Phones <span class="n">1<span class="visually-hidden"> wallpaper<\/span><\/span>/)
  assert.match(html, /id="all-title">All wallpapers<\/h2>\s*<p class="section-count">2 wallpapers<\/p>/)
  assert.match(html, /id="grimy-title">GRIMY<\/h2>\s*<p class="section-count">1 wallpaper<\/p>/)
  assert.ok(html.indexOf('class="toolbar"') > html.indexOf('data-hero-count'))
  assert.ok(html.indexOf('class="toolbar"') < html.indexOf('id="phones-title"'))
  assert.equal((html.match(/data-sort="/g) || []).length, 2)
})

test('every control says which wallpaper it acts on', async () => {
  const phone = wallpaper('pocket', 'Pocket "Piece"', '2026-09-26')
  phone.phone = {
    file: '/files/pocket-phone.png',
    filename: 'pocket-phone.png',
    width: 1290,
    height: 2796,
    bytes: 4200000,
  }
  const { html } = await renderPage({
    wallpapers: [wallpaper('older', 'Older Piece', '2026-09-01'), phone],
    counts: {},
    lovedIds: ['older'],
    version: '1.0.0',
  })
  assert.match(html, /href="\/dl\/older"[^>]*aria-label="Download full resolution: Older Piece"/)
  assert.match(html, /href="\/dl\/pocket"[^>]*aria-label="Download desktop: Pocket &quot;Piece&quot;"/)
  assert.match(html, /href="\/dl\/pocket\?screen=phone"[^>]*aria-label="Download for phone: Pocket &quot;Piece&quot;"/)
  assert.match(html, /aria-pressed="true" aria-label="Loved: Older Piece"/)
  assert.match(html, /aria-pressed="false" aria-label="Love: Pocket &quot;Piece&quot;"/)
  assert.match(html, /class="actions has-phone"/)
  assert.doesNotMatch(html, /<button[^>]*data-share[^>]*aria-live/)
  const downloads = [...html.matchAll(/<a class="btn[^"]*"[^>]*>/g)].map((match) => match[0])
  assert.ok(downloads.length >= 4)
  for (const tag of downloads) assert.match(tag, /href="\/dl\/[a-z0-9-]+(\?screen=phone)?"/)
  assert.doesNotMatch(html, /href="\/files\//)
})

test('the head names the page, the canonical address, and one share picture', async () => {
  const older = wallpaper('older', 'Older <Piece>', '2026-09-01T08:30:00')
  const { html, csp } = await renderPage({
    wallpapers: [older, wallpaper('newer', 'Newer Piece', '2026-09-26T18:13:00')],
    counts: {},
    lovedIds: [],
    version: '1.2.3',
  })
  const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'))
  assert.match(head, /<title>Wallpapers by Jon Bailey · Full resolution, no account, free<\/title>/)
  assert.equal((head.match(/<link rel="canonical" href="https:\/\/wallpaper\.jonbailey\.xyz\/">/g) || []).length, 1)
  assert.match(head, /<meta property="og:url" content="https:\/\/wallpaper\.jonbailey\.xyz\/">/)
  assert.match(head, /<meta property="og:title" content="Wallpapers by Jon Bailey">/)
  assert.match(head, /<meta name="twitter:title" content="Wallpapers by Jon Bailey">/)
  assert.match(head, /<meta name="twitter:card" content="summary_large_image">/)
  assert.match(head, /<meta name="robots" content="index, follow, max-image-preview:large">/)
  const pictures = [...head.matchAll(/content="(https:[^"]+og\.jpg[^"]*)"/g)].map((match) => match[1])
  assert.deepEqual([...new Set(pictures)], ['https://wallpaper.jonbailey.xyz/og.jpg?v=1.2.3'])
  assert.doesNotMatch(head, /pages\.dev|http:\/\//)

  const raw = head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]
  assert.doesNotMatch(raw, /</)
  const graph = JSON.parse(raw)['@graph']
  const site = graph.find((node) => node['@type'] === 'WebSite')
  const page = graph.find((node) => node['@type'] === 'CollectionPage')
  assert.equal(page.url, 'https://wallpaper.jonbailey.xyz/')
  assert.equal(page.isPartOf['@id'], site['@id'])
  assert.equal(page.dateModified, '2026-09-26')
  assert.equal(page.primaryImageOfPage.contentUrl, 'https://wallpaper.jonbailey.xyz/previews/newer.webp')
  assert.ok(graph.some((node) => node['@type'] === 'FAQPage'))

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  const hash = Buffer.from(digest).toString('base64')
  assert.ok(csp.includes(`'sha256-${hash}'`))
})
