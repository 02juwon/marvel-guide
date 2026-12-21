import { useEffect, useRef, useState } from 'react'
import { films, levels } from './films.js'
import saved from './notes.json'

// 첫 화면 왼쪽 위의 문구. 비워 두면 나오지 않는다
const TITLE = ''
const GUIDE = ''

const POSTERS = 'https://upload.wikimedia.org/wikipedia/en/'
const STILLS = 'https://i.ytimg.com/vi/'
const COVER = 6 // 아무것도 고르지 않았을 때 배경에 깔리는 영화: 〈어벤져스〉

const years = [...new Set(films.map(f => f.year))]
const columns = years.map(year => films.filter(f => f.year === year))

// 포스터 중심 좌표: x는 열, y는 줄(0~2). 연도 아래로 개봉 순서대로 쌓는다
const center = {}
columns.forEach((column, x) =>
  column.forEach((film, y) => {
    center[film.id] = [x, y]
  }),
)
const edges = films.flatMap(film => film.before.map(from => ({ from, to: film.id })))

function edgePath({ from, to }) {
  const [x1, y1] = center[from]
  const [x2, y2] = center[to]
  const mid = (x1 + x2) / 2
  return `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`
}

// 마우스를 올릴 수 없는 기기(휴대폰, 태블릿). App.css의 .info와 같은 조건이다
const noHover = matchMedia('(hover: none)')

const cardLight = level =>
  level === undefined ? 'off' : level === 0 ? 'self' : level === 1 ? 'direct' : 'indirect'

const runtimeText = film =>
  `${film.year}년 개봉, ${film.runtime}분, 쿠키 영상 ${film.credits ? `${film.credits}개` : '없음'}`
const titles = ids => films.filter(f => ids.includes(f.id)).map(f => f.title).join(', ')

// 제목 글꼴을 미리 받아 두어, 처음 고를 때 글자가 바뀌어 보이지 않게 한다
addEventListener('load', () => films.forEach(f => document.fonts.load(`1rem '${f.font}'`, f.title)))

export default function App() {
  const [hovered, setHovered] = useState(null)
  const [opened, setOpened] = useState(null)
  const [notes, setNotes] = useState(saved)
  const [saveFailed, setSaveFailed] = useState(false)
  const saving = useRef(Promise.resolve())
  const timer = useRef()

  const active = opened ?? hovered
  const lit = active && levels(active)
  const film = films.find(f => f.id === active)
  // 간접 연관 영화에서 고른 영화까지 이어지는 길이 없으면 바로 잇는다
  const loose = film ? film.related.filter(id => !films.some(f => f.id in lit && f.before.includes(id))) : []

  // 포스터 사이를 지날 때 첫 화면이 깜빡이지 않도록 조금 늦게 바꾼다
  function hover(id) {
    clearTimeout(timer.current)
    timer.current = setTimeout(setHovered, id ? 40 : 160, id)
  }

  function close() {
    setOpened(null)
    // 마우스가 없는 기기는 창을 닫은 뒤에 먼저 볼 영화를 확인한다
    if (noHover.matches) hover(opened)
  }

  function saveNote(id, change) {
    setNotes(now => ({ ...now, [id]: { ...now[id], ...change } }))
    // 빨리 입력해도 적은 순서대로 저장되게 앞의 저장이 끝난 뒤에 보낸다. 바꾼 칸만 보내서, 오래 열어 둔 탭이 다른 칸을 덮어쓰지 않는다
    saving.current = saving.current
      .then(() => fetch('/notes', { method: 'PUT', body: JSON.stringify({ id, change }) }))
      .then(res => setSaveFailed(!res.ok), () => setSaveFailed(true))
  }

  return (
    // 휴대폰에서는 카드 바깥을 누르면 고른 영화가 풀린다
    <main onClick={e => e.target.closest('.card, dialog') || hover(null)}>
      <div className="stills" aria-hidden="true">
        {films.map(f => (
          <img key={f.id} className={`${f.id === (active ?? COVER) ? 'on' : ''} ${f.full ? 'full' : ''}`} style={{ objectPosition: f.x }} src={`${STILLS}${f.still}.jpg`} alt="" />
        ))}
      </div>

      <header>
        {TITLE && <h1 className={film ? 'sr-only' : ''}>{TITLE}</h1>}
        {film ? (
          <p className="headline" style={{ fontFamily: film.font }}>{film.title}</p>
        ) : (
          GUIDE && <p>{GUIDE}</p>
        )}
      </header>

      <div className="scroller">
        <div className="board">
          <svg viewBox="0 0 10 2" preserveAspectRatio="none" aria-hidden="true">
            {edges.map(edge => (
              <path
                key={`${edge.from}-${edge.to}`}
                d={edgePath(edge)}
                className={lit && edge.from in lit && edge.to in lit ? (edge.to === active ? 'direct' : 'indirect') : ''}
              />
            ))}
            {loose.map(from => (
              <path key={`loose-${from}`} d={edgePath({ from, to: active })} className="indirect" />
            ))}
          </svg>
          {columns.map((column, i) => (
            <section key={years[i]} className="column">
              <h2>
                {years[i]}
                {column[0].phase !== columns[i - 1]?.[0].phase && <small>페이즈 {column[0].phase}</small>}
              </h2>
              {column.map(f => (
                // 휴대폰은 탭할 때도 mouseenter를 흉내 내므로, 터치를 가려낼 수 있는 pointer 이벤트를 쓴다
                <div
                  key={f.id}
                  className={`card ${lit ? cardLight(lit[f.id]) : ''}`}
                  onPointerEnter={e => e.pointerType !== 'touch' && hover(f.id)}
                  onPointerLeave={e => e.pointerType !== 'touch' && hover(null)}
                  onFocus={e => e.target.matches(':focus-visible') && hover(f.id)}
                  onBlur={() => hover(null)}
                >
                  <button onClick={() => (noHover.matches && hovered !== f.id ? hover(f.id) : setOpened(f.id))}>
                    <img src={POSTERS + f.poster} alt={f.title} />
                  </button>
                  <button className="info" aria-label={`${f.title} 상세 정보`} onClick={() => setOpened(f.id)} />
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>

      <p className="legend">
        {film?.before.length > 0 && <span className="direct">직접 연관</span>}
        {film?.related.length > 0 && <span className="indirect">간접 연관</span>}
      </p>

      {opened && (
        <Detail
          film={film}
          note={notes[opened] ?? {}}
          saveFailed={saveFailed}
          onSave={change => saveNote(opened, change)}
          onClose={close}
        />
      )}
    </main>
  )
}

function Before({ film }) {
  return (
    <p>
      <strong>먼저 볼 영화</strong>{' '}
      {titles(film.before) || '없음'}
      {film.related.length ? ` (간접 연관 ${film.related.length}편)` : !film.before.length && '. 바로 봐도 됩니다.'}
    </p>
  )
}

// 공개한 사이트: 주인이 적은 내용을 보여 주기만 한다
function Review({ note }) {
  return (
    <>
      {note.score > 0 && (
        <div>
          <strong>점수</strong>
          <p className="stars" role="img" aria-label={`5점 만점에 ${note.score}점`} style={{ '--score': note.score }} />
        </div>
      )}
      {note.review && (
        <div>
          <strong>한줄평</strong>
          <p>{note.review}</p>
        </div>
      )}
    </>
  )
}

// 개발 서버: 주인이 점수, 한줄평, 유튜브 링크를 적는다
function Edit({ film, note, saveFailed, onSave }) {
  const [linkError, setLinkError] = useState('')
  const score = note.score ?? 0

  async function changeLink(e) {
    const input = e.target
    const url = input.value.trim()
    setLinkError('')
    if (!url) return onSave({ video: null, channel: null }) // 비우면 films.js의 원래 영상
    const video = url.match(/(?:[?&]v=|youtu\.be\/|\/(?:shorts|live|embed)\/)([\w-]{11})(?![\w-])/)?.[1]
    if (!video) return setLinkError('유튜브 영상 주소를 붙여 넣어 주세요.')
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=https://youtu.be/${video}`).catch(() => null)
    if (input.value.trim() !== url) return // 그사이 주소를 또 바꿨다
    if (res?.status === 400 || res?.status === 404) return setLinkError('없는 영상입니다. 주소를 확인해 주세요.')
    onSave({ video, channel: res?.ok ? (await res.json()).author_name : '' })
  }

  return (
    <>
      <div>
        <strong>점수</strong> {score}점
        <span className="stars" style={{ '--score': score }}>
          <input
            type="range"
            max="5"
            step="0.5"
            value={score}
            aria-label="점수"
            onChange={e => onSave({ score: e.target.valueAsNumber })}
          />
        </span>
      </div>
      <label>
        한줄평
        <input
          value={note.review ?? ''}
          maxLength={100}
          placeholder="보고 난 느낌을 한 줄로 적어 보세요"
          onChange={e => onSave({ review: e.target.value })}
        />
      </label>
      <label>
        유튜브 링크
        <input
          type="url"
          defaultValue={`https://youtu.be/${note.video ?? film.video}`}
          placeholder="비워 두면 원래 영상이 나옵니다"
          onChange={changeLink}
        />
      </label>
      <p role="alert" hidden={!linkError && !saveFailed}>
        {linkError || '저장하지 못했습니다. 개발 서버(npm run dev)가 켜져 있는지 확인해 주세요.'}
      </p>
    </>
  )
}

function Detail({ film, note, saveFailed, onSave, onClose }) {
  const dialog = useRef(null)
  useEffect(() => dialog.current.showModal(), [])

  const channel = note.channel ?? film.channel

  return (
    <dialog ref={dialog} aria-labelledby="film-title" closedby="any" onClose={onClose}>
      <form method="dialog">
        <button aria-label="닫기">✕</button>
      </form>
      <img className={`banner ${film.full ? 'full' : ''}`} src={`${STILLS}${film.still}.jpg`} alt="" />
      <img className="poster" src={POSTERS + film.poster} alt={`${film.title} 포스터`} />
      <div className="title">
        <h2 id="film-title" style={{ fontFamily: film.font }}>{film.title}</h2>
        <p>{runtimeText(film)}</p>
      </div>
      <div className="body">
        <p>{film.summary}</p>
        <Before film={film} />
        {import.meta.env.DEV ? <Edit film={film} note={note} saveFailed={saveFailed} onSave={onSave} /> : <Review note={note} />}
        <a href={`https://www.youtube.com/watch?v=${note.video ?? film.video}`} target="_blank" rel="noreferrer">
          유튜브 요약 보기
          <small>{channel && `${channel}, `}결말 포함</small>
        </a>
      </div>
    </dialog>
  )
}
