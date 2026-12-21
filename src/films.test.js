import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { films, levels } from './films.js'

test('23편이 개봉 순서대로 있고 상영시간 합이 맞다', () => {
  assert.deepEqual(films.map(f => f.id), Array.from({ length: 23 }, (_, i) => i + 1))
  assert.equal(films.reduce((sum, f) => sum + f.runtime, 0), 2999)
})

test('직접, 간접 연관 영화는 모두 앞서 개봉한 영화이고 서로 겹치지 않는다', () => {
  for (const f of films) {
    const all = [...f.before, ...f.related]
    for (const b of all) assert.ok(b >= 1 && b < f.id, `${f.title}: ${b}`)
    assert.equal(new Set(all).size, all.length, f.title)
  }
})

test('유튜브 링크 형식이 맞고 겹치지 않는다', () => {
  for (const f of films) assert.match(f.video, /^[\w-]{11}$/, f.title)
  assert.equal(new Set(films.map(f => f.video)).size, films.length)
})

test('배경 장면은 모두 고화질 썸네일 주소다', () => {
  for (const f of films) assert.match(f.still, /^[\w-]{11}\/maxres(default|[123])$/, f.title)
})

test('제목 글꼴은 모두 fonts.css에 있다', () => {
  const css = readFileSync(new URL('./fonts.css', import.meta.url), 'utf8')
  for (const f of films) {
    assert.ok(css.includes(`font-family: '${f.font}'`), f.title)
    assert.match(f.font, /^[A-Za-z]+( [A-Za-z]+)*$/, '숫자로 시작하는 낱말이 있으면 style에서 무시된다')
  }
})

test('levels는 고른 영화 0, 직접 1, 간접 2를 돌려준다', () => {
  const homecoming = films[15]
  const found = levels(16)
  assert.equal(found[16], 0)
  assert.deepEqual(Object.keys(found).filter(id => found[id] === 1).map(Number), homecoming.before)
  assert.deepEqual(Object.keys(found).filter(id => found[id] === 2).map(Number), homecoming.related)
})

test('notes.json의 점수, 한줄평, 유튜브 링크 형식이 맞다', () => {
  const notes = JSON.parse(readFileSync(new URL('./notes.json', import.meta.url), 'utf8'))
  for (const [id, note] of Object.entries(notes)) {
    assert.ok(films.some(f => f.id === +id), id)
    const score = note.score ?? 0
    assert.ok(score >= 0 && score <= 5 && Number.isInteger(score * 2), id)
    assert.ok((note.review ?? '').length <= 100, id)
    if (note.video) assert.match(note.video, /^[\w-]{11}$/, id)
  }
})
