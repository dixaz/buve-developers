import { useRef } from 'react'

export const SLIDES = [
  {
    key: 'gate',
    img: 'entrance.webp',
    portrait: 'entry-mobile.webp',
    pos: '50% 36%',
    title: ['Entrance', 'நுழைவாயில்'],
    description: ['10 ft compound wall', '10 அடி சுற்றுச்சுவர்'],
  },
  {
    key: 'avenue',
    img: 'main-avenue.webp',
    pos: '57% 50%',
    title: ['Main road', 'பிரதான சாலை'],
    description: ['30 ft road', '30 அடி சாலை'],
  },
  {
    key: 'corner',
    img: 'corner.webp',
    pos: '34% 50%',
    title: ['Corner plot', 'மூலை மனை'],
    description: ['24 ft cross road', '24 அடி சாலை'],
  },
]

export default function ArchPhoto({ current, t, onChangeSlide }) {
  const swRef = useRef(null)
  const s = SLIDES[current]
  const mobile = s.portrait || s.img

  const onPointerDown = e => {
    swRef.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerUp = e => {
    if (swRef.current != null && Math.abs(e.clientX - swRef.current) > 40) {
      onChangeSlide(e.clientX < swRef.current ? 1 : -1)
    }
    swRef.current = null
  }
  const onPointerCancel = () => {
    swRef.current = null
  }

  return (
    <picture
      id="archphoto"
      data-shot={s.key}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onDragStart={e => e.preventDefault()}
    >
      <source media="(max-aspect-ratio: 1/1)" srcSet={mobile} />
      <img
        decoding="async"
        fetchPriority="high"
        src={s.img}
        alt={t(...s.title) + t(' architectural visual', ' மாதிரிக் காட்சி')}
        style={{ objectPosition: s.pos }}
      />
    </picture>
  )
}

