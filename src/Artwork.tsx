import { memo, useEffect, useRef } from 'react'

// Draw a folded sheet of dots. A static canvas avoids thousands of DOM nodes.
export const Wave = memo(function Wave() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(2, 2)
    for (let i = 0; i < 100; i++) {
      const u = i / 99
      for (let j = 0; j < 20; j++) {
        const v = j / 19
        const x = 5 + i * 6.6
        const wave = Math.sin(u * 10.4 - 0.8 + v * 1.6)
        const y = 76 + wave * (22 + 16 * u) + (v - 0.5) * 68 + Math.sin(u * 7 - 1.6) * 11
        const strength =
          Math.pow(Math.sin(u * Math.PI), 1.6) * (0.38 + 0.62 * Math.sin(v * Math.PI))
        ctx.fillStyle = `rgba(0, 157, 118, ${strength * 0.76})`
        ctx.beginPath()
        ctx.arc(x, y, 0.65 + 0.79 * strength, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }, [])
  return <canvas aria-hidden="true" className="wave" ref={ref} width="1340" height="320" />
})

export function Diagram() {
  return (
    <svg className="diagram" aria-hidden="true" viewBox="0 0 274 116" fill="none">
      <g stroke="currentColor" strokeWidth="1.6">
        <path d="M65 58h35c43 0 34-40 78-40h26M100 58c43 0 34 40 78 40h26" />
        <path d="M65 58h140" stroke="var(--green)" strokeWidth="2" />
        <rect x="28" y="39" width="38" height="38" rx="9" fill="var(--surface)" />
        <path stroke="var(--muted)" strokeLinecap="round" d="M39 52h16m-16 6h16m-16 6h9" />
        {[0, 1, 2].map((n) => (
          <g key={n} transform={`translate(202 ${3 + n * 40})`}>
            <rect
              width="34"
              height="30"
              rx="7"
              stroke={n === 1 ? 'var(--green)' : 'currentColor'}
              fill={n === 1 ? 'var(--tint)' : 'var(--surface)'}
            />
            <text
              x="17"
              y="20"
              textAnchor="middle"
              stroke="none"
              fill={n === 1 ? 'var(--accent)' : 'var(--muted)'}
              fontFamily="IBM Plex Mono, monospace"
              fontSize="14"
              fontWeight="500"
            >
              {'ABC'[n]}
            </text>
          </g>
        ))}
        <circle
          cx="103"
          cy="58"
          r="4.3"
          fill="var(--surface)"
          stroke="var(--green)"
          strokeWidth="2"
        />
        <circle cx="169" cy="58" r="3" fill="var(--green)" stroke="none" className="pulse" />
      </g>
    </svg>
  )
}

export function GitHub() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .7a11.5 11.5 0 0 0-3.63 22.41c.57.11.79-.25.79-.55v-2.14c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.64 1.59.24 2.76.12 3.05a4.45 4.45 0 0 1 1.19 3.09c0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.14c0 .31.21.67.79.55A11.5 11.5 0 0 0 12 .7Z" />
    </svg>
  )
}
