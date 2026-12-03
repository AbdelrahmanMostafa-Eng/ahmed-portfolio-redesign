"use client"

import * as React from "react"
import Lenis from "lenis"
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

/** Inertial smooth scrolling on desktop pointers. Off for touch and reduced motion. */
export function SmoothScroll() {
  React.useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!fine || reduced) return
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      wheelMultiplier: 1,
      anchors: { offset: -88 },
      stopInertiaOnNavigate: true,
    })
    // Shared so other controls (e.g. the floating back-to-top button) can glide with it.
    const w = window as unknown as { __lenis?: Lenis }
    w.__lenis = lenis
    return () => {
      if (w.__lenis === lenis) delete w.__lenis
      lenis.destroy()
    }
  }, [])
  return null
}

const GLYPHS_LATIN = "01<>/\\[]{}#_=+*%$&?:;ABCDEFX"
const GLYPHS_ARABIC = "ابتثجحخدذرزسشصضطظعغفقكلمنهوي٠١"
const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s)

/**
 * Digital "decode" on hover: the label breaks into code glyphs, then resolves
 * back into the word from its first letter to its last, with a block cursor
 * and a faint RGB split. Fires when the closest `.group` ancestor (or the
 * label itself) is hovered or focused. The real text stays in the DOM, so
 * layout never shifts and screen readers read it normally.
 */
export function DecodeText({ children, className }: { children: string; className?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [frame, setFrame] = React.useState<{ done: string; noise: string } | null>(null)

  React.useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const host = (el.closest(".group") as HTMLElement | null) ?? el
    const chars = Array.from(children)
    const pool = hasArabic(children) ? GLYPHS_ARABIC : GLYPHS_LATIN
    const pick = () => pool[Math.floor(Math.random() * pool.length)]
    const SCRAMBLE = 110
    const total = Math.min(720, 320 + chars.length * 26)
    let raf = 0
    let start = 0
    let last = 0

    const tick = (t: number) => {
      if (!start) start = t
      const e = t - start
      if (e >= total) {
        setFrame(null)
        raf = 0
        return
      }
      if (t - last >= 45) {
        last = t
        const p = Math.max(0, (e - SCRAMBLE) / (total - SCRAMBLE))
        const k = Math.floor(p * chars.length)
        setFrame({
          done: chars.slice(0, k).join(""),
          noise: chars
            .slice(k)
            .map((c) => (c === " " ? " " : pick()))
            .join(""),
        })
      }
      raf = requestAnimationFrame(tick)
    }
    const run = () => {
      if (raf) return
      start = 0
      last = 0
      raf = requestAnimationFrame(tick)
    }
    host.addEventListener("mouseenter", run)
    host.addEventListener("focusin", run)
    return () => {
      cancelAnimationFrame(raf)
      setFrame(null)
      host.removeEventListener("mouseenter", run)
      host.removeEventListener("focusin", run)
    }
  }, [children])

  return (
    <span ref={ref} className={cn("decode", frame && "is-decoding", className)}>
      <span className="decode-base">{children}</span>
      {frame && (
        <span aria-hidden className="decode-fx">
          {frame.done}
          <span className="decode-noise">{frame.noise}</span>
          <span className="decode-caret" />
        </span>
      )}
    </span>
  )
}

/** Counts up from zero once on screen (after the intro has lifted). */
export function CountUp({ value, suffix = "", delay = 0 }: { value: number; suffix?: string; delay?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [n, setN] = React.useState(value)

  React.useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    setN(0)
    let raf = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const run = () => {
      let t0 = 0
      const step = (t: number) => {
        if (!t0) t0 = t
        const k = Math.min(1, (t - t0) / 1400)
        setN(Math.round(value * (1 - Math.pow(1 - k, 3))))
        if (k < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }
    const afterIntro = () => {
      if (document.documentElement.dataset.intro) timer = setTimeout(afterIntro, 120)
      else timer = setTimeout(run, delay * 1000)
    }
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        io.disconnect()
        afterIntro()
      }
    })
    io.observe(el)
    return () => {
      io.disconnect()
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [value, delay])

  return (
    <span ref={ref} suppressHydrationWarning>
      {n}
      {suffix}
    </span>
  )
}

/** Moves its child slightly slower than the page for a sense of depth. */
export function Parallax({
  children,
  className,
  amount = 8,
  overlay,
}: {
  children: React.ReactNode
  className?: string
  amount?: number
  /** Rendered on top, inside the clipped box, without the parallax movement. */
  overlay?: React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  const y = useTransform(scrollYProgress, [0, 1], [`-${amount}%`, `${amount}%`])
  return (
    <div ref={ref} className={cn("relative overflow-hidden", className)}>
      <motion.div className="absolute inset-x-0" style={{ top: `-${amount}%`, bottom: `-${amount}%`, y: reduced ? 0 : y }}>
        {children}
      </motion.div>
      {overlay}
    </div>
  )
}
