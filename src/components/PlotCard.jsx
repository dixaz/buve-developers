import { useEffect, useRef } from 'react'
import { palette } from '../engine/plots.js'
import Icon from './Icon.jsx'

export function Chip({ status, statusLabel }) {
  return (
    <span
      className="chip"
      style={{ color: palette[status][1], background: palette[status][2] }}
    >
      <i style={{ background: palette[status][0] }} />
      {statusLabel(status)}
    </span>
  )
}

function PlotDiagram({ o, ft, t }) {
  const xs = o.shape.map(a => a[0])
  const zs = o.shape.map(a => a[1])
  const X = Math.min(...xs)
  const Z = Math.min(...zs)
  const w = Math.max(...xs) - X
  const h = Math.max(...zs) - Z
  const horizontal = o.x === -40
  const unit = Math.min(134 / w, 96 / h)
  const W = w * unit
  const H = h * unit
  const a = 142 - W / 2
  const b = 74 - H / 2
  const pts = o.shape.map(([x, z]) => [a + (x - X) * unit, b + (z - Z) * unit])

  const lanes = []
  if (o.face.includes('S')) lanes.push([a - 18, b + H + 13, a + W + 18, b + H + 13])
  if (o.face.includes('N')) lanes.push([a - 18, b - 13, a + W + 18, b - 13])
  if (o.face.includes('E')) lanes.push([a + W + 13, b - 18, a + W + 13, b + H + 18])
  if (o.face.includes('W')) lanes.push([a - 13, b - 18, a - 13, b + H + 18])

  const renderTag = (tx, ty, s) => {
    const tw = s.length * 6.1 + 14
    return (
      <g transform={`translate(${tx} ${ty})`}>
        <rect width={tw} height="19" rx="5" x={-tw / 2} y="-10" fill="white" stroke="#d6e6dd" />
        <text fontSize="11.5" textAnchor="middle" y="3.6" fontWeight="700" fill="#174d3c">
          {s}
        </text>
      </g>
    )
  }

  const label1 = ft(horizontal ? o.length : o.width)
  const label2 = ft(horizontal ? o.width : o.length)

  return (
    <svg viewBox="0 0 310 148" width="100%" height="100%" aria-label={t('Plot dimensions', 'மனை அளவுகள்')}>
      {lanes.map(([x, y, u, v], idx) => {
        const d = `M${x} ${y}L${u} ${v}`
        return (
          <g key={idx}>
            <path d={d} stroke="#c0ccc6" strokeWidth="13" />
            <path d={d} stroke="#fff" strokeWidth="1.4" strokeDasharray="6 4" />
          </g>
        )
      })}
      <polygon
        points={pts.map(c => c.join(',')).join(' ')}
        fill={palette[o.status][0]}
        fillOpacity=".54"
        stroke={palette[o.status][1]}
        strokeWidth="1.8"
      />
      {pts.map((c, idx) => (
        <circle
          key={idx}
          cx={c[0]}
          cy={c[1]}
          r="2.6"
          fill="#fff"
          stroke={palette[o.status][1]}
          strokeWidth="1.4"
        />
      ))}
      {renderTag(142, o.face.includes('N') ? b + H + 13 : b - 13, label1)}
      {renderTag(o.face.includes('E') ? a - 32 : a + W + 12 + Math.max(22, label2.length * 3.2 + 8), 74, label2)}
      <g fill="#466759">
        <text x="24" y="23" fontSize="11" textAnchor="middle" fontWeight="700">
          N
        </text>
        <path d="M24 27 30 43 24 39 18 43Z" />
      </g>
    </svg>
  )
}

export default function PlotCard({
  p,
  mode,
  expanded,
  t,
  area,
  dims,
  ft,
  plotLabel,
  faces,
  road,
  statusLabel,
  booking,
  onToggleExpand,
  onSetExpand,
  onClose,
  onInfo,
  onShare,
  onFocus,
}) {
  const cardRef = useRef(null)
  const downYRef = useRef(0)

  useEffect(() => {
    if (cardRef.current) cardRef.current.scrollTop = 0
  }, [p, expanded])

  const onPointerDown = e => {
    downYRef.current = e.target.closest('.cardHead,.sub') && !e.target.closest('button') ? e.clientY : 0
  }
  const onPointerUp = e => {
    const moreBtn = document.getElementById('more')
    if (downYRef.current && Math.abs(e.clientY - downYRef.current) > 35 && moreBtn?.offsetWidth) {
      onSetExpand(e.clientY < downYRef.current)
    }
    downYRef.current = 0
  }
  const onPointerCancel = () => {
    downYRef.current = 0
  }

  if (!p) {
    return <aside id="card" aria-live="polite" ref={cardRef} />
  }

  const unknown = t('To confirm', 'உறுதி செய்ய வேண்டும்')
  const rows = [
    ['compass', t('Facing', 'திசை'), faces(p)],
    [
      'road',
      p.road.startsWith('H') ? t('Road frontage', 'சாலை முகப்பு') : t('Road width', 'சாலை அகலம்'),
      road(p),
    ],
    ['droplet', t('Water pipeline', 'குடிநீர்க் குழாய்'), p.water ?? unknown],
    ['sun', t('Solar streetlights', 'சூரிய மின்விளக்கு'), p.solar ?? unknown],
  ]
  const detailsLabel = expanded ? t('Less', 'மூடு') : t('Details', 'விவரம்')
  const closeLabel = mode === 'walk' ? t('Back to walk', 'நடைப்பயணத்திற்குத் திரும்பு') : t('Close plot', 'மூடு')
  const shareLabel = t('Share plot', 'மனையைப் பகிர்')
  const focusLabel = t('Zoom to plot', 'மனையைப் பெரிதாக்கு')

  return (
    <aside
      id="card"
      aria-live="polite"
      ref={cardRef}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <div className="cardHead">
        <h2>{plotLabel(p)}</h2>
        <Chip status={p.status} statusLabel={statusLabel} />
        <button id="more" aria-label={detailsLabel} title={detailsLabel} onClick={onToggleExpand}>
          {detailsLabel}
          <Icon name={expanded ? 'chevron-down' : 'chevron-up'} size={16} />
        </button>
        <button id="close" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      </div>
      <div className="sub">
        <strong>{area(p)}</strong>
        <span>{dims(p)}</span>
      </div>
      <div className="extra">
        <div className="diagram">
          <PlotDiagram o={p} ft={ft} t={t} />
          <button id="focus" aria-label={focusLabel} title={focusLabel} onClick={onFocus}>
            <Icon name="focus" size={18} />
          </button>
        </div>
        <div className="rows">
          {rows.map(([iconName, label, value]) => (
            <div key={iconName}>
              <Icon name={iconName} size={18} />
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="cta">
        <a className="primary" href={booking(p)} target="_blank" rel="noopener noreferrer">
          <Icon name="wa" size={23} />
          {p.status === 'available'
            ? t('Book on WhatsApp', 'WhatsApp முன்பதிவு')
            : t('Enquire on WhatsApp', 'WhatsApp விசாரணை')}
        </a>
        <button id="sharePlot" aria-label={shareLabel} title={shareLabel} onClick={onShare}>
          <Icon name="share-2" />
        </button>
      </div>
      <button id="note" onClick={onInfo}>
        <Icon name="info" size={14} />
        {t('Confirm availability with BUVE', 'நிலவரத்தை BUVE-யிடம் உறுதி செய்க')}
      </button>
    </aside>
  )
}

