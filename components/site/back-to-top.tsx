"use client"

import * as React from "react"
import type Lenis from "lenis"
import { ArrowUp } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { DecodeText } from "@/components/ui/premium"
import { cn } from "@/lib/utils"

const SIZE = 56
const R = 27.25
const C = 2 * Math.PI * R

/**
 * Floating "back to top" control: appears once the visitor has scrolled past
 * the first screen, its outline fills with the brand gradient as the page is
 * read, and a small label with the reading progress slides out on hover.
 */
export function BackToTop() {
  const { t } = useLanguage()
  const id = React.useId().replace(/:/g, "")
  const ring = React.useRef<SVGCircleElement>(null)
  const percent = React.useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const y = window.scrollY
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0
      ring.current?.style.setProperty("stroke-dashoffset", String(C * (1 - p)))
      if (percent.current) percent.current.textContent = `${Math.round(p * 100)}%`
      setVisible(y > window.innerHeight * 0.6)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [])

  const toTop = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const lenis = (window as unknown as { __lenis?: Lenis }).__lenis
    if (lenis && !reduced) lenis.scrollTo(0, { duration: 1.6, easing: (x: number) => 1 - Math.pow(1 - x, 4) })
    else window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })
    document.getElementById("top")?.focus({ preventScroll: true })
  }

  const label = t("Back to top", "العودة للأعلى")

  return (
    <div
      className={cn(
        "fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] end-5 z-30 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] md:bottom-8 md:end-8",
        visible ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-6 scale-90 opacity-0",
      )}
      aria-hidden={!visible}
    >
      <button
        type="button"
        onClick={toTop}
        tabIndex={visible ? 0 : -1}
        aria-label={label}
        className="group relative grid size-12 place-items-center rounded-full bg-background/80 text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.05),0_18px_40px_-18px_rgb(0_0_0/0.35)] backdrop-blur-md transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 active:scale-95 md:size-14"
      >
        {/* Reading-progress ring: a hairline track, filled with the brand gradient as the page scrolls. */}
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="pointer-events-none absolute inset-0 size-full -rotate-90" aria-hidden>
          <defs>
            <linearGradient id={`btt-${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#215a83" />
              <stop offset="55%" stopColor="#4f8ab6" />
              <stop offset="100%" stopColor="#e8913a" />
            </linearGradient>
          </defs>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5" />
          <circle
            ref={ring}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke={`url(#btt-${id})`}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C}
          />
        </svg>

        {/* Arrow leaves through the top and a fresh one rises from below on hover. */}
        <span className="relative block size-4 overflow-hidden" aria-hidden>
          <ArrowUp className="absolute inset-0 size-4 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full" strokeWidth={1.75} />
          <ArrowUp className="absolute inset-0 size-4 translate-y-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0" strokeWidth={1.75} />
        </span>

        {/* Label pill slides out to the inline-start side on hover / focus (desktop). */}
        <span
          className="pointer-events-none absolute end-full top-1/2 me-3 hidden -translate-y-1/2 translate-x-2 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-background/85 px-3.5 py-2 text-xs opacity-0 shadow-[var(--shadow-lift)] backdrop-blur-md transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 md:inline-flex rtl:-translate-x-2 rtl:group-hover:translate-x-0"
          aria-hidden
        >
          <DecodeText>{label}</DecodeText>
          <span className="h-3 w-px bg-border" />
          <span ref={percent} className="font-mono text-[10.5px] tabular-nums text-muted-foreground" dir="ltr">
            0%
          </span>
        </span>
      </button>
    </div>
  )
}
