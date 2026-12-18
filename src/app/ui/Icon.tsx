/**
 * The shell's few icons: drawn inline (no icon font, no request), one stroke weight, currentColor.
 * Decorative: every control that uses one carries its own accessible name.
 */
const PATHS = {
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  pause: (
    <>
      <path d="M9 6v12" />
      <path d="M15 6v12" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  /** labels on the body: a tag on a leader line */
  labels: (
    <>
      <rect x="3.5" y="3.5" width="17" height="9" rx="2" />
      <path d="M7.5 8h9" />
      <path d="M12 12.5v5" />
      <circle cx="12" cy="19.5" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  /** more about this: the whole explanation, on demand */
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.8" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
    /** one stop back, one stop on */
  prev: (
    <>
      <path d="M7 6v12" />
      <path d="M18 6.5v11L10 12z" fill="currentColor" stroke="none" />
    </>
  ),
  next: (
    <>
      <path d="M17 6v12" />
      <path d="M6 6.5v11l8-5.5z" fill="currentColor" stroke="none" />
    </>
  ),
  /** follow the guide: a view centred again */
  guide: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
    </>
  ),
  replay: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4 4v4.5h4.5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  chevron: <path d="M9 6l6 6-6 6" />,
  baby: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
    </>
  ),
  body: (
    <>
      <circle cx="12" cy="6" r="2.75" />
      <path d="M6.5 20.5v-5.25C6.5 12.4 8.9 10.5 12 10.5s5.5 1.9 5.5 4.75v5.25" />
    </>
  ),
  plate: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.5" />
    </>
  ),
  wave: <path d="M4 12c2-4 4-4 6 0s4 4 6 0 3-3 4-1.5" />,
  download: (
    <>
      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 19.5h14" />
    </>
  ),
  trash: (
    <>
      <path d="M5 7h14M10 4h4M7 7l.8 12.2c.1.9.8 1.8 1.7 1.8h5c.9 0 1.6-.9 1.7-1.8L17 7" />
    </>
  ),
  external: (
    <>
      <path d="M14 5h5v5M19 5l-8 8" />
      <path d="M18 14v4.5c0 .8-.7 1.5-1.5 1.5h-11c-.8 0-1.5-.7-1.5-1.5v-11C4 6.7 4.7 6 5.5 6H10" />
    </>
  ),
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  )
}
