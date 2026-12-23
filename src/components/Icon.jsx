import { icons } from '../engine/icons.js'

const allIcons = {
  ...icons,
  gate: '<path d="M2 21h5V9M17 9v12h5M3 21V8M21 21V8M2 4h20v4H2zM7 14a5 5 0 0 1 10 0M2 18h5M17 18h5"/>',
  wa: '<path d="M20.7 12A8.9 8.9 0 0 1 7.45 19.8L3 21l1.18-4.42A8.9 8.9 0 1 1 20.7 12Z"/><path stroke="none" fill="currentColor" d="M8.1 7.4c-.37.1-1 1-1 2 0 2.95 4.6 7.5 7.65 7.1.86-.1 1.98-.78 2.02-2.04 0-.4-2.36-1.62-2.64-1.56-.36.11-1 1.24-1.3 1.24-.9-.18-3.03-2.02-3.22-2.84 0-.22.87-.93.87-1.33 0-.23-.88-2.49-1.15-2.6-.35-.12-.92-.08-1.23.03Z"/>',
}

export default function Icon({ name, size = 19 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: allIcons[name] || '' }}
    />
  )
}

