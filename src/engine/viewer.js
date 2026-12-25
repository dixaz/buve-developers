import { plots, inside, palette, north } from './plots.js'
import { camera, load, graphics, software } from './engine.js'
import { drawSigns, hitSign, hitGround, plotView } from './walk-signs.js'
import { visitors } from './street.js'
import { Mesh, move } from './mesh.js'

const { max, min, abs, hypot, PI, atan2 } = Math
const clamp = (x, l, h) => min(h, max(l, x))
const el = id => document.getElementById(id)

const routes = [
  [0, 294, 0, 43, 0],
  [-131, 132, 87, 132, -PI / 2],
  [137, -12, -68, -12, PI / 2],
]

export function createViewer() {
  const actors = new Mesh()
  let overlay, g, stage, canvas, sky, skies = []
  let dirty = true, draw, soft = false
  let w, h, W, H, v
  let zoom = 1, yaw, pitch, D, F, cx, cy, x, z
  let mode = '3d', look = 0, tilt = 0, step = 0, path = 0
  let play = false, last = 0, age = 0, selected = null
  let labels = true, quality = 1, slow = 0, held = false
  let hover = null, walkEye = null, resume = false, oldLook = 0, oldTilt = 0
  let targets = []
  let readyData, loading = null, failed = false
  let rafId = null, loadTimer = null, resizeObserver = null, mounted = false
  let points = new Map(), start, moved = false, previous = null, panTool = true, pressed = null
  let cleanupFns = []

  const routeLength = () => {
    const [rx, rz, a, b] = routes[path]
    return hypot(a - rx, b - rz)
  }
  const overhead = () => mode === '3d' || mode === 'plan'
  const make = () => camera(x, z, 0, yaw, pitch, D / zoom, F, cx, cy, w, h)

  function fit(reset = true) {
    if (!W || !H) return
    const plan = mode === 'plan'
    const small = W < 600
    const tiny = innerHeight <= 540 && innerWidth > innerHeight
    const phone = w <= 600 && !tiny
    const portrait = W / H < 0.79 && H > 440
    if (reset) {
      yaw = reset === 'north' ? 0 : portrait ? (plan ? -PI / 2 : -1.48) : plan ? 0 : small ? -0.26 : -0.215
      pitch = plan ? PI / 2 : portrait ? 1.14 : small ? 1.11 : 0.975
      zoom = 1
      look = tilt = 0
    }
    F = plan ? 9000 : max(810, W * 1.63, H * 1.52)
    const t = tiny ? 55 : phone ? 105 : 83
    const b = tiny ? 46 : phone ? 51 : 72
    const left = phone ? 13 : tiny ? min(78, W * 0.19) : w < 1121 ? 66 : 81
    const right = phone ? 13 : tiny ? 10 : 20
    const rw = max(W - left - right, 120)
    const rh = max(H - t - b, 110)
    cx = (W + left - right) * 0.5
    cy = (H + t - b) * 0.5
    x = -9
    z = 150
    D = (F * 536) / rw
    for (let i = 0; i < 6; i++) {
      const a = camera(x, z, 0, yaw, pitch, D, F, cx, cy, w, h)
      let l = Infinity, r = -Infinity, u = l, d = r
      for (const p of plots) {
        for (const pt of p.shape) {
          const [X, Y] = a.project(...pt)
          l = min(l, X); r = max(r, X); u = min(u, Y); d = max(d, Y)
        }
      }
      ;[x, z] = a.ground((l + r) * 0.5, (u + d) * 0.5)
      D *= max((r - l) / rw, (d - u) / rh)
    }
    dirty = true
  }

  function resize(force = false) {
    if (!overlay || !stage || !canvas) return
    const b = overlay.getBoundingClientRect()
    const nw = b.width, nh = b.height
    const nW = stage.clientWidth, nH = stage.clientHeight
    if (!nw || !nh || !nW || !nH) return
    if (!force && w === nw && h === nh && W === nW && H === nH) return
    const preserve = w === nw && h === nh && W === nW && H === nH
    w = nw; h = nh; W = nW; H = nH
    const k = min(2.25, max(1.45, devicePixelRatio), Math.sqrt(4800000 / w / h))
    const j = min(
      soft ? (mode === 'walk' ? 1.12 : 1.18) : mode === 'walk' ? 1.5 : 1.8,
      max(1.25, devicePixelRatio),
      Math.sqrt(
        (soft
          ? mode === 'walk'
            ? play ? 540000 * quality : 1260000
            : 1600000
          : mode === 'walk' && play ? 2250000 * quality : 3380000) / w / h
      )
    )
    if (canvas.width !== Math.round(w * j) || canvas.height !== Math.round(h * j)) {
      canvas.width = Math.round(w * j)
      canvas.height = Math.round(h * j)
    }
    if (overlay.width !== Math.round(w * k) || overlay.height !== Math.round(h * k)) {
      overlay.width = Math.round(w * k)
      overlay.height = Math.round(h * k)
    }
    g.setTransform(k, 0, 0, k, 0, 0)
    if (!preserve) fit()
    dirty = true
  }

  function polygon(pts, fill, line, width = 1) {
    g.beginPath()
    for (const pt of pts) {
      const [u, t] = v.project(...pt)
      g.lineTo(u, t)
    }
    g.closePath()
    g.fillStyle = fill
    g.fill()
    if (line) {
      g.lineWidth = width
      g.strokeStyle = line
      g.stroke()
    }
  }

  function plan() {
    g.fillStyle = '#ecf1eb'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ccd9cf'
    for (let i = 0; i < w; i += 20) {
      for (let j = 0; j < h; j += 20) g.fillRect(i, j, 1.4, 1.4)
    }
    polygon(north, '#cfddc0', '#98b18f', 1)
    for (const [a, b, c, d] of [
      [-120, -24, 170, 0],
      [-163, 120, 144, 144],
      [-15, -24, 15, 311],
      [-2000, 308, 2000, 337],
      [-2000, 342, 2000, 367],
    ]) {
      polygon([[a, b], [c, b], [c, d], [a, d]], '#444c51')
      const line = c - a > d - b
        ? [[a, (b + d) / 2], [c, (b + d) / 2]]
        : [[(a + c) / 2, b], [(a + c) / 2, d]]
      g.beginPath()
      for (const p of line) g.lineTo(...v.project(...p).slice(0, 2))
      g.setLineDash([7, 5])
      g.strokeStyle = '#fafafab0'
      g.lineWidth = 1
      g.stroke()
      g.setLineDash([])
    }
    for (const p of plots) polygon(p.shape, palette[p.status][0], 'white', 1.8)
  }

  function rect(rx, ry, rw, rh, r, color, border) {
    g.beginPath()
    if (g.roundRect) g.roundRect(rx - rw / 2, ry - rh / 2, rw, rh, r)
    else g.rect(rx - rw / 2, ry - rh / 2, rw, rh)
    g.fillStyle = color
    g.fill()
    if (border) {
      g.lineWidth = 1.7
      g.strokeStyle = border
      g.stroke()
    }
  }

  function type(size, col) {
    g.font = '700 ' + size + 'px DM,Arial,sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = col
  }

  function road(name, rx, rz, vertical = false) {
    const [a, b, d] = v.project(rx, rz)
    const [u, t] = v.project(rx + (vertical ? 0 : 10), rz + (vertical ? -10 : 0))
    const k = v.f / d
    if ((k < 0.87 && name.length > 6) || k < 0.57) return
    const size = clamp(k * 6.9, 8, 13)
    g.save()
    g.translate(a, b)
    const angle = atan2(t - b, u - a)
    g.rotate(abs(angle) > PI / 2 ? angle + PI : angle)
    type(size, '#fff')
    rect(0, 0, g.measureText(name).width + 10, size + 4, 2, '#444c51')
    g.fillStyle = '#fff'
    g.fillText(name, 0, 0)
    g.restore()
  }

  function lots() {
    targets = []
    for (const side of [-1, 1]) {
      for (const rz of [-12, 132]) road('24 FT', side * 76, rz)
    }
    for (const rz of [56, 180, 253]) road('30 FT', 0, rz, true)
    road('POLUR – CHENGAM HWY', -124, 324.5)
    if (mode === '3d') {
      for (const p of plots) {
        if (p.status !== 'available') polygon(p.shape, palette[p.status][0] + 'd8', '#fff', 1.5)
      }
    }
    if (selected) {
      const selFill = selected.status === 'available' ? '#3f988550' : palette[selected.status][0] + '55'
      const selStroke = selected.status === 'available' ? '#123c31' : palette[selected.status][1]
      const selInnerFill = selected.status === 'available' ? '#9dffa422' : palette[selected.status][2] + '33'
      polygon(selected.shape, selFill, selStroke, W < 550 ? 3.5 : 5)
      polygon(selected.shape, selInnerFill, '#faffd4', W < 550 ? 1.5 : 2.1)
    }
    let pin
    for (const p of plots) {
      let [a, b, d] = v.project(p.x, p.z)
      const k = v.f / d
      if (a < -24 || a > w + 24 || b < -40 || b > h + 40 || d <= 0) continue
      if (k < 1.35 && Math.abs(v.c) > 0.52 && p.x !== -40) {
        ;[a, b] = v.project(p.x, p.z + (p.n % 2 ? 1 : -1) * 12)
      }
      if (k < 1.15 && Math.abs(v.c) <= 0.52 && p.x === -40) {
        ;[a, b] = v.project(p.x + ([8, 17, 19, 34, 32].includes(p.n) ? 10 : -10), p.z)
      }
      targets.push({ a, b, p })
      if (p === selected) {
        pin = [a, b, k]
        continue
      }
      let size = clamp((p.group === 'B' ? 10 : 8.4) * k, k < 0.56 ? 8.5 : 10, 16)
      if (W < 560 && k < 1.4) size = Math.min(size, 10.8)
      type(size, mode === 'plan' || p.status !== 'available' ? palette[p.status][1] : '#143924')
      if (mode !== 'plan') {
        g.strokeStyle = 'rgba(248,255,227,.82)'
        g.lineWidth = 1.65
        g.strokeText(p.id, a, b)
      }
      g.fillText(p.id, a, b)
    }
    if (pin) {
      const [a, b, k] = pin
      const small = k < 1.36
      const width = small ? selected.id.length * 6.5 + 7 : 38
      const height = small ? 16 : 23
      g.save()
      g.shadowColor = '#092d1860'
      g.shadowBlur = 5
      g.shadowOffsetY = 2
      rect(a, b, width, height, 6, selected.status === 'available' ? '#004c39' : palette[selected.status][1], '#fff')
      g.restore()
      type(small ? 10.5 : 13.5, '#fff')
      g.fillText(selected.id, a, b)
    }
  }

  function backdrop() {
    if (!skies.length) return
    const pAngle = Math.atan2(v.si, v.co)
    const alpha = Math.atan2(v.s, v.c)
    const horizon = v.cy - v.f * Math.tan(pAngle)
    const size = Math.max(v.f * 1.105, v.H * 0.72, (horizon + 8) / 0.98)
    const width = 2.56 * size
    const r = v.cx - width * 0.292 + (alpha / PI) * width
    for (let j = -1; j <= 1; j++) {
      const s = skies[j + 1].style
      s.width = width + 1 + 'px'
      s.height = size + 'px'
      s.transform = 'translate(' + (r + j * width) + 'px,' + (horizon - size * 0.98) + 'px) scaleX(' + (j === 0 ? 1 : -1) + ')'
    }
  }

  function sign() {
    const front = v.z + v.D * v.c * v.co > 306.5
    const depth = front ? 309.39 : 303.61
    for (const [str, y, size, col] of [
      ['BUVE DEVELOPERS!', 21.57, 0.078, '#ffda81'],
      ['Sri Angalamman Nagar', 19.15, 0.057, '#fffdeb'],
    ]) {
      const [a, b, t] = v.project(front ? -13.43 : 13.43, depth, y)
      const [u, e, d] = v.project(front ? 13.43 : -13.43, depth, y)
      const L = hypot(a - u, b - e)
      if (L < 45 || t < 2 || d < 2 || L > 1.6 * w || (!overhead() && Math.abs(v.c) < 0.5)) continue
      g.save()
      g.translate((a + u) * 0.5, (b + e) * 0.5)
      g.rotate(atan2(e - b, u - a))
      g.scale(1, overhead() ? max(0.22, v.co) : 1)
      type(size * L, col)
      if (L > 140) {
        if (str[0] === 'S') g.font = 'bold ' + size * L + 'px Georgia,serif'
        g.shadowColor = '#00190ddd'
        g.shadowBlur = 0.008 * L
        g.shadowOffsetX = 0.003 * L
        g.shadowOffsetY = 0.008 * L
        const grad = g.createLinearGradient(0, -size * L * 0.4, 0, size * L * 0.54)
        grad.addColorStop(0, str[0] === 'S' ? '#fff9df' : '#ffffb9')
        grad.addColorStop(0.48, col)
        grad.addColorStop(1, str[0] === 'S' ? '#edddbf' : '#cb8b2f')
        g.fillStyle = grad
      }
      g.fillText(str, 0, 0, 0.94 * L)
      g.restore()
    }
  }

  function tags() {
    targets = labels && draw ? drawSigns(g, v, selected, hover) : []
  }

  function render(now) {
    if (!mounted) return
    rafId = requestAnimationFrame(render)
    const dt = min(0.16, (now - last) / 1000)
    const modalEl = el('modal')
    const mainEl = el('main')
    if (!mainEl || document.hidden || modalEl?.open || mainEl.classList.contains('concept')) {
      last = now
      return
    }
    if (!dirty && (mode === 'plan' || !draw || dt < (soft ? 0.048 : mode === 'walk' ? 0.029 : 0.041))) return
    last = now
    age += dt
    if (mode === 'walk' && play && draw && !held && !selected) {
      if (dt > 0.063) {
        if (++slow > 10 && quality > 0.48) {
          quality *= 0.75
          slow = 0
          resize(true)
        }
      } else slow = max(0, slow - 1)
      step += (dt * 4.08) / routeLength()
      if (step >= 1) next(1)
      dirty = true
    }
    if (!dirty && (!overhead() || mode === 'plan')) return
    if (dirty) {
      if (overhead()) v = make()
      else if (mode === 'gate') v = camera(0, 346, 6.75, 0, -0.132, 0, min(W * 0.732, H * 0.83), W / 2, H * 0.52, w, h)
      else {
        const [a, b, c, d, dir] = routes[path]
        const [ex, ez, heading] = walkEye || [a + (c - a) * step, b + (d - b) * step, dir]
        v = camera(
          ex, ez,
          5.36 + 0.021 * Math.sin(step * routeLength() * 2.89),
          heading + look,
          0.009 + tilt,
          0,
          max(W * 0.731, min(H * 0.692, W * 1.02)),
          W / 2, H * 0.531, w, h
        )
        const seek = el('seek')
        if (seek) seek.value = Math.round(step * 1000)
      }
      if (!overhead()) backdrop()
      const compass = el('needle')
      if (compass) compass.style.transform = 'rotate(' + yaw + 'rad)'
    }
    if (mode !== 'plan' && draw) {
      actors.v.length = 0
      let pair
      if (overhead()) move(actors, age, false, v)
      else if (mode === 'walk' && !walkEye) pair = visitors(v, routes[path], routeLength() * step, actors)
      draw(v, actors.v, pair)
    }
    if (dirty) {
      g.clearRect(0, 0, w, h)
      targets = []
      if (mode === 'plan' || (!draw && overhead())) plan()
      if (overhead()) lots()
      if (mode === 'walk') {
        const dir = Math.atan2(v.s, v.c)
        const sx = v.cx + v.f * Math.tan(dir - 0.52)
        const sy = v.cy - v.f * (0.311 + Math.tan(tilt))
        if (Math.cos(dir - 0.52) > 0.4) {
          const glow = g.createRadialGradient(sx, sy, 0, sx, sy, v.f * 0.31)
          for (const [f, c] of [
            [0, '#fffde9eb'],
            [0.045, '#fff5b5b0'],
            [0.12, '#ffd5845c'],
            [0.38, '#ffd28823'],
            [1, '#ffe6b100'],
          ]) glow.addColorStop(f, c)
          g.fillStyle = glow
          g.fillRect(0, 0, w, h)
        }
        tags()
      }
      if (mode !== 'plan' && draw) sign()
      dirty = false
    }
  }

  function limit() {
    const t = clamp((zoom - 0.8) / 1.25, 0, 1)
    x = clamp(x, -165 - 124 * t, 145 + 123 * t)
    z = clamp(z, 10 - 80 * t, 276 + 44 * t)
  }

  function scale(k, a = cx, b = cy) {
    if (!overhead() || !w || !h) return
    const [r, t] = make().ground(a, b)
    zoom = clamp(zoom * k, 0.84, 6)
    const [u, s] = make().ground(a, b)
    x += r - u
    z += t - s
    limit()
    dirty = true
  }

  function next(d) {
    path = (path + d + routes.length) % routes.length
    step = look = tilt = 0
    dirty = true
    events.onPath?.(path)
  }

  function fallback() {
    if (!canvas || !readyData) return
    const node = canvas.cloneNode(false)
    canvas.replaceWith(node)
    canvas = node
    draw = software(canvas, readyData)
    soft = true
    resize(true)
  }

  function loadModel() {
    if (loading || draw || failed || !mounted) return
    loading = load()
      .then(data => {
        if (!mounted) return
        readyData = data
        try {
          draw = graphics(canvas, data)
          canvas.addEventListener(
            'webglcontextlost',
            e => {
              e.preventDefault()
              fallback()
            },
            { once: true }
          )
        } catch (e) {
          if (e.message !== 'Software path') console.warn(e.message)
          fallback()
        }
        const mainEl = el('main')
        if (mainEl) mainEl.dataset.ready = 'yes'
        resize(true)
      })
      .catch(() => {
        if (!mounted) return
        loading = null
        failed = true
        const mainEl = el('main')
        if (mainEl) mainEl.dataset.ready = 'error'
        events.onError?.()
      })
  }

  function pairPts() {
    const [a, b] = Array.from(points.values())
    return {
      a: (a[0] + b[0]) * 0.5,
      b: (a[1] + b[1]) * 0.5,
      d: hypot(a[0] - b[0], a[1] - b[1]),
      angle: atan2(a[1] - b[1], a[0] - b[0]),
    }
  }

  function anchor(oldX, oldY, newX, newY, change) {
    const [a, b] = make().ground(oldX, oldY)
    change()
    const [c, d] = make().ground(newX, newY)
    if (Number.isFinite(a - c + b - d)) {
      x += a - c
      z += b - d
    }
    limit()
    dirty = true
  }

  function hit(a, b) {
    if (!v || mode === 'gate') return
    if (mode === 'walk') return labels && draw ? hitSign(targets, a, b) || hitGround(v, a, b) : null
    const pt = v.ground(a, b)
    const cell = plots.find(p => inside(pt, p.shape))
    if (cell) return cell
    let best = 12, near
    for (const t of targets) {
      const d = hypot(t.a - a, t.b - b)
      if (d < best) {
        best = d
        near = t.p
      }
    }
    return near
  }

  function local(e) {
    const b = overlay.getBoundingClientRect()
    return [e.clientX - b.left, e.clientY - b.top]
  }

  function cancelGesture() {
    points.clear()
    previous = pressed = null
    held = false
    moved = true
  }

  const events = {
    get labels() { return labels },
    toggleLabels() {
      labels = !labels
      hover = null
      dirty = true
      return labels
    },
    seek(pos) {
      step = clamp(pos, 0, 1)
      dirty = true
    },
    get progress() { return step },
    get pan() { return panTool },
    setPan(value) { panTool = value },
    get playing() { return play },
    get path() { return path },

    mount() {
      if (mounted) return
      overlay = el('map')
      stage = el('stage')
      canvas = el('terrain')
      sky = el('horizon')
      if (!overlay || !stage || !canvas || !sky) return
      mounted = true
      g = overlay.getContext('2d')
      sky.replaceChildren()
      skies = Array.from({ length: 3 }, () => sky.appendChild(document.createElement('div')))

      const onLeave = () => {
        if (hover) { hover = null; dirty = true }
      }
      const onDown = e => {
        if (mode === 'gate' || !v) return
        const pos = local(e)
        overlay.setPointerCapture(e.pointerId)
        points.set(e.pointerId, pos)
        start = pos
        held = true
        moved = points.size > 1 || e.button !== 0
        pressed = moved ? null : hit(...pos)
        previous = points.size === 2 ? pairPts() : null
      }
      const onMove = e => {
        if (!v) return
        const [a, b] = local(e)
        const pt = points.get(e.pointerId)
        if (!pt) {
          const target = hit(a, b)
          if (mode === 'walk' && e.pointerType === 'mouse' && hover !== target) {
            hover = target
            dirty = true
          }
          overlay.style.cursor = mode === 'gate' ? 'default' : target ? 'pointer' : 'grab'
          return
        }
        if (points.size === 1 && !moved && hypot(a - start[0], b - start[1]) < (e.pointerType === 'touch' ? 7 : 4)) return
        moved = true
        hover = pressed = null
        points.set(e.pointerId, [a, b])
        if (points.size > 1) {
          if (!overhead()) return
          const nxt = pairPts()
          if (previous && previous.d > 8 && nxt.d > 8) {
            anchor(previous.a, previous.b, nxt.a, nxt.b, () => {
              zoom = clamp((zoom * nxt.d) / previous.d, 0.84, 6)
              if (mode === '3d') yaw += nxt.angle - previous.angle
            })
          }
          previous = nxt
          return
        }
        const dx = a - pt[0], dy = b - pt[1]
        if (mode === 'walk') {
          look += dx * min(0.0075, 1.2 / v.f)
          tilt = clamp(tilt - dy * min(0.005, 1 / v.f), -0.4, 0.46)
        } else if (mode === 'plan' || panTool !== Boolean(e.shiftKey || e.buttons === 2)) {
          anchor(pt[0], pt[1], a, b, () => {})
        } else {
          yaw += dx * 0.0056
          pitch = clamp(pitch + dy * 0.0037, 0.58, 1.5)
          if (zoom <= 1.04) fit(false)
        }
        dirty = true
      }
      const onUp = e => {
        const [a, b] = local(e)
        if (!points.delete(e.pointerId)) return
        held = points.size > 0
        const picked = !held && !moved && start && hypot(a - start[0], b - start[1]) < 8 && (pressed || hit(a, b))
        previous = pressed = null
        if (picked) events.onPick?.(picked)
      }
      const onLost = e => {
        if (points.has(e.pointerId)) cancelGesture()
      }
      const onContext = e => e.preventDefault()
      const onWheel = e => {
        if (!overhead()) return
        e.preventDefault()
        const [a, b] = local(e)
        scale(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 14 : 1), -140, 140) * 0.00245), a, b)
      }
      const onKey = e => {
        if (el('modal')?.open || e.altKey || e.ctrlKey || e.metaKey || !overhead()) return
        const key = e.key
        if (key === '+' || key === '=') scale(1.22)
        else if (key === '-') scale(1 / 1.22)
        else if (key === '0') fit()
        else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) {
          e.preventDefault()
          const dx = key === 'ArrowLeft' ? -32 : key === 'ArrowRight' ? 32 : 0
          const dy = key === 'ArrowUp' ? -32 : key === 'ArrowDown' ? 32 : 0
          anchor(cx, cy, cx - dx, cy - dy, () => {})
        }
      }

      overlay.addEventListener('pointerleave', onLeave)
      overlay.addEventListener('pointerdown', onDown)
      overlay.addEventListener('pointermove', onMove)
      overlay.addEventListener('pointerup', onUp)
      overlay.addEventListener('pointercancel', cancelGesture)
      overlay.addEventListener('lostpointercapture', onLost)
      overlay.addEventListener('contextmenu', onContext)
      overlay.addEventListener('wheel', onWheel, { passive: false })
      window.addEventListener('blur', cancelGesture)
      document.addEventListener('keydown', onKey)

      cleanupFns = [
        () => overlay.removeEventListener('pointerleave', onLeave),
        () => overlay.removeEventListener('pointerdown', onDown),
        () => overlay.removeEventListener('pointermove', onMove),
        () => overlay.removeEventListener('pointerup', onUp),
        () => overlay.removeEventListener('pointercancel', cancelGesture),
        () => overlay.removeEventListener('lostpointercapture', onLost),
        () => overlay.removeEventListener('contextmenu', onContext),
        () => overlay.removeEventListener('wheel', onWheel),
        () => window.removeEventListener('blur', cancelGesture),
        () => document.removeEventListener('keydown', onKey),
      ]

      resize(true)
      resizeObserver = new ResizeObserver(() => resize())
      resizeObserver.observe(stage)
      resizeObserver.observe(overlay)
      document.fonts.ready.then(() => { dirty = true })
      rafId = requestAnimationFrame(render)
      if (mode === 'gate') loadTimer = setTimeout(loadModel, 500)
      else loadModel()
    },

    unmount() {
      mounted = false
      if (rafId != null) cancelAnimationFrame(rafId)
      rafId = null
      if (loadTimer != null) clearTimeout(loadTimer)
      loadTimer = null
      resizeObserver?.disconnect()
      resizeObserver = null
      cleanupFns.forEach(fn => fn())
      cleanupFns = []
      sky?.replaceChildren()
      skies = []
      points.clear()
      draw = null
      loading = null
    },

    set(modeNew, p) {
      const changed = modeNew !== mode
      const prev = selected
      mode = modeNew
      if (changed) {
        step = path = slow = look = tilt = 0
        quality = 1
        play = mode === 'walk'
        if (canvas) canvas.hidden = mode === 'plan'
        cancelGesture()
        walkEye = hover = null
        labels = true
        resume = false
        if (overlay) overlay.style.cursor = ''
      }
      if (mode === 'walk' && p) {
        if (!prev || changed) {
          resume = play
          oldLook = look
          oldTilt = tilt
        }
        play = false
        labels = true
        hover = null
      } else if (!changed && mode === 'walk' && prev) {
        play = resume
        hover = null
        if (walkEye) {
          walkEye = null
          look = oldLook
          tilt = oldTilt
        }
      }
      selected = p
      if (failed && mode !== 'plan' && mounted) {
        failed = false
        const mainEl = el('main')
        if (mainEl) delete mainEl.dataset.ready
        loadModel()
      }
      if (mounted) {
        resize(changed || (mode === 'walk' && prev !== p))
        if (changed) fit()
      }
      dirty = true
    },

    locateWalk(p) {
      walkEye = plotView(p)
      look = 0
      tilt = 0.108
      dirty = true
    },
    fit,
    scale,
    next,
    invalidate() { dirty = true },
    focus(p) {
      resize()
      fit()
      x = p.x
      z = p.z
      zoom = clamp((min(W, H) / 125) * (D / F), 1.65, 5)
      dirty = true
    },
    toggle() {
      play = !play
      resize(true)
      dirty = true
      return play
    },
  }

  return events
}

const view = createViewer()
export default view

