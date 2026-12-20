function countLabel(n, one, many) {
  var v = Number(n) || 0
  return new Intl.NumberFormat('en-US').format(v) + ' ' + (v === 1 ? one : many)
}

var statusNode = document.querySelector('[data-status]')
var statusTimer = 0

// One polite message at a time. Clearing first makes a repeated message read again.
function announce(message) {
  if (!statusNode) return
  window.clearTimeout(statusTimer)
  statusNode.textContent = ''
  statusTimer = window.setTimeout(function () { statusNode.textContent = message }, 60)
}

function applyCounts(counts) {
  if (!counts) return
  var listed = {}
  Object.keys(counts).forEach(function (id) {
    var stats = counts[id] || { loves: 0, downloads: 0 }
    var downloads = Number(stats.downloads) || 0
    var downloadNodes = document.querySelectorAll('[data-downloads-for="' + id + '"]')
    document.querySelectorAll('[data-loves-for="' + id + '"]').forEach(function (el) {
      el.textContent = countLabel(stats.loves, 'love', 'loves')
    })
    downloadNodes.forEach(function (el) {
      el.textContent = countLabel(downloads, 'download', 'downloads')
    })
    document.querySelectorAll('[data-wallpaper-id="' + id + '"]').forEach(function (el) {
      el.setAttribute('data-downloads', String(downloads))
    })
    if (downloadNodes.length) listed[id] = downloads
  })
  sortShelves(currentSort())
  var total = 0
  Object.keys(listed).forEach(function (id) { total += listed[id] })
  document.querySelectorAll('[data-total-downloads]').forEach(function (el) {
    el.textContent = countLabel(total, 'download', 'downloads')
  })
}

function loveButtons(id) {
  return document.querySelectorAll('form[action="/love/' + id + '"] button')
}

// The label is "Love: Title" or "Loved: Title". Only the word before the colon changes.
function setLoved(id, loved) {
  var word = loved ? 'Loved' : 'Love'
  loveButtons(id).forEach(function (btn) {
    var label = btn.getAttribute('aria-label') || ''
    var colon = label.indexOf(':')
    btn.textContent = word
    btn.setAttribute('aria-pressed', loved ? 'true' : 'false')
    if (colon > -1) btn.setAttribute('aria-label', word + label.slice(colon))
  })
}

function applyBoard(data) {
  if (!data) return
  if (data.counts) applyCounts(data.counts)
  // A love is never taken back, so the board only ever adds to what the page shows.
  if (Array.isArray(data.lovedIds)) {
    data.lovedIds.forEach(function (id) {
      if (/^[a-z0-9-]{1,64}$/.test(String(id))) setLoved(id, true)
    })
  }
}

function refreshBoard() {
  ;[1200, 4000, 10000].forEach(function (delay) {
    window.setTimeout(function () {
      fetch('/api/board', { cache: 'no-store', credentials: 'same-origin' })
        .then(function (res) { return res.ok ? res.json() : null })
        .then(applyBoard)
        .catch(function () {})
    }, delay)
  })
}

function copyText(value) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(value)
  }
  return new Promise(function (resolve, reject) {
    var input = document.createElement('textarea')
    input.value = value
    input.setAttribute('readonly', '')
    input.style.position = 'fixed'
    input.style.left = '-9999px'
    document.body.appendChild(input)
    input.select()
    try {
      if (!document.execCommand('copy')) throw new Error('copy failed')
      resolve()
    } catch (err) {
      reject(err)
    } finally {
      input.remove()
    }
  })
}

document.querySelectorAll('[data-share-url]').forEach(function (btn) {
  var timer = 0
  function flash(text, message) {
    window.clearTimeout(timer)
    btn.textContent = text
    announce(message)
    timer = window.setTimeout(function () { btn.textContent = 'Share' }, 1600)
  }
  btn.addEventListener('click', function () {
    var url = btn.getAttribute('data-share-url')
    if (!url) return
    copyText(url).then(function () {
      flash('Copied', 'Link copied.')
    }).catch(function () {
      flash('Copy failed', 'The link was not copied.')
    })
  })
})

document.querySelectorAll('[data-download-all]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var packs = []
    try { packs = JSON.parse(btn.getAttribute('data-packs') || '[]') } catch (err) { return }
    if (!Array.isArray(packs)) return
    var nonce = Date.now().toString(36) + Math.random().toString(36).slice(2, 12)
    fetch('/api/saved', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nonce: nonce }),
    }).then(function (res) { return res.ok ? res.json() : null })
      .then(function (data) { if (data && data.counts) applyCounts(data.counts) })
      .catch(function () {})
    packs.forEach(function (pack) {
      if (!pack || typeof pack.href !== 'string' || typeof pack.filename !== 'string') return
      if (!/^\/packs\/wallpapers-\d{2}\.zip$/.test(pack.href)) return
      if (!/^wallpapers-\d{2}\.zip$/.test(pack.filename)) return
      var link = document.createElement('a')
      link.href = pack.href
      link.download = pack.filename
      document.body.appendChild(link)
      link.click()
      link.remove()
    })
    refreshBoard()
  })
})

document.querySelectorAll('a[data-download]').forEach(function (link) {
  link.addEventListener('click', refreshBoard)
})

// Love without leaving the page. The form still posts on its own when this script does not run.
document.querySelectorAll('form[action^="/love/"]').forEach(function (form) {
  form.addEventListener('submit', function (event) {
    var id = (form.getAttribute('action') || '').slice('/love/'.length)
    var btn = form.querySelector('button')
    if (!window.fetch || !btn || !/^[a-z0-9-]{1,64}$/.test(id)) return
    event.preventDefault()
    if (btn.getAttribute('aria-pressed') === 'true' || form.getAttribute('data-busy')) return
    form.setAttribute('data-busy', '1')
    setLoved(id, true)
    fetch('/love/' + id, { method: 'POST', credentials: 'same-origin', redirect: 'manual' })
      .then(function (res) {
        // The answer to a saved love is a redirect back to the page.
        if (res.type !== 'opaqueredirect' && !res.ok) throw new Error('love failed')
        announce('Loved.')
        refreshBoard()
      })
      .catch(function () {
        setLoved(id, false)
        announce('The love was not saved. Try again.')
      })
      .then(function () { form.removeAttribute('data-busy') })
  })
})

var heroRail = document.querySelector('[data-hero-rail]')
if (heroRail) {
  var heroSlides = Array.prototype.slice.call(heroRail.querySelectorAll('[data-wallpaper-id]'))
  var heroPosition = document.querySelector('[data-hero-position]')
  var heroCount = document.querySelector('[data-hero-count]')
  var heroCurrent = -1
  var heroCalm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')

  function heroIndex() {
    var width = heroRail.clientWidth || 1
    var index = Math.round(heroRail.scrollLeft / width)
    if (index < 0) return 0
    if (index > heroSlides.length - 1) return heroSlides.length - 1
    return index
  }

  // Only the slide in view stays in the tab order and in the reading order.
  function heroUpdate() {
    if (!heroSlides.length) return
    var index = heroIndex()
    if (index === heroCurrent) return
    var first = heroCurrent === -1
    heroCurrent = index
    heroSlides.forEach(function (slide, i) {
      if (i === index) {
        slide.removeAttribute('inert')
        return
      }
      if (slide.contains(document.activeElement)) heroRail.focus({ preventScroll: true })
      slide.setAttribute('inert', '')
    })
    if (heroPosition) heroPosition.textContent = (index + 1) + ' / ' + heroSlides.length
    if (heroCount && !(first && index === 0)) {
      var heading = heroSlides[index].querySelector('h2')
      var title = heading ? heading.textContent : ''
      heroCount.textContent = 'Wallpaper ' + (index + 1) + ' of ' + heroSlides.length + (title ? ': ' + title : '')
    }
  }

  function heroGo(index, behavior) {
    if (!heroSlides.length) return
    var next = (index + heroSlides.length) % heroSlides.length
    var slide = heroSlides[next]
    var calm = heroCalm && heroCalm.matches
    heroRail.scrollTo({ left: slide.offsetLeft, behavior: calm ? 'auto' : (behavior || 'smooth') })
  }

  function heroShowHash(behavior) {
    var id = ''
    try { id = decodeURIComponent((location.hash || '').replace(/^#/, '')) } catch (err) { return }
    if (!id) return
    for (var i = 0; i < heroSlides.length; i += 1) {
      if (heroSlides[i].getAttribute('data-wallpaper-id') === id) {
        heroGo(i, behavior || 'auto')
        return
      }
    }
  }

  document.querySelectorAll('[data-hero]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dir = btn.getAttribute('data-hero') === 'next' ? 1 : -1
      heroGo(heroIndex() + dir, 'smooth')
    })
  })

  heroRail.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      heroGo(heroIndex() + 1, 'smooth')
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      heroGo(heroIndex() - 1, 'smooth')
    } else if (event.key === 'Home') {
      event.preventDefault()
      heroGo(0, 'smooth')
    } else if (event.key === 'End') {
      event.preventDefault()
      heroGo(heroSlides.length - 1, 'smooth')
    }
  })

  heroRail.addEventListener('scroll', function () {
    window.requestAnimationFrame(heroUpdate)
  })

  window.addEventListener('hashchange', function () { heroShowHash('smooth') })
  heroShowHash('auto')
  heroUpdate()
}

function currentSort() {
  try {
    return sessionStorage.getItem('wallpapers-sort') === 'popular' ? 'popular' : 'recent'
  } catch (err) {
    return 'recent'
  }
}

function sortShelves(mode) {
  var popular = mode === 'popular'
  document.querySelectorAll('.shelf-grid').forEach(function (grid) {
    var current = Array.prototype.slice.call(grid.children)
    var cards = current.slice()
    cards.sort(function (a, b) {
      if (popular) {
        var da = Number(a.getAttribute('data-downloads')) || 0
        var db = Number(b.getAttribute('data-downloads')) || 0
        if (da !== db) return db - da
      }
      var aa = a.getAttribute('data-added') || ''
      var ba = b.getAttribute('data-added') || ''
      if (aa !== ba) return aa < ba ? 1 : -1
      var ia = a.getAttribute('data-wallpaper-id') || ''
      var ib = b.getAttribute('data-wallpaper-id') || ''
      if (ia !== ib) return ia < ib ? -1 : 1
      return 0
    })
    // Moving a card drops keyboard focus inside it, so leave a shelf alone when its order holds.
    var moved = cards.some(function (card, i) { return card !== current[i] })
    if (!moved) return
    var active = document.activeElement
    var held = active && grid.contains(active) ? active : null
    cards.forEach(function (card) { grid.appendChild(card) })
    if (held && document.activeElement !== held) held.focus({ preventScroll: true })
  })
}

function setSort(mode, persist) {
  var next = mode === 'popular' ? 'popular' : 'recent'
  document.querySelectorAll('[data-sort]').forEach(function (btn) {
    btn.setAttribute('aria-pressed', btn.getAttribute('data-sort') === next ? 'true' : 'false')
  })
  if (persist) {
    try { sessionStorage.setItem('wallpapers-sort', next) } catch (err) {}
  }
  sortShelves(next)
}

document.querySelectorAll('[data-sort]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var mode = btn.getAttribute('data-sort')
    setSort(mode, true)
    announce(mode === 'popular' ? 'Sections sorted by most popular.' : 'Sections sorted by most recent.')
  })
})
setSort(currentSort(), false)
