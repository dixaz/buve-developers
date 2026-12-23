import { useEffect, useRef, useState } from 'react'
import { plots, byId, palette } from '../engine/plots.js'
import Icon from './Icon.jsx'
import { Chip } from './PlotCard.jsx'

export default function Modals({
  modalState,
  onClose,
  onOpenPoster,
  onPickPlot,
  t,
  area,
  plotLabel,
  faces,
  statusLabel,
  shareUrl,
}) {
  const dialogRef = useRef(null)
  const posterRef = useRef(null)
  const resultsRef = useRef(null)
  const [posterLarge, setPosterLarge] = useState(false)
  const [copied, setCopied] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (modalState) {
      setPosterLarge(false)
      setCopied(false)
      if (modalState.type === 'finder') {
        setSearchQuery('')
        setFilter('all')
      }
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [modalState])

  useEffect(() => {
    if (resultsRef.current) resultsRef.current.scrollTop = 0
  }, [searchQuery, filter])

  const handleBackdropClick = e => {
    const dialog = dialogRef.current
    if (e.target === dialog) {
      const b = dialog.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) {
        onClose()
      }
    }
  }

  const handlePosterClick = e => {
    const box = posterRef.current
    if (!box) return
    const img = box.firstChild
    const rx = e.nativeEvent.offsetX / img.clientWidth
    const ry = e.nativeEvent.offsetY / img.clientHeight
    const nextLarge = !posterLarge
    setPosterLarge(nextLarge)
    requestAnimationFrame(() => {
      box.scrollLeft = rx * img.clientWidth - box.clientWidth / 2
      box.scrollTop = ry * img.clientHeight - box.clientHeight / 2
    })
  }

  const handleCopy = async () => {
    let ok = false
    try {
      await navigator.clipboard.writeText(shareUrl)
      ok = true
    } catch {
      const inp = document.getElementById('url')
      inp?.select()
      ok = document.execCommand('copy')
    }
    setCopied(ok ? 'yes' : 'manual')
  }

  let dialogClass = ''
  let title = ''
  let body = null

  if (modalState?.type === 'poster') {
    dialogClass = 'layout'
    title = t('Original layout', 'மூல வரைபடம்')
    body = (
      <>
        <div
          ref={posterRef}
          className={`poster${posterLarge ? ' large' : ''}`}
          onClick={handlePosterClick}
        >
          <img src="layout.webp" alt="Sri Angalamman Nagar project layout" />
        </div>
        <p>
          {t(
            'Tap the plan to zoom. A refers to the orange table and B to the yellow table.',
            'பெரிதாக்கப் படத்தைத் தொடவும். ஆரஞ்சு பட்டியல் A, மஞ்சள் பட்டியல் B.'
          )}
        </p>
      </>
    )
  } else if (modalState?.type === 'info') {
    title = t('About the layout', 'மனைப்பிரிவு விவரங்கள்')
    const origLabel = t('Original layout', 'மூல வரைபடம்')
    body = (
      <>
        <p>
          {t(
            'The BUVE layout lists 39 orange plots (A) and 16 yellow plots (B). The letters distinguish repeated plot numbers.',
            'BUVE வரைபடத்தில் உள்ள ஆரஞ்சு நிற 39 மனைகள் A என்றும், மஞ்சள் நிற 16 மனைகள் B என்றும் குறிக்கப்பட்டுள்ளன.'
          )}
        </p>
        <p>
          {t(
            'Please confirm availability, measurements, road access, water supply and solar lighting with BUVE Developers before booking.',
            'முன்பதிவு நிலவரம், அளவுகள், சாலை வசதி, குடிநீர் மற்றும் சூரிய விளக்குகளை BUVE Developers நிறுவனத்திடம் உறுதிப்படுத்தவும்.'
          )}
        </p>
        <p>
          {t(
            'The entrance artwork, proposed 10 ft compound wall, landscaping, distant hills and walks are design illustrations. Actual site conditions may differ.',
            '10 அடி சுற்றுச்சுவர், நுழைவாயில் மற்றும் சுற்றுப்புறங்கள் மாதிரிக் காட்சிகள்.'
          )}
        </p>
        <button id="openPlan" className="primary" aria-label={origLabel} title={origLabel} onClick={onOpenPoster}>
          <Icon name="map" />
          {t('View original layout', 'மூல வரைபடம்')}
        </button>
      </>
    )
  } else if (modalState?.type === 'share') {
    const o = modalState.plot
    title = t('Share ', 'பகிர் ') + (o ? plotLabel(o) : t('site', 'இணைப்பு'))
    const copyLabel = t('Copy link', 'நகலெடு')
    body = (
      <>
        <p>Sri Angalamman Nagar{o ? ' · ' + area(o) : ' · Polur'}</p>
        <div className="copy">
          <input id="url" aria-label="Link" readOnly value={shareUrl} />
          <button id="copy" className="primary" aria-label={copyLabel} title={copyLabel} onClick={handleCopy}>
            {copied === 'yes' ? (
              <>
                <Icon name="check" />
                {t('Copied', 'நகலானது')}
              </>
            ) : copied === 'manual' ? (
              t('Select & copy', 'நகலெடு')
            ) : (
              <>
                <Icon name="copy" size={17} />
                {copyLabel}
              </>
            )}
          </button>
        </div>
        <p>
          {location.hostname.endsWith('.chatgpt.site')
            ? t(
                'Access to this link follows the site’s privacy settings.',
                'இந்த இணைப்பைத் திறக்கத் தளத்தின் அணுகல் அனுமதி தேவைப்படலாம்.'
              )
            : t(
                'Copy this link to share the layout.',
                'வரைபடத்தைப் பகிர இந்த இணைப்பை நகலெடுக்கவும்.'
              )}
        </p>
      </>
    )
  } else if (modalState?.type === 'finder') {
    dialogClass = 'finder'
    title = t('Find a plot', 'மனை தேடுக')
    const hint = t('Enter a plot number, e.g. 22 or B7', 'மனை எண், எ.கா. 22 அல்லது B7')
    const q = searchQuery
      .trim()
      .toUpperCase()
      .replace(/PLOT|மனை|[ #.-]/g, '')
      .replace(/^([AB]?)0+/, '$1')
    let list = plots.filter(
      o => (filter === 'all' || o.status === filter) && (!q || o.id.startsWith(q) || String(o.n) === q)
    )
    if (list.some(o => o.id === q)) list = list.filter(o => o.id === q)
    const availCount = list.filter(o => o.status === 'available').length
    const filterKeys = ['all', ...Object.keys(palette).filter(s => plots.some(o => o.status === s))]

    body = (
      <>
        <div className="input">
          <Icon name="search" />
          <input
            type="search"
            id="q"
            autoFocus
            autoComplete="off"
            placeholder={hint}
            aria-label={hint}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && list.length > 0) {
                onClose()
                onPickPlot(byId[list[0].id], true)
              }
            }}
          />
        </div>
        <div className="filters">
          {filterKeys.map(s => {
            const label = s === 'all' ? t('All plots', 'அனைத்து மனைகள்') : statusLabel(s)
            return (
              <button
                key={s}
                id={'f' + s}
                className={filter === s ? 'primary' : ''}
                aria-label={label}
                title={label}
                onClick={() => setFilter(s)}
              >
                {label}
              </button>
            )
          })}
        </div>
        <div id="count">
          {list.length}
          {list.length === 1 ? t(' plot', ' மனை') : t(' plots', ' மனைகள்')} · {availCount}{' '}
          {statusLabel('available')}
        </div>
        <div id="results" ref={resultsRef}>
          {list.length > 0 ? (
            list.map(o => (
              <button
                key={o.id}
                data-plot={o.id}
                onClick={() => {
                  onClose()
                  onPickPlot(byId[o.id], true)
                }}
              >
                <strong>{plotLabel(o)}</strong>
                <span>
                  {area(o)}
                  <small>{faces(o)}</small>
                </span>
                <Chip status={o.status} statusLabel={statusLabel} />
                <Icon name="chevron-right" size={16} />
              </button>
            ))
          ) : (
            <p>{t('No matching plots. Try A1–A39 or B1–B16.', 'A1–A39 அல்லது B1–B16 தேடவும்.')}</p>
          )}
        </div>
      </>
    )
  } else if (modalState?.type === 'error') {
    title = t('2D plan', '2D வரைபடம்')
    body = (
      <p>
        {t(
          'The 3D model could not load. You can still explore all 55 plots here.',
          '3D காட்சி ஏற்றப்படவில்லை. 55 மனைகளையும் வரைபடத்தில் பார்க்கலாம்.'
        )}
      </p>
    )
  }

  return (
    <dialog
      id="modal"
      ref={dialogRef}
      className={dialogClass}
      onClick={handleBackdropClick}
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
    >
      {modalState && (
        <>
          <div className="dialogHead">
            <h2>{title}</h2>
            <button id="dismiss" aria-label={t('Close', 'மூடு')} title={t('Close', 'மூடு')} onClick={onClose}>
              <Icon name="x" />
            </button>
          </div>
          {body}
        </>
      )}
    </dialog>
  )
}

