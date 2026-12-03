"use client"

import * as React from "react"

/**
 * "Code lens" over a photo: wherever the pointer goes, the picture inside a
 * scanner circle is re-drawn as live code glyphs sampled from the photo's own
 * light and colour, so the subject stays recognisable — written in code.
 * Glyphs flicker, a thin HUD ring with crosshair ticks and coordinates follows
 * the pointer, and as the lens moves (or leaves) the code crumbles away like
 * sand: glyphs fall, drift and fade. Touch works with press-and-drag.
 * Runs only while active, and is off for reduced motion.
 */

const RAMP = " .:-=+*01{}#%@"
const CELL = 9
const DARK = 0.06
const DEFAULT_POSITION: [number, number] = [0.5, 0.35]

type Particle = { x: number; y: number; vx: number; vy: number; life: number; decay: number; ch: string; r: number; g: number; b: number }

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function CodeLens({
  src,
  objectPosition = DEFAULT_POSITION,
  onInteract,
}: {
  src: string
  /** Same as the photo's CSS object-position, as fractions. */
  objectPosition?: [number, number]
  onInteract?: () => void
}) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  const interacted = React.useRef(false)
  const onInteractRef = React.useRef(onInteract)
  onInteractRef.current = onInteract

  React.useEffect(() => {
    const canvas = ref.current
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    // The visible, clipped box (the parallax layer itself is taller than what is shown).
    const root = (canvas.parentElement?.parentElement ?? canvas) as HTMLElement

    const img = new window.Image()
    img.decoding = "async"
    img.src = src

    let W = 0
    let H = 0
    let dpr = 1
    let cols = 0
    let rows = 0
    let rgb = new Uint8ClampedArray(0)
    let lum = new Float32Array(0)
    let base = new Uint8Array(0)
    let glyph = new Uint8Array(0)

    const sample = () => {
      if (!W || !H || !img.naturalWidth) return
      cols = Math.ceil(W / CELL)
      rows = Math.ceil(H / CELL)
      const off = document.createElement("canvas")
      off.width = cols
      off.height = rows
      const o = off.getContext("2d", { willReadFrequently: true })
      if (!o) return
      o.fillStyle = "#040301"
      o.fillRect(0, 0, cols, rows)
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight)
      const dw = img.naturalWidth * s
      const dh = img.naturalHeight * s
      o.imageSmoothingQuality = "high"
      o.drawImage(img, ((W - dw) * objectPosition[0]) / CELL, ((H - dh) * objectPosition[1]) / CELL, dw / CELL, dh / CELL)
      const d = o.getImageData(0, 0, cols, rows).data
      const n = cols * rows
      rgb = new Uint8ClampedArray(n * 3)
      lum = new Float32Array(n)
      base = new Uint8Array(n)
      // Auto-levels: the photo is low-key, so stretch its own tonal range before mapping to glyphs.
      const raw = new Float32Array(n)
      const lit: number[] = []
      for (let i = 0; i < n; i++) {
        const l = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255
        raw[i] = l
        if (l > 0.03) lit.push(l)
      }
      lit.sort((a, b) => a - b)
      const p96 = Math.max(0.2, lit.length ? lit[Math.floor(lit.length * 0.96)] : 1)
      for (let i = 0; i < n; i++) {
        const l = Math.min(1, raw[i] / p96)
        // Keep the photo's hue but lift its value, so dark areas still read as dim amber code.
        const r0 = d[i * 4]
        const g0 = d[i * 4 + 1]
        const b0 = d[i * 4 + 2]
        const mx = Math.max(r0, g0, b0, 1)
        const v = 255 * (0.34 + 0.66 * Math.pow(l, 0.8))
        rgb[i * 3] = (r0 / mx) * v
        rgb[i * 3 + 1] = (g0 / mx) * v
        rgb[i * 3 + 2] = (b0 / mx) * v
        lum[i] = l
        base[i] = l < DARK ? 0 : Math.min(RAMP.length - 1, 1 + Math.floor(Math.pow((l - DARK) / (1 - DARK), 0.6) * (RAMP.length - 2)))
      }
      glyph = base.slice()
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = canvas.clientWidth
      H = canvas.clientHeight
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sample()
    }
    img.onload = resize
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    void document.fonts?.load(`${CELL + 1}px "IBM Plex Mono"`)

    // Lens state (canvas coordinates)
    let active = false
    let tx = 0
    let ty = 0
    let lx = 0
    let ly = 0
    let plx = 0
    let ply = 0
    let r = 0
    let placed = false
    let holdUntil = 0
    const particles: Particle[] = []
    let raf = 0

    const cellAt = (x: number, y: number) => {
      const c = Math.floor(x / CELL)
      const rr = Math.floor(y / CELL)
      if (c < 0 || rr < 0 || c >= cols || rr >= rows) return -1
      return rr * cols + c
    }

    const spawn = (x: number, y: number, drift: number) => {
      const i = cellAt(x, y)
      if (i < 0 || !base[i] || particles.length > 520) return
      particles.push({
        x: Math.floor(x / CELL) * CELL + CELL / 2,
        y: Math.floor(y / CELL) * CELL + CELL / 2,
        vx: (Math.random() - 0.5) * 0.5 + drift,
        vy: 0.2 + Math.random() * 0.7,
        life: 1,
        decay: 0.012 + Math.random() * 0.018,
        ch: RAMP[Math.max(1, base[i] + Math.round((Math.random() - 0.5) * 2))],
        r: rgb[i * 3],
        g: rgb[i * 3 + 1],
        b: rgb[i * 3 + 2],
      })
    }

    const frame = () => {
      raf = 0
      if (holdUntil && performance.now() > holdUntil) {
        holdUntil = 0
        active = false
      }
      const Rmax = Math.min(175, Math.max(110, W * 0.2))
      r += ((active ? Rmax : 0) - r) * (active ? 0.14 : 0.1)
      lx += (tx - lx) * 0.22
      ly += (ty - ly) * 0.22
      const vx = lx - plx
      const speed = Math.hypot(vx, ly - ply)
      plx = lx
      ply = ly

      // Sand: code falls off the trailing edge while moving, and the whole lens crumbles on leave.
      if (r > 4) {
        const n = active ? Math.min(14, Math.floor(speed * 0.35)) : Math.min(40, Math.floor(r * 0.35))
        for (let k = 0; k < n; k++) {
          const a = Math.random() * Math.PI * 2
          const d = active ? r * (0.72 + Math.random() * 0.28) : r * Math.sqrt(Math.random())
          spawn(lx + Math.cos(a) * d, ly + Math.sin(a) * d, -vx * 0.05)
        }
      }

      ctx.clearRect(0, 0, W, H)
      ctx.font = `${CELL + 1}px "IBM Plex Mono", ui-monospace, monospace`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"

      if (r > 1) {
        // Veil hides the photo under the lens so the code reads clearly.
        const veil = ctx.createRadialGradient(lx, ly, 0, lx, ly, r)
        veil.addColorStop(0, "rgba(4,3,1,0.93)")
        veil.addColorStop(0.7, "rgba(4,3,1,0.88)")
        veil.addColorStop(1, "rgba(4,3,1,0)")
        ctx.fillStyle = veil
        ctx.beginPath()
        ctx.arc(lx, ly, r, 0, Math.PI * 2)
        ctx.fill()

        const c0 = Math.max(0, Math.floor((lx - r) / CELL))
        const c1 = Math.min(cols - 1, Math.ceil((lx + r) / CELL))
        const r0 = Math.max(0, Math.floor((ly - r) / CELL))
        const r1 = Math.min(rows - 1, Math.ceil((ly + r) / CELL))
        for (let row = r0; row <= r1; row++) {
          const cy = row * CELL + CELL / 2
          for (let c = c0; c <= c1; c++) {
            const cx = c * CELL + CELL / 2
            const d = Math.hypot(cx - lx, cy - ly)
            if (d > r) continue
            const i = row * cols + c
            if (!base[i]) continue
            if (Math.random() < 0.06) glyph[i] = Math.min(RAMP.length - 1, Math.max(1, base[i] + Math.round((Math.random() - 0.5) * 2.4)))
            const edge = 1 - smooth(r * 0.5, r, d)
            const boost = 0.92 + 0.28 * (1 - d / r)
            const a = edge * (0.55 + 0.45 * Math.sqrt(lum[i]))
            if (Math.random() < 0.004) ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`
            else
              ctx.fillStyle = `rgba(${Math.min(255, rgb[i * 3] * boost) | 0},${Math.min(255, rgb[i * 3 + 1] * boost) | 0},${Math.min(255, rgb[i * 3 + 2] * boost) | 0},${a.toFixed(3)})`
            ctx.fillText(RAMP[glyph[i]], cx, cy)
          }
        }

        // Scanner HUD
        const hud = Math.min(1, r / Rmax)
        ctx.strokeStyle = `rgba(245,244,240,${(0.32 * hud).toFixed(3)})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(lx, ly, r * 0.985, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          ctx.moveTo(lx + dx * (r + 4), ly + dy * (r + 4))
          ctx.lineTo(lx + dx * (r + 12), ly + dy * (r + 12))
        }
        ctx.stroke()
        ctx.font = `500 10px "IBM Plex Mono", ui-monospace, monospace`
        ctx.textAlign = "left"
        ctx.fillStyle = `rgba(245,244,240,${(0.55 * hud).toFixed(3)})`
        const lxCoord = String(Math.max(0, Math.round(lx))).padStart(4, "0")
        const lyCoord = String(Math.max(0, Math.round(ly))).padStart(4, "0")
        ctx.fillText(`X ${lxCoord}  Y ${lyCoord}`, lx + r * 0.74 + 8, ly - r * 0.74)
        ctx.fillStyle = `rgba(232,145,58,${(0.75 * hud).toFixed(3)})`
        ctx.fillText(active ? "DECODING" : "RELEASE", lx + r * 0.74 + 8, ly - r * 0.74 + 14)
        ctx.font = `${CELL + 1}px "IBM Plex Mono", ui-monospace, monospace`
        ctx.textAlign = "center"
      }

      // Falling code ("sand")
      for (let k = particles.length - 1; k >= 0; k--) {
        const p = particles[k]
        p.vy += 0.05
        p.vx *= 0.985
        p.x += p.vx
        p.y += p.vy
        p.life -= p.decay
        if (p.life <= 0 || p.y > H + 20) {
          particles.splice(k, 1)
          continue
        }
        if (Math.random() < 0.08) p.ch = RAMP[1 + Math.floor(Math.random() * (RAMP.length - 1))]
        const a = p.life * p.life * 0.9
        ctx.fillStyle = `rgba(${p.r | 0},${p.g | 0},${p.b | 0},${a.toFixed(3)})`
        ctx.fillText(p.ch, p.x, p.y)
      }

      if (active || r > 0.5 || particles.length) raf = requestAnimationFrame(frame)
      else ctx.clearRect(0, 0, W, H)
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }

    const inside = (x: number, y: number) => {
      const b = root.getBoundingClientRect()
      return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom
    }
    const aim = (x: number, y: number) => {
      const b = canvas.getBoundingClientRect()
      tx = x - b.left
      ty = y - b.top
      if (!placed || r < 2) {
        lx = plx = tx
        ly = ply = ty
        placed = true
      }
    }
    const engage = () => {
      if (!interacted.current) {
        interacted.current = true
        onInteractRef.current?.()
      }
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" && !active) return
      const isIn = inside(e.clientX, e.clientY)
      if (isIn) {
        aim(e.clientX, e.clientY)
        if (!active) engage()
        active = true
        kick()
      } else if (active) {
        active = false
        kick()
      }
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !inside(e.clientX, e.clientY)) return
      aim(e.clientX, e.clientY)
      engage()
      holdUntil = 0
      active = true
      kick()
    }
    const onUp = (e: PointerEvent) => {
      // A tap (or a scroll taking over) keeps the lens open for a moment, then it crumbles.
      if (e.pointerType !== "touch" || !active) return
      holdUntil = performance.now() + 1400
      kick()
    }
    const onLeaveDoc = () => {
      if (!active) return
      active = false
      kick()
    }
    const onScroll = () => {
      // Keep the lens under a resting mouse while the page scrolls.
      if (active) kick()
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onDown, { passive: true })
    window.addEventListener("pointerup", onUp, { passive: true })
    window.addEventListener("pointercancel", onUp, { passive: true })
    document.documentElement.addEventListener("mouseleave", onLeaveDoc)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      img.onload = null
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      document.documentElement.removeEventListener("mouseleave", onLeaveDoc)
      window.removeEventListener("scroll", onScroll)
    }
  }, [src, objectPosition])

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}
