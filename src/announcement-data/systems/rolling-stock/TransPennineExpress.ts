import CallingAtSelector, { CallingAtPoint } from '@components/CallingAtSelector'
import CustomAnnouncementPane, { ICustomAnnouncementPreset } from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import TrainAnnouncementSystem from '../../TrainAnnouncementSystem'
import { ClipTable, labelledButtons, optionalSentence, sentence } from '../../clipLibrary'
import ClipsJson from './clips/TransPennineExpress.json'

const Clips: ClipTable = ClipsJson

type Disruption = 'delayed' | 'terminates early'
type Dividing = 'travel' | 'move' | 'calls'

interface IStartOfJourneyOptions {
  wording: string
  terminatesAt: string
  callingAt: CallingAtPoint[]
}

interface IDepartingStationOptions {
  wording: string
  terminatesAt: string
  nextStopWording: string
  nextStation: string
}

interface IApproachingStationOptions {
  wording: string
  station: string
  isTerminus: boolean
  doors: string
  care: string
}

interface IAtStationOptions {
  station: string
  isTerminus: boolean
  wording: string
  terminatesAt: string
}

interface IDividingTrainOptions {
  announcement: Dividing
  dividesAt: string
  wording: string
  station: string
  portion: string
}

interface IDisruptionOptions {
  disruption: Disruption
  compensation: string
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
const SERVICE_OPTIONS = wordingOptions('3002', '3004', '3005', '3006')
const NEXT_STOP_OPTIONS = wordingOptions('3013', '3014')
const APPROACHING_OPTIONS = wordingOptions('3017', '3020', '3021', '3022', '3013', '3014')

const optionalOptions = (...ids: string[]) => [{ title: 'None', value: '' }, ...ids.map(value => ({ title: Clips[value], value }))]
const DOORS_OPTIONS = optionalOptions('1222', '1223', '1098', '1099')
const CARE_OPTIONS = optionalOptions('5001', '5002', '5003', '6013')

const DIVIDING_OPTIONS: { title: string; value: Dividing }[] = [
  { title: 'On arrival at …, the train will divide. Any customers for … should travel in the … coaches', value: 'travel' },
  { title: 'This is …, where this train will divide. Any customers for … should alight here and move to the … coaches', value: 'move' },
  { title: 'The … coaches of the train will call at stations to …', value: 'calls' },
]
const CUSTOMERS_FOR_OPTIONS = wordingOptions('3038', '3039')

/** The recording each dividing announcement has for a part of the train. Not every part was recorded for each of them. */
const PORTIONS: Record<string, { name: string } & Partial<Record<Dividing, string>>> = {
  'front-2': { name: 'Front two coaches', travel: '3105' },
  'front-3': { name: 'Front three coaches', travel: '3047', move: '3040', calls: '3009' },
  'front-4': { name: 'Front four coaches', travel: '3103' },
  'front-5': { name: 'Front five coaches', travel: '3049', move: '3041', calls: '3011' },
  'front-6': { name: 'Front six coaches', travel: '3102', move: '3101' },
  'rear-2': { name: 'Rear two coaches', travel: '3106' },
  'rear-3': { name: 'Rear three coaches', travel: '3048', move: '3042', calls: '3010' },
  'rear-4': { name: 'Rear four coaches', travel: '3104' },
  'rear-5': { name: 'Rear five coaches', travel: '3050', move: '3043', calls: '3012' },
}
const PORTION_OPTIONS = Object.entries(PORTIONS).map(([value, portion]) => ({
  title: portion.name,
  value,
  unrecorded: ({ announcement }: { announcement: Dividing }) => !portion[announcement],
}))

const DISRUPTION_OPTIONS: { title: string; value: Disruption }[] = [
  { title: 'We are sorry that your journey has been delayed', value: 'delayed' },
  { title: 'This service will now terminate at …', value: 'terminates early' },
]

const COMPENSATION_OPTIONS = [
  { title: 'Delayed by over 15 minutes', value: '4189' },
  { title: 'Delayed by over 30 minutes', value: '4188' },
]

/** Two people recorded each reason. These are by the one who says the stations. The other's are the same numbers from 4001. */
const REASON_OPTIONS = Object.keys(Clips)
  .filter(id => /^4\d{3}$/.test(id) && id >= '4101' && id <= '4185')
  .map(value => ({ title: Clips[value], value }))

function journey(name: string, stops: string[]): ICustomAnnouncementPreset<IStartOfJourneyOptions> {
  const callingAt = stops.slice(0, -1).map(stop => ({ crsCode: stop, name: STATIONS[stop].name, randomId: stop }))

  return { name, state: { terminatesAt: stops[stops.length - 1], callingAt } }
}

/** A preset for each direction of a route, whose stops include both ends. */
function bothWays(from: string, to: string, stops: string[]): ICustomAnnouncementPreset<IStartOfJourneyOptions>[] {
  return [journey(`${from} to ${to}`, stops.slice(1)), journey(`${to} to ${from}`, [...stops].reverse().slice(1))]
}

export default class TransPennineExpress extends TrainAnnouncementSystem {
  readonly NAME = 'TransPennine Express'
  readonly ID = 'TPE_V1'
  readonly FILE_PREFIX = 'TPE/Neil and Caroline'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate TransPennine Express on-train announcements using real audio recordings.'

  /** Stations are keyed by name, not CRS code, because some recordings are of places without one. */
  readonly Stations = STATIONS
  readonly Portions = PORTIONS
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

  private async playDepartingStation(options: IDepartingStationOptions, download: boolean = false): Promise<void> {
    const { wording, terminatesAt, nextStopWording, nextStation } = options

    await this.playAudioFiles([wording, this.Stations[terminatesAt].end, sentence(nextStopWording), this.Stations[nextStation].end], download)
  }

  private async playApproachingStation(options: IApproachingStationOptions, download: boolean = false): Promise<void> {
    const { wording, station, isTerminus, doors, care } = options
    const { mid, end } = this.Stations[station]

    await this.playAudioFiles(
      [
        wording,
        // "… where this service terminates"
        ...(isTerminus ? [mid, '3018'] : [end]),
        ...optionalSentence(doors),
        ...optionalSentence(care),
        // "Before leaving the train, take a moment to check…" where everyone is, or else "If you're leaving the train, take a moment to check…"
        sentence(isTerminus ? '3055' : '3056'),
        // "Thank you for travelling with TransPennine Express"
        ...(isTerminus ? [sentence('3061')] : []),
      ],
      download,
    )
  }

  private async playAtStation({ station, isTerminus, wording, terminatesAt }: IAtStationOptions, download: boolean = false): Promise<void> {
    const { mid, end } = this.Stations[station]

    await this.playAudioFiles(
      // "This is …"
      isTerminus ? ['3019', mid, '3018', sentence('3055'), sentence('3061')] : ['3019', end, sentence(wording), this.Stations[terminatesAt].end],
      download,
    )
  }

  private async playDividingTrain(options: IDividingTrainOptions, download: boolean = false): Promise<void> {
    const { announcement, dividesAt, wording, station, portion } = options
    const coaches = this.Portions[portion][announcement]

    if (!coaches) {
      alert("This announcement wasn't recorded for this part of the train. Try another part.")
      return
    }

    const { mid, end } = this.Stations[station]
    const divides = this.Stations[dividesAt].mid

    await this.playAudioFiles(
      {
        // "On arrival at …", "the train will divide", "Any customers for …", "should travel in the …"
        travel: ['3036', divides, '3037', sentence(wording), mid, coaches],
        // "This is …", "where this train will divide", "Any customers for …", "should alight here and move to the …"
        move: ['3019', divides, '3026', sentence(wording), mid, coaches],
        // "The … coaches of the train will call at stations to …"
        calls: [coaches, end],
      }[announcement],
      download,
    )
  }

  private async playDisruption(options: IDisruptionOptions, download: boolean = false): Promise<void> {
    const { disruption, compensation, station, reason } = options
    const files: AudioItem[] =
      disruption === 'delayed'
        ? // "We are sorry that your journey has been delayed. You can claim …", "The delay was due to …"
          [compensation, sentence('4190'), reason]
        : // "This is a special announcement. Please note that this service will now terminate at …", "This was due to …"
          ['3107', this.Stations[station].end, sentence('4191'), reason]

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
          ...bothWays('Leeds', 'Manchester Airport', [
            'leeds',
            'dewsbury',
            'huddersfield',
            'stalybridge',
            'manchester-victoria',
            'manchester-oxford-road',
            'manchester-piccadilly',
            'manchester-airport',
          ]),
          ...bothWays('York', 'Liverpool Lime Street', [
            'york',
            'leeds',
            'huddersfield',
            'manchester-victoria',
            'newton-le-willows',
            'lea-green',
            'liverpool-lime-street',
          ]),
          ...bothWays('Manchester Airport', 'Edinburgh', [
            'manchester-airport',
            'manchester-piccadilly',
            'preston',
            'lancaster',
            'penrith-north-lakes',
            'carlisle',
            'lockerbie',
            'haymarket',
            'edinburgh-waverley',
          ]),
          ...bothWays('Liverpool Lime Street', 'Cleethorpes', [
            'liverpool-lime-street',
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
          wording: { name: 'Service wording', type: 'select', default: '3002', options: SERVICE_OPTIONS },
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
    departingStation: {
      name: 'Departing station',
      component: CustomAnnouncementPane,
      defaultState: { wording: '3006', terminatesAt: 'manchester-airport', nextStopWording: '3013', nextStation: 'huddersfield' },
      props: {
        playHandler: this.playDepartingStation.bind(this),
        presets: [
          { name: 'Leeds, for Manchester Airport', state: { terminatesAt: 'manchester-airport', nextStation: 'dewsbury' } },
          { name: 'Leeds, for Liverpool Lime Street', state: { terminatesAt: 'liverpool-lime-street', nextStation: 'huddersfield' } },
          { name: 'Preston, for Edinburgh', state: { terminatesAt: 'edinburgh-waverley', nextStation: 'lancaster' } },
          { name: 'Sheffield, for Cleethorpes', state: { terminatesAt: 'cleethorpes', nextStation: 'doncaster' } },
          { name: 'Doncaster, for Liverpool Lime Street', state: { terminatesAt: 'liverpool-lime-street', nextStation: 'sheffield' } },
        ],
        options: {
          wording: { name: 'Service wording', type: 'select', default: '3006', options: SERVICE_OPTIONS },
          terminatesAt: { name: 'Terminates at', type: 'select', default: 'manchester-airport', options: STATION_OPTIONS },
          nextStopWording: { name: 'Next stop wording', type: 'select', default: '3013', options: NEXT_STOP_OPTIONS },
          nextStation: { name: 'Next station', type: 'select', default: 'huddersfield', options: STATION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStationOptions>,
    approachingStation: {
      name: 'Approaching station',
      component: CustomAnnouncementPane,
      defaultState: { wording: '3017', station: 'huddersfield', isTerminus: false, doors: '', care: '' },
      props: {
        playHandler: this.playApproachingStation.bind(this),
        presets: [
          { name: 'Huddersfield', state: { station: 'huddersfield' } },
          { name: 'York', state: { station: 'york', care: '5002' } },
          { name: 'Leeds', state: { station: 'leeds' } },
          { name: 'Sheffield', state: { station: 'sheffield' } },
          { name: 'Liverpool Lime Street (terminating)', state: { station: 'liverpool-lime-street', isTerminus: true } },
          { name: 'Manchester Airport (terminating)', state: { station: 'manchester-airport', isTerminus: true } },
          { name: 'Edinburgh (terminating)', state: { station: 'edinburgh-waverley', isTerminus: true } },
          { name: 'Cleethorpes (terminating)', state: { station: 'cleethorpes', isTerminus: true } },
        ],
        options: {
          wording: { name: 'Next stop wording', type: 'select', default: '3017', options: APPROACHING_OPTIONS },
          station: { name: 'Station', type: 'select', default: 'huddersfield', options: STATION_OPTIONS },
          isTerminus: { name: 'Final stop for this service', type: 'boolean', default: false },
          doors: { name: 'Door side', type: 'select', default: '', options: DOORS_OPTIONS },
          care: { name: 'Platform warning', type: 'select', default: '', options: CARE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStationOptions>,
    atStation: {
      name: 'At station',
      component: CustomAnnouncementPane,
      defaultState: { station: 'huddersfield', isTerminus: false, wording: '3006', terminatesAt: 'manchester-airport' },
      props: {
        playHandler: this.playAtStation.bind(this),
        presets: [
          { name: 'Huddersfield, for Manchester Airport', state: { station: 'huddersfield' } },
          { name: 'Leeds, for Liverpool Lime Street', state: { station: 'leeds', terminatesAt: 'liverpool-lime-street' } },
          { name: 'Preston, for Edinburgh', state: { station: 'preston', terminatesAt: 'edinburgh-waverley' } },
          { name: 'Sheffield, for Cleethorpes', state: { station: 'sheffield', terminatesAt: 'cleethorpes' } },
          { name: 'Liverpool Lime Street (terminating)', state: { station: 'liverpool-lime-street', isTerminus: true } },
          { name: 'Manchester Airport (terminating)', state: { station: 'manchester-airport', isTerminus: true } },
        ],
        options: {
          station: { name: 'This station', type: 'select', default: 'huddersfield', options: STATION_OPTIONS },
          isTerminus: { name: 'Final stop for this service', type: 'boolean', default: false },
          wording: {
            name: 'Service wording',
            type: 'select',
            default: '3006',
            options: SERVICE_OPTIONS,
            onlyShowWhen: state => !state.isTerminus,
          },
          terminatesAt: {
            name: 'Terminates at',
            type: 'select',
            default: 'manchester-airport',
            options: STATION_OPTIONS,
            onlyShowWhen: state => !state.isTerminus,
          },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStationOptions>,
    dividingTrain: {
      name: 'Dividing trains',
      component: CustomAnnouncementPane,
      defaultState: { announcement: 'travel', dividesAt: 'york', wording: '3038', station: 'scarborough', portion: 'front-3' },
      props: {
        playHandler: this.playDividingTrain.bind(this),
        presets: [
          { name: 'Before York, front three for Scarborough', state: { announcement: 'travel' } },
          { name: 'At York, move to the front three for Scarborough', state: { announcement: 'move' } },
          { name: 'Front three calling at stations to Scarborough', state: { announcement: 'calls' } },
          {
            name: 'Before Preston, rear three for Windermere',
            state: { announcement: 'travel', dividesAt: 'preston', station: 'windermere', portion: 'rear-3' },
          },
        ],
        options: {
          announcement: { name: 'Announcement', type: 'select', default: 'travel', options: DIVIDING_OPTIONS },
          dividesAt: {
            name: 'Divides at',
            type: 'select',
            default: 'york',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.announcement !== 'calls',
          },
          wording: {
            name: 'Customer wording',
            type: 'select',
            default: '3038',
            options: CUSTOMERS_FOR_OPTIONS,
            onlyShowWhen: state => state.announcement !== 'calls',
          },
          station: { name: 'This part goes to', type: 'select', default: 'scarborough', options: STATION_OPTIONS },
          portion: { name: 'Part of the train', type: 'select', default: 'front-3', options: PORTION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDividingTrainOptions>,
    disruption: {
      name: 'Delays & disruption',
      component: CustomAnnouncementPane,
      defaultState: { disruption: 'delayed', compensation: '4189', station: 'leeds', reason: '4141' },
      props: {
        playHandler: this.playDisruption.bind(this),
        presets: [
          { name: 'Over 15 minutes late, signalling fault', state: { reason: '4141' } },
          { name: 'Over 30 minutes late, broken down train', state: { compensation: '4188', reason: '4172' } },
          { name: 'Over 15 minutes late, awaiting train crew', state: { reason: '4101' } },
          { name: 'Terminating at Leeds, severe weather', state: { disruption: 'terminates early', station: 'leeds', reason: '4162' } },
          {
            name: 'Terminating at Preston, overhead wires',
            state: { disruption: 'terminates early', station: 'preston', reason: '4138' },
          },
        ],
        options: {
          disruption: { name: 'Announcement', type: 'select', default: 'delayed', options: DISRUPTION_OPTIONS },
          compensation: {
            name: 'Compensation',
            type: 'select',
            default: '4189',
            options: COMPENSATION_OPTIONS,
            onlyShowWhen: state => state.disruption === 'delayed',
          },
          station: {
            name: 'Now terminates at',
            type: 'select',
            default: 'leeds',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.disruption === 'terminates early',
          },
          reason: { name: 'Reason', type: 'select', default: '4141', options: REASON_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDisruptionOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          Emergency: labelledButtons({
            'Stay on the train, wait for staff': '5015',
            'Emergency exits, above the doors': '5013',
            'Emergency exits, in the vestibules': '5014',
          }),
          'Safety & security': labelledButtons({
            'CCTV, report anything suspicious': '5011',
            'CCTV, report anything suspicious (alternate)': '5012',
            'Be extra vigilant': '6012',
            'Slippery steps and platforms': '6013',
            'Mind the step down': '5001',
            'Mind the gap': '5002',
            'Larger step than usual, use the handrails': '5003',
          }),
          Doors: labelledButtons({
            'Use the doors on the left': '1222',
            'Use the doors on the right': '1223',
            'Doors on the left, in the direction of travel': '1098',
            'Doors on the right, in the direction of travel': '1099',
            'Door not in use, move to another': '1101',
            'Door not in use, move forward': '1091',
            'Door not in use, move back': '1100',
            'Carriage doors will not open here': '1092',
            'Carriage doors will not open at the next station': '1097',
            'Front doors will not open here': '1095',
            'Rear doors will not open here': '1096',
            'Front doors will not open at the next station': '1220',
            'Rear doors will not open at the next station': '1221',
          }),
          'Short platform, here': labelledButtons({
            'Front five coaches only': '5021',
            'Front four coaches only': '5022',
            'Front three coaches only': '5023',
            'Front two coaches only': '5024',
            'Rear five coaches only': '5025',
            'Rear four coaches only': '5026',
            'Not this coach, move forward one': '5040',
            'Not this coach, move forward two': '5039',
            'Not this coach, move back one': '5042',
            'Not this coach, move back two': '5041',
            'Not this part of the train': '5043',
          }),
          'Short platform, next station': labelledButtons({
            'Front five coaches only': '5027',
            'Front four coaches only': '5028',
            'Front three coaches only': '5029',
            'Front two coaches only': '5030',
            'Rear five coaches only': '5031',
            'Rear four coaches only': '5032',
            'Not this coach': '5004',
            'Not this coach, move forward one': '5045',
            'Not this coach, move forward two': '5044',
            'Not this coach, move back one': '5047',
            'Not this coach, move back two': '5046',
            'Not this part of the train': '5048',
            'Not the rear carriage': '5005',
            'Not the rear two coaches': '5006',
            'Not the front carriage': '5017',
          }),
          'On board': labelledButtons({
            'No smoking or vaping': '6002',
            'Keep aisles and doorways clear': '6006',
            'Attaching to another train': '6001',
            'Some stations have short platforms': '5019',
          }),
          'First class': labelledButtons({
            'In coach C': '3078',
            'In coach E': '3079',
            'In coach G': '3080',
            'In coach K': '3081',
            'In coaches C and G': '3082',
            'In coaches E and K': '3083',
          }),
          'This is coach…': labelledButtons({
            'Coach A': '1073',
            'Coach B': '1074',
            'Coach C': '1075',
            'Coach D': '1076',
            'Coach E': '1077',
            'Coach F': '1078',
            'Coach G': '1079',
            'Coach H': '1080',
            'Coach J': '1081',
            'Coach K': '1082',
            'Coach U': '1072',
            'Coach X': '1071',
          }),
          Tickets: labelledButtons({
            'Full ticket check': '6003',
            'Advance tickets, additional charge': '3015',
            'Advance tickets, reminder': '3016',
            'Keep your ticket to leave the station': '3058',
            'Ticket gates at this station': '3060',
            'Keep your ticket to operate the gates': '3059',
          }),
          'Leaving the train': labelledButtons({
            'Check you have everything': '3056',
            'Check bags, cases and tickets': '3051',
            'Use the lifts with heavy luggage': '3057',
            'Approaching Manchester Airport': '3024',
            'Arriving at Manchester Airport, use the lifts': '3023',
          }),
          'You can change here for…': labelledButtons({
            'Liverpool John Lennon Airport': '3070',
            'Edinburgh Airport': '3071',
            Metrolink: '3072',
            Supertram: '3073',
            'Tyne and Wear Metro': '3074',
            'Local buses': '3109',
          }),
          Dividing: labelledButtons({
            'At Leeds': '3027',
            'At York': '3028',
            'At Newcastle': '3029',
            'At Sheffield': '3030',
            'At Preston': '3031',
            'At Doncaster': '3032',
            'At Carlisle': '3033',
            'Check you are in the correct portion': '3045',
          }),
          'Delays & compensation': labelledButtons({
            'Service delayed over 15 minutes': '4087',
            'Service delayed over 30 minutes': '4086',
            'Journey delayed over 15 minutes': '4189',
            'Journey delayed over 30 minutes': '4188',
          }),
          'Toilets out of service': labelledButtons({
            'No toilets on this train': '6007',
            'Rear coach, use the centre': '6008',
            'Front coach, use the centre': '6009',
            'Centre coach, use the front': '6010',
            'Centre coach, use the rear': '6011',
          }),
          'Inside the toilet': labelledButtons({
            'Remember to lock the door': '1084',
            'The door is locked': '1086',
            'The door is unlocked': '1087',
            Occupied: '1088',
            'Out of service': '1085',
          }),
          'Thanks & welcome': labelledButtons({
            'Welcome to TransPennine Express': '3001',
            'Thank you for travelling': '3061',
            'Have a pleasant onward journey': '3063',
            'We hope you have a great onward journey': '3064',
          }),
          Staff: labelledButtons({
            'Conductor, contact the driver': '6005',
            'Staff announcement: conductor, contact the driver': '1089',
            'Answer the intercom': '6004',
            'Passenger alarm activated': '1090a',
            'Passenger alarm activated, conductor to answer': '1090',
            'Announcement system test': '1083',
          }),
          'Staff needed in…': labelledButtons({
            'Coach A': '1230',
            'Coach B': '1231',
            'Coach C': '1232',
            'Coach D': '1233',
            'Coach E': '1234',
            'Coach F': '1235',
            'Coach G': '1236',
            'Coach H': '1237',
            'Coach J': '1238',
            'Coach K': '1239',
            'Coach L': '1240',
            'Coach M': '1241',
          }),
        },
      },
    } satisfies CustomButtonTab,
  }
}
