import Icon from './Icon.jsx'

export default function Header({ t, onToggleLang, onShareSite }) {
  const shareLabel = t('Share site', 'பகிர்')
  const langLabel = t('தமிழ்', 'English')

  return (
    <header>
      <img src="logo.webp" alt="BUVE Developers" />
      <div className="title">
        <h1>Sri Angalamman Nagar</h1>
        <div id="place">
          <Icon name="map-pin" size={14} />
          {t('Padiyampattu, Polur', 'படியம்பட்டு, போளூர்')}
        </div>
      </div>
      <nav id="actions">
        <button id="lang" aria-label={langLabel} title={langLabel} onClick={onToggleLang}>
          <Icon name="languages" size={18} />
          {langLabel}
        </button>
        <a href="tel:+919443222785" title="94432 22785" aria-label="Call 94432 22785">
          <Icon name="phone" />
          <span>94432 22785</span>
        </a>
        <button
          id="shareSite"
          className="primary"
          aria-label={shareLabel}
          title={shareLabel}
          onClick={onShareSite}
        >
          <Icon name="share-2" size={18} />
          <span>{shareLabel}</span>
        </button>
      </nav>
    </header>
  )
}

