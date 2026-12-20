import { useEffect, useRef, useState } from 'react'
import { films, levels } from './films.js'

const POSTERS = 'https://upload.wikimedia.org/wikipedia/en/'
const NOTES_KEY = 'mcu-notes'

const years = [...new Set(films.map(f => f.year))]
const columns = years.map(year => films.filter(f => f.year === year))
const phases = [1, 2, 3].map(phase => ({
  phase,
  span: columns.filter(column => column[0].phase === phase).length,
}))

// 카드 중심 좌표(%). CSS의 균등 배치와 같은 식이라 화면을 재지 않고도 선이 카드에 맞는다
const center = {}
columns.forEach((column, x) =>
  column.forEach((film, y) => {
    center[film.id] = [((x + 0.5) / columns.length) * 100, ((y + 0.5) / column.length) * 100]
  }),
)
const edges = films.flatMap(film => film.before.map(from => ({ from, to: film.id })))

function edgePath({ from, to }) {
  const [x1, y1] = center[from]
  const [x2, y2] = center[to]
  const mid = (x1 + x2) / 2
  return `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`
}

const cardLight = level =>
  level === undefined ? 'off' : level === 0 ? 'self' : level === 1 ? 'direct' : 'indirect'
const edgeLight = level => (level === undefined ? 'off' : level === 0 ? 'direct' : 'indirect')

export default function App() {
  const [hovered, setHovered] = useState(null)
  const [opened, setOpened] = useState(null)
  const [notes, setNotes] = useState(() => JSON.parse(localStorage.getItem(NOTES_KEY) ?? '{}'))

  const active = opened ?? hovered
  const lit = active && levels(active)

  function saveNote(id, change) {
    const next = { ...notes, [id]: { ...notes[id], ...change } }
    setNotes(next)
    localStorage.setItem(NOTES_KEY, JSON.stringify(next))
  }

  return (
    <main>
      <header>
        <h1>이거 보기 전에 뭐 봐야 해?</h1>
        <div className="guide">
          <p>
            MCU 페이즈 1~3, 영화 23편. 카드에 마우스를 올리면 먼저 볼 영화에 불이 들어오고,
            누르면 포스터와 줄거리가 나옵니다.
          </p>
          <ul className="key">
            <li className="direct">바로 전에 볼 영화</li>
            <li className="indirect">그보다 먼저 볼 영화</li>
            <li className="off">안 봐도 되는 영화</li>
          </ul>
        </div>
      </header>

      <div className="scroller">
        <div className="graph" style={{ '--columns': columns.length }}>
          {phases.map(({ phase, span }) => (
            <p key={phase} className={`phase phase-${phase}`} style={{ gridColumn: `span ${span}` }}>
              페이즈 {phase}
            </p>
          ))}
          {years.map(year => (
            <h2 key={year}>{year}</h2>
          ))}
          <div className="board">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {edges.map(edge => (
                <path
                  key={`${edge.from}-${edge.to}`}
                  d={edgePath(edge)}
                  className={lit ? edgeLight(lit[edge.to]) : ''}
                />
              ))}
            </svg>
            {columns.map((column, i) => (
              <div key={years[i]} className="column">
                {column.map(film => (
                  <button
                    key={film.id}
                    className={`card phase-${film.phase} ${lit ? cardLight(lit[film.id]) : ''}`}
                    onMouseEnter={() => setHovered(film.id)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={e => e.target.matches(':focus-visible') && setHovered(film.id)}
                    onBlur={() => setHovered(null)}
                    onClick={() => setOpened(film.id)}
                  >
                    {film.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {opened && (
        <Detail
          film={films.find(f => f.id === opened)}
          note={notes[opened] ?? {}}
          onSave={change => saveNote(opened, change)}
          onClose={() => setOpened(null)}
        />
      )}
    </main>
  )
}

function Detail({ film, note, onSave, onClose }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  const before = films.filter(f => film.before.includes(f.id)).map(f => f.title)
  const score = note.score ?? 0

  return (
    <dialog
      ref={dialog}
      className={`phase-${film.phase}`}
      aria-labelledby="film-title"
      closedby="any"
      onClose={onClose}
    >
      <form method="dialog">
        <button aria-label="닫기">✕</button>
      </form>
      <img src={POSTERS + film.poster} alt={`${film.title} 포스터`} />
      <div className="title">
        <h2 id="film-title">{film.title}</h2>
        <p>
          {film.year}년 개봉, {film.runtime}분, 쿠키 영상 {film.credits ? `${film.credits}개` : '없음'}
        </p>
      </div>
      <div className="body">
        <p>{film.summary}</p>
        <p>
          <strong>먼저 볼 영화</strong> {before.length ? before.join(', ') : '없음. 바로 봐도 됩니다.'}
        </p>
        <fieldset>
          <legend>나의 점수</legend>
          {[1, 2, 3, 4, 5].map(n => (
            <button
              key={n}
              type="button"
              className={n <= score ? 'on' : ''}
              aria-label={`${n}점`}
              aria-pressed={n === score}
              onClick={() => onSave({ score: n === score ? 0 : n })}
            >
              ★
            </button>
          ))}
        </fieldset>
        <label>
          나의 한줄평
          <input
            value={note.review ?? ''}
            maxLength={100}
            placeholder="보고 난 느낌을 한 줄로 적어 보세요"
            onChange={e => onSave({ review: e.target.value })}
          />
        </label>
        <a href={`https://www.youtube.com/watch?v=${film.video}`} target="_blank" rel="noreferrer">
          유튜브 요약 보기
          <small>{film.channel}, 결말 포함</small>
        </a>
      </div>
    </dialog>
  )
}
