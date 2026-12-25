import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { plots, byId, palette, applyPlotStatuses } from './engine/plots.js'
import { fetchPlots } from './api.js'
import view from './engine/viewer.js'
import Icon from './components/Icon.jsx'
import Header from './components/Header.jsx'
import ArchPhoto, { SLIDES } from './components/ArchPhoto.jsx'
import PlotCard from './components/PlotCard.jsx'
import Modals from './components/Modals.jsx'

const priceFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })

function getInitialState() {
  const query = new URLSearchParams(location.search)
  const direct = (query.get('plot') || '').toUpperCase()
  const ta = query.get('lang') === 'ta'
  const directPlot = plots.find(o => o.id === direct) || null
  let p = directPlot || byId.A22
  let mode = '3d'
  const landing = query.get('view') || 'gate'
  if (!direct && ['gate', 'avenue', 'corner', 'walk'].includes(landing)) {
    mode = landing === 'walk' ? 'walk' : 'gate'
    p = null
  }
  if (!direct && landing === 'plan') mode = 'plan'
  if (landing === 'walk' && p && p.id === direct) mode = 'walk'
  const current = Math.max(0, SLIDES.findIndex(o => o.key === query.get('view')))
  return { ta, mode, p, lastPlot: p || byId.A22, current, directPlot }
}

export default function App() {
  const initial = useMemo(() => getInitialState(), [])
  const [ta, setTa] = useState(initial.ta)
  const [mode, setMode] = useState(initial.mode)
  const [p, setP] = useState(initial.p)
  const [lastPlot, setLastPlot] = useState(initial.lastPlot)
  const [expanded, setExpanded] = useState(false)
  const [concept, setConcept] = useState(true)
  const [current, setCurrent] = useState(initial.current)
  const [pan, setPan] = useState(true)
  const [isWide, setIsWide] = useState(false)
  const [modalState, setModalState] = useState(null)
  const [walkTick, setWalkTick] = useState(0)
  const [, setPlotsVersion] = useState(0)

  const stateRef = useRef({ mode, p, lastPlot, modalOpen: false })
  stateRef.current = { mode, p, lastPlot, modalOpen: Boolean(modalState) }

  const t = useCallback((en, tm) => (ta ? tm : en), [ta])
  const area = useCallback(o => priceFormat.format(o.area) + ' ' + t('sq ft', 'ச.அடி'), [t])
  const ft = useCallback(n => (String(n).includes('′') ? n : n + t(' ft', ' அடி')), [t])
  const dims = useCallback(o => ft(o.width) + ' × ' + ft(o.length), [ft])
  const plotLabel = useCallback(o => t('Plot ', 'மனை ') + o.id, [t])
  const faces = useCallback(
    o =>
      [...o.face]
        .map(f => ({
          N: t('North', 'வடக்கு'),
          E: t('East', 'கிழக்கு'),
          S: t('South', 'தெற்கு'),
          W: t('West', 'மேற்கு'),
        }[f]))
        .join(' & '),
    [t]
  )
  const road = useCallback(
    o =>
      o.road[0] === 'H'
        ? t('4-lane highway', '4 வழிச் சாலை') + (o.road === 'H30' ? ' + ' + ft(30) : '')
        : ft(o.road),
    [t, ft]
  )
  const statusLabel = useCallback(
    s => ({
      available: t('Available', 'கிடைக்கும்'),
      booked: t('Booked', 'முன்பதிவு'),
      sold: t('Sold Out', 'விற்கப்பட்டது'),
    }[s]),
    [t]
  )
  const booking = useCallback(o => {
    const text =
      'Hello BUVE Developers! I would like to ' +
      (o.status === 'available' ? 'check availability and book' : 'enquire about') +
      ' ' +
      o.id +
      ' at Sri Angalamman Nagar, Polur (' +
      (o.group === 'A' ? 'orange' : 'yellow') +
      ' schedule, plot ' +
      o.n +
      ', ' +
      priceFormat.format(o.area) +
      ' sq ft). Please confirm the current status, price, water pipeline and solar streetlights.'
    return 'https://wa.me/919443222785?text=' + encodeURIComponent(text)
  }, [])

  useEffect(() => {
    document.documentElement.lang = ta ? 'ta' : 'en'
  }, [ta])

  const syncPlotsFromServer = useCallback(async () => {
    try {
      const data = await fetchPlots()
      if (data?.plots) {
        applyPlotStatuses(data.plots)
        setPlotsVersion(v => v + 1)
        view.invalidate()
      }
    } catch {
      // Fallback gracefully to bundled plot data if backend is unreachable
    }
  }, [])

  useEffect(() => {
    syncPlotsFromServer()
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncPlotsFromServer()
    }
    window.addEventListener('focus', syncPlotsFromServer)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('focus', syncPlotsFromServer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [syncPlotsFromServer])

  const switchTo = useCallback(m => {
    const cur = stateRef.current
    if (cur.p) setLastPlot(cur.p)
    if (m === 'gate') setConcept(true)
    const previous = cur.mode
    setMode(m)
    setExpanded(false)
    let nextP = cur.p
    if (m === 'gate' || m === 'walk') nextP = null
    else if (!cur.p && (previous === 'gate' || previous === 'walk')) nextP = cur.lastPlot
    setP(nextP)
    view.set(m, nextP)
    view.fit()
  }, [])

  const pick = useCallback((o, focus = false) => {
    const cur = stateRef.current
    if (cur.mode === 'walk') {
      setExpanded(false)
      setP(o)
      setLastPlot(o)
      view.set('walk', o)
      if (focus) view.locateWalk(o)
      return
    }
    const fromTour = cur.mode === 'gate'
    const nextMode = fromTour ? '3d' : cur.mode
    if (fromTour) setMode('3d')
    setExpanded(false)
    setP(o)
    setLastPlot(o)
    view.set(nextMode, o)
    if (focus || fromTour) view.focus(o)
  }, [])

  const changeSlide = useCallback(d => {
    setCurrent(prev => (prev + d + SLIDES.length) % SLIDES.length)
    setConcept(true)
  }, [])

  // Mount viewer once
  useEffect(() => {
    view.onPick = pick
    view.onPath = () => setWalkTick(v => v + 1)
    view.onError = () => {
      switchTo('plan')
      setModalState({ type: 'error' })
    }
    view.set(initial.mode, initial.p)
    view.mount()
    if (initial.directPlot) {
      if (initial.mode === 'walk') view.locateWalk(initial.directPlot)
      else view.focus(initial.directPlot)
    }
    return () => {
      view.unmount()
    }
  }, [initial, pick, switchTo])

  // Sync mode & selected plot whenever React state changes
  useEffect(() => {
    view.set(mode, p)
  }, [mode, p])

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsWide(Boolean(document.fullscreenElement || document.body.classList.contains('wide')))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  // Global keyboard shortcuts matching original app.js
  useEffect(() => {
    const onKeyDown = e => {
      const cur = stateRef.current
      if (cur.modalOpen) return
      if (cur.mode === 'gate' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        changeSlide(e.key === 'ArrowRight' ? 1 : -1)
      } else if (e.key === 'Escape' && cur.mode === 'walk' && cur.p) {
        setLastPlot(cur.p)
        setP(null)
        setExpanded(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [changeSlide])

  const shareUrl = useMemo(() => {
    if (modalState?.type !== 'share') return ''
    const o = modalState.plot
    const url = new URL(location.href)
    url.search = ''
    url.hash = ''
    if (o) {
      url.searchParams.set('plot', o.id)
      if (mode === 'walk') url.searchParams.set('view', 'walk')
    } else {
      url.searchParams.set('view', mode === 'gate' ? SLIDES[current].key : mode)
    }
    if (ta) url.searchParams.set('lang', 'ta')
    return url.href
  }, [modalState, mode, current, ta])

  const modeNames = [
    ['gate', 'layers-2', t('Site views', 'காட்சிகள்'), t('Views', 'காட்சி')],
    ['3d', 'box', t('3D plots', '3D மனைகள்'), '3D'],
    ['plan', 'grid-2x2', t('2D plan', '2D வரைபடம்'), '2D'],
    ['walk', 'footprints', t('Walkthrough', 'நடைப்பயணம்'), t('Walk', 'நடை')],
  ]

  const isPan = pan || mode === 'plan'
  const findLabel = t('Find a plot', 'மனை தேடுக')
  const origLabel = t('Original layout', 'மூல வரைபடம்')
  const mainClasses = [
    mode,
    !p ? 'noCard' : '',
    expanded ? 'expanded' : '',
    mode === 'gate' && concept ? 'concept' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const paths = [
    t('Main road', 'பிரதான சாலை'),
    t('Cross road', 'குறுக்குச் சாலை'),
    t('North road', 'வடக்குச் சாலை'),
  ]

  const handleToggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      document.body.classList.toggle('wide')
      setIsWide(document.body.classList.contains('wide'))
    }
  }

  return (
    <>
      <Header
        t={t}
        onToggleLang={() => setTa(prev => !prev)}
        onShareSite={() => setModalState({ type: 'share', plot: null })}
      />
      <main id="main" className={mainClasses}>
        <div id="horizon" aria-hidden="true" />
        <canvas id="terrain" aria-hidden="true" />
        <canvas
          id="map"
          aria-label="Interactive plot map. Use Find a plot to browse all plots by keyboard."
        />
        <ArchPhoto current={current} t={t} onChangeSlide={changeSlide} />
        <div id="loading" role="status">
          <span>Loading 3D view…</span>
          <b>3D காட்சி ஏற்றப்படுகிறது…</b>
        </div>
        <section id="stage">
          <div id="modes" className="panel">
            {modeNames.map(([m, iconName, fullLabel, shortLabel]) => (
              <button
                key={m}
                id={'m' + m}
                className={m === mode ? 'primary' : ''}
                aria-label={fullLabel}
                title={fullLabel}
                aria-pressed={mode === m}
                onClick={() => switchTo(m)}
              >
                <Icon name={iconName} />
                <span>{fullLabel}</span>
                <b>{shortLabel}</b>
              </button>
            ))}
          </div>
          <button
            className="panel"
            id="find"
            aria-label={findLabel}
            title={findLabel}
            onClick={() => setModalState({ type: 'finder' })}
          >
            <Icon name="search" size={20} />
            <span>{findLabel}</span>
            <Icon name="sliders-horizontal" size={17} />
          </button>
          <div id="tools">
            <button
              id="north"
              className="panel"
              aria-label={t('Reset north', 'வடக்கு திசை')}
              title={t('Reset north', 'வடக்கு திசை')}
              onClick={() => view.fit('north')}
            >
              <div id="needle">
                <b>N</b>
                <svg width="20" height="26" viewBox="0 0 20 26">
                  <path fill="#005744" d="M10 0 19 25 10 19Z" />
                  <path fill="#82ae9d" d="M10 0 1 25 10 19Z" />
                </svg>
              </div>
            </button>
            <div className="panel stack">
              <button
                id="in"
                aria-label={t('Zoom in', 'பெரிதாக்கு')}
                title={t('Zoom in', 'பெரிதாக்கு')}
                onClick={() => view.scale(1.3)}
              >
                <Icon name="plus" size={21} />
              </button>
              <button
                id="out"
                aria-label={t('Zoom out', 'சிறிதாக்கு')}
                title={t('Zoom out', 'சிறிதாக்கு')}
                onClick={() => view.scale(1 / 1.3)}
              >
                <Icon name="minus" size={21} />
              </button>
            </div>
            {mode === '3d' && (
              <div className="panel stack gestures">
                <button
                  id="orbitMode"
                  aria-label={t('Rotate', 'சுழற்று')}
                  title={t('Rotate', 'சுழற்று')}
                  aria-pressed={String(!isPan)}
                  onClick={() => {
                    view.setPan(false)
                    setPan(false)
                  }}
                >
                  <Icon name="orbit" size={21} />
                </button>
                <button
                  id="panMode"
                  aria-label={t('Drag to move', 'நகர்த்த இழுக்கவும்')}
                  title={t('Drag to move', 'நகர்த்த இழுக்கவும்')}
                  aria-pressed={String(isPan)}
                  onClick={() => {
                    view.setPan(true)
                    setPan(true)
                  }}
                >
                  <Icon name="hand" size={19} />
                </button>
              </div>
            )}
            <button
              id="fit"
              className="panel"
              aria-label={t('Fit all plots', 'அனைத்து மனைகளும்')}
              title={t('Fit all plots', 'அனைத்து மனைகளும்')}
              onClick={() => view.fit()}
            >
              <Icon name="scan" size={21} />
            </button>
            <button
              id="full"
              className="panel"
              aria-label={t('Toggle full screen', 'முழுத்திரை')}
              title={t('Toggle full screen', 'முழுத்திரை')}
              onClick={handleToggleFull}
            >
              <Icon name={isWide ? 'minimize' : 'maximize'} />
            </button>
          </div>
          <div id="legend" className="panel">
            {Object.keys(palette)
              .filter(s => plots.some(o => o.status === s))
              .map(s => (
                <span key={s}>
                  <i style={{ background: palette[s][0] }} />
                  {plots.filter(o => o.status === s).length} {statusLabel(s)}
                </span>
              ))}
            <button
              id="demo"
              aria-label={t('About the layout', 'மனைப்பிரிவு விவரங்கள்')}
              title={t('About the layout', 'மனைப்பிரிவு விவரங்கள்')}
              onClick={() => setModalState({ type: 'info' })}
            >
              {t('Info', 'விவரம்')}
              <Icon name="info" size={15} />
            </button>
          </div>
          <div id="help">
            <Icon name="move" size={16} />
            <span id="hint">
              {isPan ? t('Drag to move', 'நகர்த்த இழுக்கவும்') : t('Drag to rotate', 'சுழற்ற இழுக்கவும்')}
            </span>
            <b />
            <Icon name="mouse" size={16} />
            {t('Scroll to zoom', 'பெரிதாக்க சுருட்டவும்')}
          </div>
          <div id="tour" data-tick={walkTick}>
            {mode === 'gate' && (
              <>
                <div className="photoDock">
                  <div className="shotControls">
                    <button
                      id="before"
                      aria-label={t('Previous view', 'முந்தைய காட்சி')}
                      title={t('Previous view', 'முந்தைய காட்சி')}
                      onClick={() => changeSlide(-1)}
                    >
                      <Icon name="chevron-left" />
                    </button>
                    <div className="shotTitle">
                      <strong>{t(...SLIDES[current].title)}</strong>
                      <small>{t(...SLIDES[current].description)}</small>
                    </div>
                    <button
                      id="after"
                      aria-label={t('Next view', 'அடுத்த காட்சி')}
                      title={t('Next view', 'அடுத்த காட்சி')}
                      onClick={() => changeSlide(1)}
                    >
                      <Icon name="chevron-right" />
                    </button>
                  </div>
                  <div className="thumbs">
                    {SLIDES.map((slide, i) => (
                      <button
                        key={slide.key}
                        id={'pic' + i}
                        className={i === current ? 'selectedPhoto' : ''}
                        aria-label={t(...slide.title)}
                        title={t(...slide.title)}
                        aria-pressed={current === i}
                        onClick={() => changeSlide(i - current)}
                      >
                        <img alt="" src={slide.img} loading="lazy" />
                        <span>{t(...slide.title)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="photoActions">
                    {current === 0 ? (
                      <button
                        id="toggleGate"
                        className="outline"
                        aria-label={concept ? t('3D gate', '3D வாயில்') : t('Design', 'வடிவம்')}
                        title={concept ? t('3D gate', '3D வாயில்') : t('Design', 'வடிவம்')}
                        onClick={() => {
                          setConcept(prev => !prev)
                          view.invalidate()
                        }}
                      >
                        <Icon name={concept ? 'box' : 'layers-2'} size={17} />
                        {concept ? t('3D gate', '3D வாயில்') : t('Design', 'வடிவம்')}
                      </button>
                    ) : (
                      <button
                        id="start"
                        className="outline"
                        aria-label={t('Start walk', 'நடந்து பார்')}
                        title={t('Start walk', 'நடந்து பார்')}
                        onClick={() => {
                          switchTo('walk')
                          if (current === 2) view.next(1)
                        }}
                      >
                        <Icon name="footprints" size={17} />
                        {t('Walk', 'நடை')}
                      </button>
                    )}
                    <button
                      id="showMap"
                      className="primary"
                      aria-label={t('Explore 55 plots', '55 மனைகள்')}
                      title={t('Explore 55 plots', '55 மனைகள்')}
                      onClick={() => switchTo('3d')}
                    >
                      <Icon name="box" size={18} />
                      {t('Explore 55 plots', '55 மனைகள்')}
                    </button>
                  </div>
                </div>
                <div className="conceptBadge">
                  {concept ? t('Design visual', 'மாதிரிக் காட்சி') : t('3D model', '3D மாதிரி')}
                </div>
              </>
            )}
            {mode === 'walk' && !p && (
              <>
                <div className="panel walkInfo">
                  <button
                    id="pause"
                    className="primary"
                    aria-label={view.playing ? t('Pause', 'நிறுத்து') : t('Play', 'தொடர்')}
                    title={view.playing ? t('Pause', 'நிறுத்து') : t('Play', 'தொடர்')}
                    onClick={() => {
                      view.toggle()
                      setWalkTick(v => v + 1)
                    }}
                  >
                    <Icon name={view.playing ? 'pause' : 'play'} size={18} />
                  </button>
                  <button
                    id="prev"
                    aria-label={t('Previous road', 'முந்தைய சாலை')}
                    title={t('Previous road', 'முந்தைய சாலை')}
                    onClick={() => view.next(-1)}
                  >
                    <Icon name="chevron-left" />
                  </button>
                  <div>
                    <strong>{paths[view.path]}</strong>
                    <small>
                      {view.labels
                        ? t('Tap a plot · Drag to look', 'மனையைத் தொடவும் · இழுக்கவும்')
                        : t('Drag to look around', 'சுற்றிப் பார்க்க இழுக்கவும்')}
                    </small>
                  </div>
                  <button
                    id="next"
                    aria-label={t('Next road', 'அடுத்த சாலை')}
                    title={t('Next road', 'அடுத்த சாலை')}
                    onClick={() => view.next(1)}
                  >
                    <Icon name="chevron-right" />
                  </button>
                  <input
                    id="seek"
                    type="range"
                    aria-label={t('Walk position', 'பயண நிலை')}
                    min="0"
                    max="1000"
                    defaultValue={Math.round(view.progress * 1000)}
                    onInput={e => view.seek(+e.target.value / 1000)}
                  />
                </div>
                <button
                  id="roadPhoto"
                  className="roadPhoto"
                  aria-label={t('Design view', 'மாதிரிக் காட்சி')}
                  title={t('Design view', 'மாதிரிக் காட்சி')}
                  onClick={() => {
                    setCurrent(view.path === 0 ? 1 : 2)
                    switchTo('gate')
                  }}
                >
                  <Icon name="layers-2" size={17} />
                  {t('Design view', 'மாதிரிக் காட்சி')}
                </button>
                <button
                  id="lotSigns"
                  className="lotSigns"
                  aria-label={t('Toggle plot labels', 'மனை எண்கள்')}
                  title={t('Toggle plot labels', 'மனை எண்கள்')}
                  aria-pressed={view.labels}
                  onClick={() => {
                    view.toggleLabels()
                    setWalkTick(v => v + 1)
                  }}
                >
                  <Icon name="map" size={17} />
                  {view.labels ? t('Hide plots', 'மறை') : t('Show plots', 'மனைகள்')}
                </button>
              </>
            )}
          </div>
        </section>
        <button
          className="panel"
          id="original"
          aria-label={origLabel}
          title={origLabel}
          onClick={() => setModalState({ type: 'poster' })}
        >
          <Icon name="map" />
          <span>{origLabel}</span>
        </button>
        <PlotCard
          p={p}
          mode={mode}
          expanded={expanded}
          t={t}
          area={area}
          dims={dims}
          ft={ft}
          plotLabel={plotLabel}
          faces={faces}
          road={road}
          statusLabel={statusLabel}
          booking={booking}
          onToggleExpand={() => setExpanded(prev => !prev)}
          onSetExpand={val => setExpanded(val)}
          onClose={() => {
            setLastPlot(p)
            setP(null)
            setExpanded(false)
          }}
          onInfo={() => setModalState({ type: 'info' })}
          onShare={() => setModalState({ type: 'share', plot: p })}
          onFocus={() => {
            if (mode === 'walk') {
              switchTo('3d')
              view.focus(p)
              return
            }
            setExpanded(false)
            view.focus(p)
          }}
        />
      </main>
      <Modals
        modalState={modalState}
        onClose={() => setModalState(null)}
        onOpenPoster={() => setModalState({ type: 'poster' })}
        onPickPlot={pick}
        t={t}
        area={area}
        plotLabel={plotLabel}
        faces={faces}
        statusLabel={statusLabel}
        shareUrl={shareUrl}
      />
    </>
  )
}

