import { useId, type ReactNode } from 'react'
import { COLOR } from '../../design/tokens'
import { SUBSTANCE_INFO } from '../../shared/substances'
import type { FoodId } from '../../shared/types'

/**
 * The foods, drawn for Inside Nine (workstream A): one set of small illustrations in one style, so
 * the plate looks the same on every phone (platform emoji do not). Soft shapes lit from the top
 * left like the 3D scene, a warm rim of light, a soft shadow on the plate. Every colour comes from
 * the design tokens and the particle colours (SUBSTANCE_INFO), mixed: no other hex values.
 *
 * Data-driven: a food without a drawing here shows the quiet generic dish, never an emoji, so adding
 * a food needs no new code path (a drawing can follow).
 */

// --- palette: tokens and particle colours, mixed ---------------------------------------------------

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
/** `a` mixed toward `b` by t (0 = a, 1 = b); #rrggbb in and out. */
export const mix = (a: string, b: string, t: number) =>
  '#' +
  hex(a)
    .map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0'))
    .join('')

const S = SUBSTANCE_INFO
const P = {
  shell: mix(S.fats.color, S.calcium.color, 0.35),
  white: S.calcium.color,
  cream: S.fats.color,
  yolk: S.glucose.color,
  green: S.folate.color,
  orange: S.vitaminD.color,
  red: S.iron.color,
  salmon: COLOR.accent,
  brown: mix(S.iron.color, COLOR.bg, 0.45),
  roast: mix(S.iron.color, COLOR.bg, 0.6),
  coffee: mix(S.iron.color, COLOR.bg, 0.72),
  crust: mix(S.vitaminD.color, S.iron.color, 0.35),
  glass: COLOR.rimLight,
  shadow: COLOR.bg,
}

/** A vertical light-to-base gradient (the key light comes from above). */
function Shade({ id, color, light = 0.45 }: { id: string; color: string; light?: number }) {
  return (
    <linearGradient id={id} x1="0.2" y1="0" x2="0.6" y2="1">
      <stop offset="0" stopColor={mix(color, COLOR.keyLight, light)} />
      <stop offset="1" stopColor={mix(color, COLOR.bg, 0.12)} />
    </linearGradient>
  )
}

/** The frame of every drawing: 64 x 64, a soft shadow where the food sits on the plate. */
function Art({ size, children, shadow = [32, 54, 20, 4] }: { size: number; children: ReactNode; shadow?: [number, number, number, number] }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false" className="app-food-art">
      <ellipse cx={shadow[0]} cy={shadow[1]} rx={shadow[2]} ry={shadow[3]} fill={P.shadow} opacity={0.55} />
      {children}
    </svg>
  )
}

type Drawing = (u: (name: string) => string, size: number) => ReactNode

const RIM = { stroke: mix(COLOR.keyLight, COLOR.bg, 0.05), strokeOpacity: 0.55, strokeWidth: 1, strokeLinejoin: 'round' as const }

const DRAWINGS: Partial<Record<FoodId, Drawing>> = {
  eggs: (u, size) => (
    <Art size={size} shadow={[32, 54, 22, 4]}>
      <defs>
        <Shade id={u('shell')} color={P.shell} light={0.5} />
        <Shade id={u('yolk')} color={P.yolk} light={0.3} />
      </defs>
      <path d="M25 9C16.5 9 11 22 11 32.5 11 44 17 52 25 52s14-8 14-19.5C39 22 33.5 9 25 9Z" fill={`url(#${u('shell')})`} {...RIM} />
      <ellipse cx="42" cy="43" rx="13" ry="10" fill={P.white} {...RIM} />
      <ellipse cx="42" cy="43" rx="13" ry="10" fill={mix(P.white, COLOR.bg, 0.1)} opacity="0.4" />
      <circle cx="42" cy="42.5" r="5.6" fill={`url(#${u('yolk')})`} />
      <ellipse cx="20.5" cy="20" rx="3" ry="5" fill={COLOR.keyLight} opacity="0.55" transform="rotate(-20 20.5 20)" />
    </Art>
  ),
  lentils: (_u, size) => {
    // a low mound of small flat discs, back rows first
    const seeds: [number, number, number, number][] = []
    const rows: [number, number, number][] = [
      [30, 4, 2],
      [35, 8, 4],
      [40, 12, 5],
      [45, 15, 6],
    ]
    let k = 0
    for (const [y, half, n] of rows)
      for (let i = 0; i < n; i++) {
        const x = 32 - half + (n === 1 ? half : (i * 2 * half) / (n - 1)) + ((k * 7) % 3) - 1
        seeds.push([x, y + ((k * 5) % 3) - 1, ((k * 47) % 60) - 30, k % 3])
        k++
      }
    const tones = [P.red, mix(P.red, P.orange, 0.5), mix(P.red, COLOR.bg, 0.25)]
    return (
      <Art size={size} shadow={[32, 52, 21, 4]}>
        {seeds.map(([x, y, r, t], i) => (
          <g key={i} transform={`rotate(${r} ${x} ${y})`}>
            <ellipse cx={x} cy={y} rx="4.6" ry="3.2" fill={tones[t]} stroke={mix(tones[t], COLOR.bg, 0.45)} strokeWidth="0.7" />
            <ellipse cx={x - 1.2} cy={y - 1} rx="1.8" ry="0.8" fill={COLOR.keyLight} opacity="0.4" />
          </g>
        ))}
      </Art>
    )
  },
  salmon: (u, size) => (
    <Art size={size} shadow={[32, 52, 23, 4]}>
      <defs>
        <Shade id={u('f')} color={P.salmon} light={0.25} />
      </defs>
      <path d="M8 40c2-12 12-22 27-24 9-1 18 2 21 7 2 4-1 9-6 13-8 7-22 12-34 11-6-1-9-3-8-7Z" fill={`url(#${u('f')})`} {...RIM} />
      <path d="M8.5 41c8 2 20 0 31-6 7-4 13-9 16.5-13" fill="none" stroke={mix(P.salmon, COLOR.bg, 0.35)} strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
      {[
        'M22 22c3 5 4 11 2 17',
        'M31 18c3 6 4 12 1 19',
        'M40 17c3 5 3 11 0 16',
        'M48 19c2 4 2 8 0 11',
      ].map((d, i) => (
        <path key={i} d={d} fill="none" stroke={P.cream} strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
      ))}
    </Art>
  ),
  yogurt: (u, size) => (
    <Art size={size} shadow={[32, 55, 16, 3.5]}>
      <defs>
        <Shade id={u('y')} color={P.white} light={0.6} />
        <linearGradient id={u('glass')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={P.glass} stopOpacity="0.35" />
          <stop offset="0.5" stopColor={P.glass} stopOpacity="0.1" />
          <stop offset="1" stopColor={P.glass} stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <path d="M16 26h32l-3 24c-.4 3.3-2.7 5.5-6 5.5H25c-3.3 0-5.6-2.2-6-5.5Z" fill={`url(#${u('y')})`} />
      <path d="M16 26h32l-3 24c-.4 3.3-2.7 5.5-6 5.5H25c-3.3 0-5.6-2.2-6-5.5Z" fill={`url(#${u('glass')})`} {...RIM} />
      <path d="M17 26c2-5 8-8 15-8s13 3 15 8c-4 2-10 3-15 3s-11-1-15-3Z" fill={`url(#${u('y')})`} {...RIM} />
      <path d="M27 20c1-5 5-8 8-7 3 1 2 4-1 5" fill={P.white} stroke={mix(P.white, COLOR.bg, 0.3)} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M38 21l13-13" stroke={mix(P.glass, COLOR.bg, 0.15)} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M38 21l13-13" stroke={COLOR.keyLight} strokeOpacity="0.5" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M21 31l1.8 19" stroke={COLOR.keyLight} strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" />
    </Art>
  ),
  coffee: (u, size) => (
    <Art size={size} shadow={[30, 55, 23, 4]}>
      <defs>
        <Shade id={u('cup')} color={P.white} light={0.4} />
      </defs>
      <ellipse cx="30" cy="51" rx="22" ry="5" fill={mix(P.white, COLOR.bg, 0.25)} {...RIM} />
      <path d="M44 31c7 0 8 9 1 10" fill="none" stroke={P.white} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M12 27h34l-2.5 17c-.6 4-3.6 6.5-7.5 6.5H22c-3.9 0-6.9-2.5-7.5-6.5Z" fill={`url(#${u('cup')})`} {...RIM} />
      <ellipse cx="29" cy="27" rx="17" ry="4" fill={P.coffee} {...RIM} />
      <ellipse cx="25" cy="26.4" rx="5" ry="1.2" fill={P.crust} opacity="0.5" />
      {['M24 19c-2-3 2-5 0-8', 'M32 19c-2-3 2-5 0-8'].map((d, i) => (
        <path key={i} d={d} fill="none" stroke={COLOR.keyLight} strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
      ))}
    </Art>
  ),
  spinach: (u, size) => (
    <Art size={size} shadow={[32, 53, 20, 4]}>
      <defs>
        <Shade id={u('a')} color={P.green} light={0.2} />
        <Shade id={u('b')} color={mix(P.green, COLOR.bg, 0.3)} light={0.25} />
      </defs>
      <path d="M44 50C30 50 18 40 19 26c1-10 9-16 18-15 10 1 16 10 15 21-1 8-3 14-8 18Z" fill={`url(#${u('b')})`} {...RIM} />
      <path d="M22 52C11 46 8 33 14 24c5-8 15-9 21-3 7 7 6 19-1 26-3 3-7 5-12 5Z" fill={`url(#${u('a')})`} {...RIM} />
      <path d="M22 52c2-9 4-17 9-27" fill="none" stroke={mix(P.green, COLOR.keyLight, 0.55)} strokeWidth="1.4" strokeLinecap="round" />
      {['M24 42l-6-5', 'M26 36l7-3', 'M28 30l-6-6'].map((d, i) => (
        <path key={i} d={d} fill="none" stroke={mix(P.green, COLOR.keyLight, 0.55)} strokeWidth="1.1" strokeLinecap="round" opacity="0.8" />
      ))}
    </Art>
  ),
  beef: (u, size) => (
    <Art size={size} shadow={[32, 52, 23, 4]}>
      <defs>
        <Shade id={u('m')} color={P.roast} light={0.3} />
        <clipPath id={u('cut')}>
          <path d="M9 31c0-9 7-15 16-15 5 0 8 3 13 3 8 0 17 3 17 11 0 11-11 19-27 19C16 49 9 42 9 31Z" />
        </clipPath>
      </defs>
      <path d="M9 31c0-9 7-15 16-15 5 0 8 3 13 3 8 0 17 3 17 11 0 11-11 19-27 19C16 49 9 42 9 31Z" fill={`url(#${u('m')})`} {...RIM} />
      <g clipPath={`url(#${u('cut')})`}>
        <path d="M9 37c6 10 25 13 38 6 5-3 8-7 9-12v20H9Z" fill={P.cream} opacity="0.5" />
        {['M14 22l26 22', 'M22 17l28 24', 'M31 16l24 21'].map((d, i) => (
          <path key={i} d={d} fill="none" stroke={P.coffee} strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
        ))}
      </g>
      <ellipse cx="22" cy="22" rx="6" ry="2" fill={COLOR.keyLight} opacity="0.28" transform="rotate(-15 22 22)" />
    </Art>
  ),
  oats: (u, size) => {
    const flakes: [number, number, number][] = [
      [24, 30, -20],
      [32, 28, 15],
      [40, 30, -5],
      [28, 34, 30],
      [37, 34, -25],
    ]
    return (
      <Art size={size} shadow={[32, 55, 20, 3.5]}>
        <defs>
          <Shade id={u('bowl')} color={P.glass} light={0.2} />
          <Shade id={u('p')} color={P.cream} light={0.3} />
        </defs>
        <path d="M10 31h44c0 12-9 22-22 22S10 43 10 31Z" fill={`url(#${u('bowl')})`} {...RIM} />
        <ellipse cx="32" cy="31" rx="22" ry="6" fill={`url(#${u('p')})`} {...RIM} />
        {flakes.map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx="3.4" ry="2" fill={mix(P.crust, P.cream, 0.45)} stroke={mix(P.crust, COLOR.bg, 0.2)} strokeWidth="0.6" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </Art>
    )
  },
  milk: (u, size) => (
    <Art size={size} shadow={[32, 56, 13, 3]}>
      <defs>
        <Shade id={u('m')} color={P.white} light={0.4} />
      </defs>
      <path d="M20 10h24l-3 42c-.2 2.5-2 4-4.5 4h-9c-2.5 0-4.3-1.5-4.5-4Z" fill={P.glass} opacity="0.18" {...RIM} />
      <path d="M21.3 22h21.4l-2.2 30c-.2 2-1.6 3.2-3.6 3.2h-9.8c-2 0-3.4-1.2-3.6-3.2Z" fill={`url(#${u('m')})`} />
      <ellipse cx="32" cy="22" rx="10.7" ry="2" fill={COLOR.keyLight} opacity="0.7" />
      <path d="M24 26l1.5 24" stroke={COLOR.keyLight} strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" />
    </Art>
  ),
  orange: (u, size) => (
    <Art size={size} shadow={[32, 55, 20, 3.5]}>
      <defs>
        <Shade id={u('o')} color={P.orange} light={0.3} />
        <radialGradient id={u('pulp')}>
          <stop offset="0" stopColor={mix(P.orange, COLOR.keyLight, 0.55)} />
          <stop offset="1" stopColor={P.orange} />
        </radialGradient>
      </defs>
      <circle cx="32" cy="33" r="20" fill={`url(#${u('o')})`} {...RIM} />
      <circle cx="32" cy="33" r="16.5" fill={mix(P.cream, P.orange, 0.2)} />
      {Array.from({ length: 8 }, (_, i) => {
        const a0 = (i / 8) * Math.PI * 2 + 0.06
        const a1 = ((i + 1) / 8) * Math.PI * 2 - 0.06
        const r = 15
        const p = (a: number) => `${(32 + Math.cos(a) * r).toFixed(2)} ${(33 + Math.sin(a) * r).toFixed(2)}`
        return <path key={i} d={`M32.8 33.4 L${p(a0)} A${r} ${r} 0 0 1 ${p(a1)}Z`} fill={`url(#${u('pulp')})`} transform={`rotate(0)`} />
      })}
      <circle cx="32" cy="33" r="1.4" fill={P.cream} />
    </Art>
  ),
  broccoli: (u, size) => (
    <Art size={size} shadow={[32, 55, 16, 3.5]}>
      <defs>
        <Shade id={u('g')} color={mix(P.green, COLOR.bg, 0.25)} light={0.3} />
        <Shade id={u('s')} color={mix(P.green, P.cream, 0.5)} light={0.2} />
      </defs>
      <path d="M27 54l2-16h6l2 16Z" fill={`url(#${u('s')})`} {...RIM} />
      <path d="M30 42l-7-6M34 42l7-6" stroke={mix(P.green, P.cream, 0.5)} strokeWidth="3" strokeLinecap="round" />
      {[
        [21, 30, 9],
        [43, 30, 9],
        [32, 22, 11],
        [27, 34, 7],
        [38, 34, 7],
      ].map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill={`url(#${u('g')})`} {...RIM} strokeOpacity={0.3} />
          <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill={mix(P.green, COLOR.keyLight, 0.4)} opacity="0.7" />
        </g>
      ))}
    </Art>
  ),
  bread: (u, size) => (
    <Art size={size} shadow={[32, 55, 20, 3.5]}>
      <defs>
        <Shade id={u('c')} color={P.crust} light={0.2} />
        <Shade id={u('in')} color={P.cream} light={0.35} />
      </defs>
      <path d="M14 53V27c-5-2-6-8-3-12 3-5 10-7 21-7s18 2 21 7c3 4 2 10-3 12v26Z" fill={`url(#${u('c')})`} {...RIM} />
      <path d="M18 50V25c-4-1.5-4.5-6-2.5-8.5 2.5-3.5 8-5 16.5-5s14 1.5 16.5 5c2 2.5 1.5 7-2.5 8.5v25Z" fill={`url(#${u('in')})`} />
      {[
        [26, 29],
        [37, 26],
        [31, 38],
        [40, 40],
        [24, 44],
      ].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="1.6" ry="1" fill={mix(P.crust, P.cream, 0.5)} opacity="0.8" />
      ))}
    </Art>
  ),
}

/** The generic dish for a food without its own drawing yet. */
const DISH: Drawing = (u, size) => (
  <Art size={size}>
    <defs>
      <Shade id={u('d')} color={P.glass} light={0.2} />
    </defs>
    <path d="M10 32h44c0 11-9 20-22 20S10 43 10 32Z" fill={`url(#${u('d')})`} {...RIM} />
    <ellipse cx="32" cy="32" rx="22" ry="5.5" fill={mix(P.glass, COLOR.bg, 0.3)} {...RIM} />
  </Art>
)

/** The drawing of a food (or the generic dish), `size` px square. */
export function FoodArt({ id, size = 44 }: { id: FoodId; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const u = (name: string) => `food-${uid}-${name}`
  return <>{(DRAWINGS[id] ?? DISH)(u, size)}</>
}

/** Whether a food has its own drawing (tests: every food of the plate has one). */
export const hasFoodArt = (id: FoodId) => !!DRAWINGS[id]
