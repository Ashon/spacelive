// Turns audio/jupiter.loopromeda.json into what the wallpaper plays:
//
//   src/audio/jupiter.session.json     the messages that load the project
//                                      into Loopromeda's audio processor
//   src/audio/loopromeda-processor.js  that processor, bundled to one file
//
// Both come from the Loopromeda repository (MIT, same author), expected next
// to this one or at $LOOPROMEDA. The outputs are committed, so building the
// wallpaper itself does not need Loopromeda. Run with `npm run audio`.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../..')
const loopromeda = path.resolve(process.env.LOOPROMEDA ?? path.join(root, '../loopromeda'))
const from = (file) => import(pathToFileURL(path.join(loopromeda, file)).href)

const { readProjectFile } = await from('src/state/project.ts')
const { lanesPlayed } = await from('src/state/lanes.ts')
const { barSteps, beatSteps } = await from('src/state/meter.ts')
const { loopOf, loopOn, playedNotes } = await from('src/state/song.ts')

const project = readProjectFile(JSON.parse(readFileSync(path.join(root, 'audio/jupiter.loopromeda.json'), 'utf8')))
const { tracks, mix, song } = project
if (tracks.some((t) => t.kind !== 'synth')) throw new Error('only synth tracks are supported here')

// The same order Loopromeda's own engine and offline renderer use.
const messages = [
  { t: 'mix', mix },
  { t: 'voices', count: 16 },
  { t: 'layout', tracks: tracks.map(({ id, kind }) => ({ id, kind })) },
  { t: 'mix', mix },
  ...tracks.map((track) => ({ t: 'sound', sound: track.sound, track: track.id })),
  { t: 'tempo', tempo: song.tempo, swing: song.swing, bar: barSteps(song.meter), beat: beatSteps(song.meter) },
  ...tracks.map((track) => {
    const loop = loopOf(song, track.id)
    const on = loopOn(song, track.id)
    return { t: 'loop', track: track.id, steps: loop.steps, notes: on ? playedNotes(loop) : [], lanes: on ? lanesPlayed(loop, track.sound) : [] }
  }),
  { t: 'transport', playing: true },
]
writeFileSync(path.join(root, 'src/audio/jupiter.session.json'), JSON.stringify(messages) + '\n')
console.log(`session: ${messages.length} messages for "${project.name}"`)

const bundle = spawnSync(
  'npx',
  ['rolldown', path.join(loopromeda, 'src/worklet/processor.ts'), '--file', path.join(root, 'src/audio/loopromeda-processor.js'), '--format', 'iife', '--minify'],
  { stdio: 'inherit', cwd: root },
)
if (bundle.status !== 0) process.exit(bundle.status ?? 1)
