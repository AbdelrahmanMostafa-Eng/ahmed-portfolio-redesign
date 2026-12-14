"use client"

import * as React from "react"

/**
 * Sand photo: the picture behaves like fine sand. Moving the pointer through it
 * pushes the grains along with the hand's motion, leaving a trail through the
 * image; the grains then drift and settle back into place, each at its own
 * pace. A tap bursts them outward. The crisp photo underneath is shown again
 * once every grain has settled. Canvas-based, runs only while grains move,
 * and is off for reduced motion.
 */

const S = 4 // grain size (CSS px)
const R = 92 // push radius (CSS px)
const LEVELS = 24 // colour levels per channel for batched drawing (fine enough to keep warm hues true)
const BG = "#040301"
const DEFAULT_POSITION: [number, number] = [0.5, 0.35]

export function SandPhoto({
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
    let base: HTMLCanvasElement | null = null

    // Grains (only where the photo is not black)
    let n = 0
    let hx = new Float32Array(0)
    let hy = new Float32Array(0)
    let x = new Float32Array(0)
    let y = new Float32Array(0)
    let vx = new Float32Array(0)
    let vy = new Float32Array(0)
    let spring = new Float32Array(0)
    let bucket = new Uint16Array(0)
    let awake = new Uint8Array(0)
    let awakeList = new Int32Array(0)
    let awakeCount = 0
    let order = new Int32Array(0)
    let cellToGrain = new Int32Array(0)
    const counts = new Int32Array(LEVELS * LEVELS * LEVELS + 1)
    const palette: string[] = []
    const colour = (b: number) => {
      if (!palette[b]) {
        const r = Math.floor(b / (LEVELS * LEVELS))
        const g = Math.floor(b / LEVELS) % LEVELS
        const bl = b % LEVELS
        const k = 255 / (LEVELS - 1)
        palette[b] = `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(bl * k)})`
      }
      return palette[b]
    }

    const build = () => {
      if (!W || !H || !img.naturalWidth) return
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight)
      const dw = img.naturalWidth * s
      const dh = img.naturalHeight * s
      const ox = (W - dw) * objectPosition[0]
      const oy = (H - dh) * objectPosition[1]

      // Full-resolution copy of the photo, drawn exactly like the <img> (object-cover).
      base = document.createElement("canvas")
      base.width = Math.round(W * dpr)
      base.height = Math.round(H * dpr)
      const b = base.getContext("2d")
      if (!b) return
      b.fillStyle = BG
      b.fillRect(0, 0, base.width, base.height)
      b.imageSmoothingQuality = "high"
      b.drawImage(img, ox * dpr, oy * dpr, dw * dpr, dh * dpr)

      // One grain per S×S cell, coloured with that cell's average.
      cols = Math.ceil(W / S)
      rows = Math.ceil(H / S)
      const small = document.createElement("canvas")
      small.width = cols
      small.height = rows
      const sc = small.getContext("2d", { willReadFrequently: true })
      if (!sc) return
      sc.fillStyle = BG
      sc.fillRect(0, 0, cols, rows)
      sc.imageSmoothingQuality = "high"
      sc.drawImage(img, ox / S, oy / S, dw / S, dh / S)
      const d = sc.getImageData(0, 0, cols, rows).data
      cellToGrain = new Int32Array(cols * rows).fill(-1)
      const tmp: number[] = []
      for (let c = 0; c < cols * rows; c++) {
        const l = (0.2126 * d[c * 4] + 0.7152 * d[c * 4 + 1] + 0.0722 * d[c * 4 + 2]) / 255
        if (l > 0.035) tmp.push(c)
      }
      n = tmp.length
      hx = new Float32Array(n)
      hy = new Float32Array(n)
      x = new Float32Array(n)
      y = new Float32Array(n)
      vx = new Float32Array(n)
      vy = new Float32Array(n)
      spring = new Float32Array(n)
      bucket = new Uint16Array(n)
      awake = new Uint8Array(n)
      awakeList = new Int32Array(n)
      order = new Int32Array(n)
      awakeCount = 0
      const q = (v: number) => Math.min(LEVELS - 1, Math.round((v / 255) * (LEVELS - 1)))
      for (let i = 0; i < n; i++) {
        const c = tmp[i]
        cellToGrain[c] = i
        hx[i] = x[i] = (c % cols) * S + S / 2
        hy[i] = y[i] = Math.floor(c / cols) * S + S / 2
        spring[i] = 0.007 + Math.random() * 0.016
        bucket[i] = q(d[c * 4]) * LEVELS * LEVELS + q(d[c * 4 + 1]) * LEVELS + q(d[c * 4 + 2])
      }
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = canvas.clientWidth
      H = canvas.clientHeight
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      build()
      canvas.style.opacity = "0"
    }
    img.onload = resize
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const wake = (i: number) => {
      if (!awake[i]) {
        awake[i] = 1
        awakeList[awakeCount++] = i
      }
    }

    /** Push grains near (px, py): along the pointer's motion, plus a gentle radial nudge. */
    const push = (px: number, py: number, mx: number, my: number, burst = 0) => {
      if (!n) return
      const c0 = Math.max(0, Math.floor((px - R) / S))
      const c1 = Math.min(cols - 1, Math.floor((px + R) / S))
      const r0 = Math.max(0, Math.floor((py - R) / S))
      const r1 = Math.min(rows - 1, Math.floor((py + R) / S))
      for (let row = r0; row <= r1; row++) {
        for (let c = c0; c <= c1; c++) {
          const i = cellToGrain[row * cols + c]
          if (i < 0) continue
          const dx = x[i] - px
          const dy = y[i] - py
          const dist = Math.hypot(dx, dy) || 0.001
          if (dist > R) continue
          let f = 1 - dist / R
          f *= f
          const jitter = 0.6 + Math.random() * 0.8
          vx[i] += (mx * 0.42 + (dx / dist) * (1.6 + burst)) * f * jitter + (Math.random() - 0.5) * f * 1.2
          vy[i] += (my * 0.42 + (dy / dist) * (1.6 + burst)) * f * jitter + (Math.random() - 0.5) * f * 1.2
          wake(i)
        }
      }
      kick()
    }

    let raf = 0
    let shown = false
    const frame = () => {
      raf = 0
      if (!base) return
      // Physics: settle back home with a soft, per-grain spring; a touch of gravity while loose.
      let k = 0
      for (let a = 0; a < awakeCount; a++) {
        const i = awakeList[a]
        const dx = hx[i] - x[i]
        const dy = hy[i] - y[i]
        // Gravity only while a grain is flying, so it never sags at rest.
        const flying = Math.abs(vx[i]) + Math.abs(vy[i]) > 0.9 ? 0.05 : 0
        vx[i] = (vx[i] + dx * spring[i]) * 0.88
        vy[i] = (vy[i] + dy * spring[i] + flying) * 0.88
        x[i] += vx[i]
        y[i] += vy[i]
        if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3 && Math.abs(vx[i]) < 0.04 && Math.abs(vy[i]) < 0.04) {
          x[i] = hx[i]
          y[i] = hy[i]
          vx[i] = vy[i] = 0
          awake[i] = 0
        } else {
          awakeList[k++] = i
        }
      }
      awakeCount = k

      if (!awakeCount) {
        // Everything settled: hand back to the crisp photo.
        canvas.style.opacity = "0"
        shown = false
        return
      }
      if (!shown) {
        canvas.style.opacity = "1"
        shown = true
      }

      ctx.drawImage(base, 0, 0, W, H)
      // Where grains have left, the ground shows through.
      ctx.fillStyle = BG
      ctx.beginPath()
      for (let a = 0; a < awakeCount; a++) {
        const i = awakeList[a]
        ctx.rect(hx[i] - S / 2, hy[i] - S / 2, S, S)
      }
      ctx.fill()
      // Loose grains, drawn in colour batches.
      counts.fill(0)
      for (let a = 0; a < awakeCount; a++) counts[bucket[awakeList[a]] + 1]++
      for (let b = 1; b < counts.length; b++) counts[b] += counts[b - 1]
      for (let a = 0; a < awakeCount; a++) {
        const i = awakeList[a]
        order[counts[bucket[i]]++] = i
      }
      const g = S - 0.7
      let start = 0
      while (start < awakeCount) {
        const bk = bucket[order[start]]
        ctx.fillStyle = colour(bk)
        ctx.beginPath()
        let e = start
        while (e < awakeCount && bucket[order[e]] === bk) {
          const i = order[e]
          ctx.rect(x[i] - g / 2, y[i] - g / 2, g, g)
          e++
        }
        ctx.fill()
        start = e
      }
      raf = requestAnimationFrame(frame)
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }

    // Pointer tracking (listened on window: text and gradients sit above the photo).
    let inside = false
    let lastX = 0
    let lastY = 0
    let engaged = false
    const engage = () => {
      if (!engaged) {
        engaged = true
        onInteractRef.current?.()
      }
    }
    const local = (cx: number, cy: number) => {
      const b = canvas.getBoundingClientRect()
      return [cx - b.left, cy - b.top] as const
    }
    const within = (cx: number, cy: number) => {
      const b = root.getBoundingClientRect()
      return cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom
    }
    const onMove = (e: PointerEvent) => {
      if (!within(e.clientX, e.clientY)) {
        inside = false
        return
      }
      const [px, py] = local(e.clientX, e.clientY)
      if (!inside) {
        inside = true
        lastX = px
        lastY = py
        if (e.pointerType !== "touch") engage()
        return
      }
      const mx = Math.max(-40, Math.min(40, px - lastX))
      const my = Math.max(-40, Math.min(40, py - lastY))
      lastX = px
      lastY = py
      if (Math.abs(mx) + Math.abs(my) < 0.5) return
      push(px, py, mx, my)
    }
    const onDown = (e: PointerEvent) => {
      if (!within(e.clientX, e.clientY)) return
      const [px, py] = local(e.clientX, e.clientY)
      inside = true
      lastX = px
      lastY = py
      engage()
      push(px, py, 0, 0, 7)
    }
    const onLeave = () => {
      inside = false
    }

    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onDown, { passive: true })
    document.documentElement.addEventListener("mouseleave", onLeave)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      img.onload = null
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      document.documentElement.removeEventListener("mouseleave", onLeave)
    }
  }, [src, objectPosition])

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-0" />
}
