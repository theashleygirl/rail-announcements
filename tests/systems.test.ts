/**
 * Everything which has to agree for an announcement system to work, checked for every registered system. Each failure names what's missing.
 *
 * Run it with `npm run test:systems`.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { AllAnnouncementSystems } from '../src/announcement-data/AllSystems'
import { AllStationsCrsToNameMap } from '../src/data/StationManipulators'
import { SystemGroups } from '../src/data/systemList'
import { packageName } from './backend-parity/systems'

const systems = AllAnnouncementSystems.map(System => new System())
const listings = SystemGroups.flatMap(group => group.systems)

const read = (path: string) => readFileSync(path, 'utf8')
const duplicates = (items: string[]) => [...new Set(items.filter((item, index) => items.indexOf(item) !== index))]

test('every system is registered once, and listed once in systemList.ts', () => {
  const ids = systems.map(system => system.ID)
  const listed = listings.map(({ id }) => id)

  assert.deepEqual(duplicates(ids), [], 'IDs used by more than one system in AllSystems.ts')
  assert.deepEqual(duplicates(listed), [], 'IDs listed more than once in systemList.ts')
  assert.deepEqual(duplicates(listings.map(({ url }) => url)), [], 'addresses listed more than once in systemList.ts')
  assert.deepEqual(
    ids.filter(id => !listed.includes(id)),
    [],
    'registered in AllSystems.ts, but not listed in systemList.ts',
  )
  assert.deepEqual(
    listed.filter(id => !ids.includes(id)),
    [],
    'listed in systemList.ts, but not registered in AllSystems.ts',
  )
})

test('every system has a page, which shows that system', () => {
  const problems = listings.flatMap(({ id, url }) => {
    const page = `src/pages${url}.tsx`
    if (!existsSync(page)) return [`${id}: ${page} doesn't exist`]

    const module = read(page).match(/'@announcement-data\/(systems\/[^']+)'/)?.[1]
    const source = ['ts', 'tsx'].map(extension => `src/announcement-data/${module}.${extension}`).find(existsSync)
    return source && read(source).includes(` = '${id}'`) ? [] : [`${id}: ${page} doesn't import it`]
  })
  assert.deepEqual(problems, [])
})

test('every system has an export and a Go port', () => {
  const registry = read('backend/internal/system/system.go')
  const problems = systems.flatMap(({ ID }) => {
    const name = packageName(ID)
    return [
      ...(existsSync(`backend/internal/systems/${name}/testdata/parity.json.gz`) ? [] : [`${ID}: run npm run export:backend`]),
      ...(registry.includes(`load(${name}.New)`) ? [] : [`${ID}: ${name} isn't in All in backend/internal/system/system.go`]),
    ]
  })
  assert.deepEqual(problems, [])
})

/**
 * The recordings Git knows of, less any deleted since. Git is asked rather than the disk because it works in a checkout without `audio/`, and
 * because Windows can't hold every file and ignores the case of their names.
 */
function recordings(): Set<string> {
  const list = (...options: string[]) =>
    execFileSync('git', ['ls-files', '-z', ...options, '--', 'audio'], { encoding: 'utf8', maxBuffer: 2 ** 28 })
      .split('\0')
      .filter(Boolean)
  const deleted = new Set(list('--deleted'))
  return new Set(list('--cached', '--others', '--exclude-standard').filter(path => !deleted.has(path)))
}

const recorded = recordings()
const recordingOf = (prefix: string, id: string) => `audio/${prefix}/${id.replace(/\./g, '/')}.mp3`

test('every clip table matches the recordings, both ways', () => {
  const directory = 'src/announcement-data/systems/rolling-stock'
  const problems = readdirSync(`${directory}/clips`).flatMap(file => {
    const prefix = read(`${directory}/${file.replace('.json', '.ts')}`).match(/FILE_PREFIX = '(.+)'/)![1]
    const listed = new Set(Object.keys(JSON.parse(read(`${directory}/clips/${file}`))).map(id => recordingOf(prefix, id)))
    return [
      ...[...listed].filter(path => !recorded.has(path)).map(path => `${file}: ${path} doesn't exist`),
      ...[...recorded].filter(path => path.startsWith(`audio/${prefix}/`) && !listed.has(path)).map(path => `${file}: ${path} isn't listed`),
    ]
  })
  assert.deepEqual(problems, [])
})

test('every clip in the exported announcements has a recording', () => {
  const missing = new Set<string>()
  for (const { ID } of systems) {
    const { system, cases } = JSON.parse(
      gunzipSync(readFileSync(`backend/internal/systems/${packageName(ID)}/testdata/parity.json.gz`)).toString(),
    )
    for (const { tab, calls } of cases) {
      for (const { clips } of calls) {
        for (const { id, prefix } of clips) {
          const path = recordingOf(prefix || system.filePrefix, id)
          if (!recorded.has(path)) missing.add(`${ID}, ${tab}: ${path}`)
        }
      }
    }
  }
  assert.deepEqual([...missing], [])
})

test('no dropdown has two choices with the same name', () => {
  const problems = systems.flatMap(system =>
    Object.entries<any>(system.customAnnouncementTabs).flatMap(([tabId, { props }]) =>
      Object.entries<any>(props.options ?? {})
        .filter(([, option]) => option.type === 'select')
        .flatMap(([optionId, option]) =>
          duplicates(option.options.map(({ title }: { title: string }) => title)).map(title => `${system.ID}, ${tabId}.${optionId}: ${title}`),
        ),
    ),
  )
  assert.deepEqual(problems, [])
})

/** Whether one letter added, removed or changed, or two swapped, turns one word into the other. */
function oneSlipApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start++
  const [restOfA, restOfB] = [a.slice(start), b.slice(start)]
  return (
    restOfA.slice(1) === restOfB.slice(1) ||
    restOfA.slice(1) === restOfB ||
    restOfA === restOfB.slice(1) ||
    (restOfA[0] === restOfB[1] && restOfA[1] === restOfB[0] && restOfA.slice(2) === restOfB.slice(2))
  )
}

/** Correct words which happen to be one letter from a station's name, and which no option of their tab uses. */
const NOT_STATIONS = ['calling']

/**
 * Presets are typed by hand, and mostly name stations. Only their capitalised words are checked, and not the ones the tab's own options use.
 * The same check of every clip's wording was tried: street and stop names raised about 250 false alarms.
 */
test('no preset misspells a station', () => {
  const words = (text: string) => text.match(/\p{L}{5,}/gu) ?? []
  const stationWords = [...new Set(Object.values(AllStationsCrsToNameMap).flatMap(name => words(name.toLowerCase())))]

  const problems = systems.flatMap(system =>
    Object.values<any>(system.customAnnouncementTabs).flatMap(({ props }) => {
      const options = Object.values<any>(props.options ?? {}).flatMap(option => option.options ?? [])
      const known = new Set([...stationWords, ...NOT_STATIONS, ...options.flatMap(({ title }) => words(title.toLowerCase()))])

      return (props.presets ?? []).flatMap(({ name }: { name: string }) =>
        words(name)
          .filter(word => /^\p{Lu}/u.test(word) && !known.has(word.toLowerCase()))
          .flatMap(word => {
            const meant = stationWords.filter(station => oneSlipApart(word.toLowerCase(), station))
            return meant.length > 0 ? [`${system.ID}, "${name}": ${word} may be ${meant.join(' or ')}`] : []
          }),
      )
    }),
  )
  assert.deepEqual(problems, [])
})
