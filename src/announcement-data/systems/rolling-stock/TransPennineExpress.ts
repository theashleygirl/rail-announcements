import CallingAtSelector, { CallingAtPoint } from '@components/CallingAtSelector'
import CustomAnnouncementPane, { ICustomAnnouncementPreset } from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import TrainAnnouncementSystem from '../../TrainAnnouncementSystem'
import { ClipTable, clipButtons, clipLibraryTab, sentence } from '../../clipLibrary'
import ClipsJson from './clips/TransPennineExpress.json'

const Clips: ClipTable = ClipsJson

type Disruption = 'delayed' | 'terminates early'

interface IStartOfJourneyOptions {
  wording: string
  terminatesAt: string
  callingAt: CallingAtPoint[]
}

interface IStationOptions {
  wording: string
  station: string
  isTerminus: boolean
  doors: string
  care: string
}

interface IDisruptionOptions {
  disruption: Disruption
  station: string
  reason: string
}

/** A station's two recordings: one for the middle of a sentence, and one for the end. */
interface IStationClips {
  name: string
  mid: string
  end: string
}

/**
 * Pairs up the station recordings. The numbered ones start at 2001, each station's end recording just before its middle one. Later additions
 * are under `e.` and `m.`. A few stations have only one recording, which then does both jobs. 2410 to 2414 are lists of places, not stations.
 */
function pairStations(): Record<string, IStationClips> {
  const recordings: Record<string, { name: string; ids: string[] }> = {}

  for (const [id, name] of Object.entries(Clips)) {
    if (!/^(2\d{3}|[em]\..+)$/.test(id) || (id >= '2410' && id <= '2414')) continue

    const key = name.toLowerCase().replace(/[^a-z]+/g, '-')
    recordings[key] ??= { name, ids: [] }
    recordings[key].ids.push(id)
  }

  return Object.fromEntries(
    Object.entries(recordings)
      .sort(([, a], [, b]) => a.name.localeCompare(b.name, 'en'))
      .map(([key, { name, ids }]) => [key, { name, end: ids[0], mid: ids[1] ?? ids[0] }]),
  )
}

const STATIONS = pairStations()
const STATION_OPTIONS = Object.entries(STATIONS).map(([value, { name }]) => ({ title: name, value }))

const wordingOptions = (...ids: string[]) => ids.map(value => ({ title: `${Clips[value]} …`, value }))
const JOURNEY_WORDING_OPTIONS = wordingOptions('3002', '3004', '3005', '3006')
const STATION_WORDING_OPTIONS = wordingOptions('3013', '3014', '3017', '3020', '3021', '3019')

const optionalOptions = (...ids: string[]) => [{ title: 'None', value: '' }, ...ids.map(value => ({ title: Clips[value], value }))]
const DOORS_OPTIONS = optionalOptions('1222', '1223', '1098', '1099')
const CARE_OPTIONS = optionalOptions('5001', '5002', '5003', '6013')

const DISRUPTION_OPTIONS: { title: string; value: Disruption }[] = [
  { title: 'Delayed', value: 'delayed' },
  { title: 'Terminating early', value: 'terminates early' },
]

/** Each reason was recorded twice: from 4001 for the middle of a sentence, and from 4101 for the end of one. */
const REASON_OPTIONS = Object.keys(Clips)
  .filter(id => /^4\d{3}$/.test(id) && id >= '4101' && id <= '4185')
  .map(value => ({ title: Clips[value], value }))

function journey(name: string, stops: string[]): ICustomAnnouncementPreset<IStartOfJourneyOptions> {
  const callingAt = stops.slice(0, -1).map(stop => ({ crsCode: stop, name: STATIONS[stop].name, randomId: stop }))

  return { name, state: { terminatesAt: stops[stops.length - 1], callingAt } }
}

export default class TransPennineExpress extends TrainAnnouncementSystem {
  readonly NAME = 'TransPennine Express'
  readonly ID = 'TPE_V1'
  readonly FILE_PREFIX = 'TPE/Neil and Caroline'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate TransPennine Express on-train announcements using real audio recordings.'

  /** Stations are keyed by name, not CRS code, because some recordings are of places without one. */
  readonly Stations = STATIONS
  readonly AvailableStationNames = { high: Object.keys(STATIONS), low: Object.keys(STATIONS) }

  private async playStartOfJourney({ wording, terminatesAt, callingAt }: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    const terminus = this.Stations[terminatesAt]
    const files: AudioItem[] = [wording, terminus.end]

    if (callingAt.length > 0) {
      files.push(
        // "Calling at …"
        sentence('3087'),
        ...this.pluraliseAudio([...callingAt.map(stop => this.Stations[stop.crsCode].mid), terminus.end], { andId: '3077' }),
      )
    }

    await this.playAudioFiles(files, download)
  }

  private async playStation({ wording, station, isTerminus, doors, care }: IStationOptions, download: boolean = false): Promise<void> {
    const { mid, end } = this.Stations[station]
    // "… where this service terminates"
    const files: AudioItem[] = [wording, ...(isTerminus ? [mid, '3018'] : [end])]

    if (doors) files.push(sentence(doors))
    if (care) files.push(sentence(care))
    // "If you're leaving the train, take a moment to check you have everything with you"
    files.push(sentence('3056'))
    // "Thank you for travelling with TransPennine Express"
    if (isTerminus) files.push(sentence('3061'))

    await this.playAudioFiles(files, download)
  }

  private async playDisruption({ disruption, station, reason }: IDisruptionOptions, download: boolean = false): Promise<void> {
    const files: AudioItem[] =
      disruption === 'delayed'
        ? // "We are sorry that your journey has been delayed. You can claim … over 15 minutes", "The delay was due to …"
          ['4189', sentence('4090'), reason]
        : // "This is a special announcement. Please note that this service will now terminate at …", "This was due to …"
          ['3107', this.Stations[station].end, sentence('4091'), reason]

    await this.playAudioFiles(files, download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { wording: '3002', terminatesAt: 'manchester-airport', callingAt: [] },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          journey('Leeds to Manchester Airport', [
            'dewsbury',
            'huddersfield',
            'stalybridge',
            'manchester-victoria',
            'manchester-oxford-road',
            'manchester-piccadilly',
            'manchester-airport',
          ]),
          journey('York to Liverpool Lime Street', [
            'leeds',
            'huddersfield',
            'manchester-victoria',
            'newton-le-willows',
            'lea-green',
            'liverpool-lime-street',
          ]),
          journey('Manchester Airport to Edinburgh', [
            'manchester-piccadilly',
            'preston',
            'lancaster',
            'penrith-north-lakes',
            'carlisle',
            'lockerbie',
            'haymarket',
            'edinburgh-waverley',
          ]),
          journey('Liverpool Lime Street to Cleethorpes', [
            'warrington-central',
            'manchester-piccadilly',
            'stockport',
            'sheffield',
            'doncaster',
            'scunthorpe',
            'grimsby-town',
            'cleethorpes',
          ]),
        ],
        options: {
          wording: { name: 'Wording', type: 'select', default: '3002', options: JOURNEY_WORDING_OPTIONS },
          terminatesAt: { name: 'Terminates at', type: 'select', default: 'manchester-airport', options: STATION_OPTIONS },
          callingAt: {
            name: '',
            type: 'custom',
            component: CallingAtSelector,
            props: {
              availableStations: [],
              additionalOptions: STATION_OPTIONS,
              selectLabel: 'Calling points before the terminus',
              heading: 'Calling at…',
            },
            default: [],
          },
        },
      },
    } satisfies CustomAnnouncementTab<IStartOfJourneyOptions>,
    station: {
      name: 'Next station',
      component: CustomAnnouncementPane,
      defaultState: { wording: '3017', station: 'huddersfield', isTerminus: false, doors: '', care: '' },
      props: {
        playHandler: this.playStation.bind(this),
        presets: [
          { name: 'Approaching York', state: { station: 'york', care: '5002' } },
          { name: 'Approaching Liverpool Lime Street (terminus)', state: { station: 'liverpool-lime-street', isTerminus: true } },
        ],
        options: {
          wording: { name: 'Wording', type: 'select', default: '3017', options: STATION_WORDING_OPTIONS },
          station: { name: 'Station', type: 'select', default: 'huddersfield', options: STATION_OPTIONS },
          isTerminus: { name: 'Terminates here?', type: 'boolean', default: false },
          doors: { name: 'Doors', type: 'select', default: '', options: DOORS_OPTIONS },
          care: { name: 'Take care', type: 'select', default: '', options: CARE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IStationOptions>,
    disruption: {
      name: 'Disruption',
      component: CustomAnnouncementPane,
      defaultState: { disruption: 'delayed', station: 'leeds', reason: '4141' },
      props: {
        playHandler: this.playDisruption.bind(this),
        options: {
          disruption: { name: 'This service is', type: 'select', default: 'delayed', options: DISRUPTION_OPTIONS },
          station: {
            name: 'Now terminates at',
            type: 'select',
            default: 'leeds',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.disruption === 'terminates early',
          },
          reason: { name: 'Due to', type: 'select', default: '4141', options: REASON_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDisruptionOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'On board': clipButtons(Clips, ['6003', '6002', '6006', '5011', '5013', '5015', '6001', '6012', '6013']),
          'Leaving the train': clipButtons(Clips, ['3051', '3057', '3058', '3060', '3064', '5001', '5002', '5003']),
          Doors: clipButtons(Clips, ['1091', '1092', '1097', '1100', '1101', '1222', '1223', '1098', '1099']),
          'You can change here for…': clipButtons(Clips, ['3070', '3071', '3072', '3073', '3074', '3109']),
          'Toilets out of service': clipButtons(Clips, ['6007', '6008', '6009', '6010']),
          'Inside the toilet': clipButtons(Clips, ['1084', '1085', '1086', '1087', '1088']),
          'This is coach…': clipButtons(
            Clips,
            Array.from({ length: 12 }, (_, i) => `${1071 + i}`),
          ),
          Staff: clipButtons(Clips, ['1089', '1090', '6004', '6005', '1083']),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
