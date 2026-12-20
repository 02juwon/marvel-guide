import { readFileSync, writeFileSync } from 'node:fs'
import { json } from 'node:stream/consumers'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const NOTES = new URL('./src/notes.json', import.meta.url)

// 개발 서버에서 적은 점수, 한줄평, 유튜브 링크를 src/notes.json에 저장한다. 공개용 빌드에는 들어가지 않는다
const saveNotes = {
  name: 'save-notes',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/notes', async (req, res, next) => {
      if (req.method !== 'PUT') return next()
      try {
        const { id, change } = await json(req)
        const notes = JSON.parse(readFileSync(NOTES, 'utf8'))
        writeFileSync(NOTES, `${JSON.stringify({ ...notes, [id]: { ...notes[id], ...change } }, null, 2)}\n`)
        res.end()
      } catch (error) {
        next(error)
      }
    })
  },
  // 저장할 때마다 화면이 새로 그려져 입력이 끊기지 않게 한다
  hotUpdate({ file }) {
    if (file.endsWith('/src/notes.json')) return []
  },
}

// 사이트가 02juwon.github.io/marvel-guide/ 아래에 놓이므로 파일 주소를 상대 경로로 쓴다
export default defineConfig({ base: './', plugins: [react(), saveNotes] })
