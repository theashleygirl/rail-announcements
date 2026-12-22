import CallingAtSelector, { CallingAtPoint } from '@components/CallingAtSelector'
import CustomAnnouncementPane, { ICustomAnnouncementPreset } from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import crsToStationItemMapper from '@helpers/crsToStationItemMapper'
import { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import TrainAnnouncementSystem from '../../TrainAnnouncementSystem'
import { clipLibraryTab, clipOptions, labelledButtons, optionalSentence, sentence } from '../../clipLibrary'
import Clips from './clips/SouthernClass313.json'

interface IStartOfJourneyOptions {
  wording: string
  terminatesAtCode: string
  callingAtCodes: CallingAtPoint[]
}

interface IDepartingStationOptions {
  doorWarning: string
  wording: string
  terminatesAtCode: string
  nextStationCode: string
}

interface IApproachingStationOptions {
  wording: string
  stationCode: string
  isFinalStop: boolean
  mindTheGap: boolean
}

interface IAtStationOptions {
  stationCode: string
  isFinalStop: boolean
  wording: string
  terminatesAtCode: string
}

const stationOptions = (pitch: 'high' | 'low') =>
  clipOptions(Clips, `stations.${pitch}.`)
    .map(({ title, value }) => ({ title: `${title} (${value})`, value }))
    .sort((a, b) => a.title.localeCompare(b.title, 'en'))

/** High names come mid-sentence, and low ones end it. Imperial Wharf was only recorded low. */
const HIGH_STATION_OPTIONS = stationOptions('high')
const LOW_STATION_OPTIONS = stationOptions('low')

/** The stations a train can call at or end at, greying out Imperial Wharf as the final stop. */
const CALLING_OPTIONS = LOW_STATION_OPTIONS.map(option => ({
  ...option,
  unrecorded: ({ isFinalStop }: { isFinalStop: boolean }) => isFinalStop && !(`stations.high.${option.value}` in Clips),
}))

/** Newhaven Marine is closed, so it isn't in the national station list and needs its name supplying. */
const AdditionalStations = LOW_STATION_OPTIONS.filter(({ value }) => value === 'NVM')

const WELCOME = 'phrases.welcome-aboard-the-southern-service-to'
const THIS_TRAIN_IS = 'phrases.this-train-is-the-southern-service-to'
const SERVICE_OPTIONS = [
  { title: 'Welcome aboard the Southern service to …', value: WELCOME },
  { title: 'This train is the Southern service to …', value: THIS_TRAIN_IS },
]

const APPROACHING = 'phrases.we-are-now-approaching'
const NEXT_STATION = 'phrases.the-next-station-is'
const APPROACHING_OPTIONS = [
  { title: 'We are now approaching …', value: APPROACHING },
  { title: 'The next station is …', value: NEXT_STATION },
]

const STAND_CLEAR = 'phrases.please-stand-clear-of-the-doors-ready-to-leave'
const DOOR_WARNING_OPTIONS = [
  { title: 'None', value: '' },
  { title: 'Please stand clear of the doors. This train is ready to leave.', value: STAND_CLEAR },
]

const FINAL_DESTINATION = 'phrases.our-final-destination-thank-you-for-travelling-with-southern'
const MIND_THE_GAP = 'phrases.please-mind-the-gap-between-the-platform-and-the-train'

function journey(name: string, stops: string[]): ICustomAnnouncementPreset<IStartOfJourneyOptions> {
  return { name, state: { terminatesAtCode: stops[stops.length - 1], callingAtCodes: stops.slice(0, -1).map(crsToStationItemMapper) } }
}

export default class SouthernClass313 extends TrainAnnouncementSystem {
  readonly NAME = 'Southern Class 313'
  readonly ID = 'SN_CLASS_313_V1'
  readonly FILE_PREFIX = 'SN/313'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Southern Class 313 Coastway on-train announcements using real audio recordings.'

  readonly AvailableStationNames = {
    high: HIGH_STATION_OPTIONS.map(({ value }) => value),
    low: LOW_STATION_OPTIONS.map(({ value }) => value),
  }

  private async playStartOfJourney(options: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    const { wording, terminatesAtCode, callingAtCodes } = options
    if (!this.validateStationExists(terminatesAtCode, 'low')) return
    if (!callingAtCodes.every(stop => this.validateStationExists(stop.crsCode, 'high'))) return

    const files: AudioItem[] = [wording, `stations.low.${terminatesAtCode}`]

    if (callingAtCodes.length > 0) {
      files.push(
        sentence('phrases.calling-at'),
        ...this.pluraliseAudio([...callingAtCodes.map(stop => `stations.high.${stop.crsCode}`), `stations.low.${terminatesAtCode}`], {
          andId: 'phrases.and',
        }),
      )
    }

    await this.playAudioFiles(files, download)
  }

  private async playDepartingStation(options: IDepartingStationOptions, download: boolean = false): Promise<void> {
    const { doorWarning, wording, terminatesAtCode, nextStationCode } = options
    if (!this.validateStationExists(terminatesAtCode, 'low') || !this.validateStationExists(nextStationCode, 'low')) return

    await this.playAudioFiles(
      [wording, `stations.low.${terminatesAtCode}`, sentence(NEXT_STATION), `stations.low.${nextStationCode}`, ...optionalSentence(doorWarning)],
      download,
    )
  }

  private async playApproachingStation(options: IApproachingStationOptions, download: boolean = false): Promise<void> {
    const { wording, stationCode, isFinalStop, mindTheGap } = options
    const pitch = isFinalStop ? 'high' : 'low'
    if (!this.validateStationExists(stationCode, pitch)) return

    const files: AudioItem[] = [wording, `stations.${pitch}.${stationCode}`]

    if (isFinalStop) files.push(FINAL_DESTINATION)
    if (mindTheGap) files.push(sentence(MIND_THE_GAP))

    await this.playAudioFiles(files, download)
  }

  private async playAtStation(options: IAtStationOptions, download: boolean = false): Promise<void> {
    const { stationCode, isFinalStop, wording, terminatesAtCode } = options
    const pitch = isFinalStop ? 'high' : 'low'
    if (!this.validateStationExists(stationCode, pitch)) return
    if (!isFinalStop && !this.validateStationExists(terminatesAtCode, 'low')) return

    await this.playAudioFiles(
      [
        'phrases.this-is',
        `stations.${pitch}.${stationCode}`,
        ...(isFinalStop ? [FINAL_DESTINATION] : [sentence(wording), `stations.low.${terminatesAtCode}`]),
      ],
      download,
    )
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { wording: WELCOME, terminatesAtCode: 'BTN', callingAtCodes: [] },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          journey('Brighton to Seaford', ['LRB', 'MCB', 'FMR', 'LWS', 'SEE', 'NVN', 'NVH', 'BIP', 'SEF']),
          journey('Seaford to Brighton', ['BIP', 'NVH', 'NVN', 'SEE', 'LWS', 'FMR', 'MCB', 'LRB', 'BTN']),
          journey('Brighton to West Worthing', ['HOV', 'AGT', 'PLD', 'FSG', 'SWK', 'SSE', 'LAC', 'EWR', 'WRH', 'WWO']),
          journey('West Worthing to Brighton', ['WRH', 'EWR', 'LAC', 'SSE', 'SWK', 'FSG', 'PLD', 'AGT', 'HOV', 'BTN']),
          journey('Brighton to Hove', ['HOV']),
          journey('Hove to Brighton', ['BTN']),
          journey('Brighton to Lewes', ['LRB', 'MCB', 'FMR', 'LWS']),
          journey('Lewes to Brighton', ['FMR', 'MCB', 'LRB', 'BTN']),
        ],
        options: {
          wording: { name: 'Service wording', type: 'select', default: WELCOME, options: SERVICE_OPTIONS },
          terminatesAtCode: { name: 'Terminates at', type: 'select', default: 'BTN', options: LOW_STATION_OPTIONS },
          callingAtCodes: {
            name: '',
            type: 'custom',
            component: CallingAtSelector,
            props: {
              availableStations: this.AvailableStationNames.high,
              additionalOptions: AdditionalStations,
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
      defaultState: { doorWarning: '', wording: THIS_TRAIN_IS, terminatesAtCode: 'SEF', nextStationCode: 'LRB' },
      props: {
        playHandler: this.playDepartingStation.bind(this),
        presets: [
          { name: 'Brighton, for Seaford', state: { terminatesAtCode: 'SEF', nextStationCode: 'LRB', doorWarning: STAND_CLEAR } },
          { name: 'Seaford, for Brighton', state: { terminatesAtCode: 'BTN', nextStationCode: 'BIP', doorWarning: STAND_CLEAR } },
          { name: 'Lewes, for Seaford', state: { terminatesAtCode: 'SEF', nextStationCode: 'SEE' } },
          { name: 'Hove, for West Worthing', state: { terminatesAtCode: 'WWO', nextStationCode: 'AGT' } },
          { name: 'Worthing, for Brighton', state: { terminatesAtCode: 'BTN', nextStationCode: 'EWR' } },
        ],
        options: {
          wording: { name: 'Service wording', type: 'select', default: THIS_TRAIN_IS, options: SERVICE_OPTIONS },
          terminatesAtCode: { name: 'Terminates at', type: 'select', default: 'SEF', options: LOW_STATION_OPTIONS },
          nextStationCode: { name: 'Next station', type: 'select', default: 'LRB', options: LOW_STATION_OPTIONS },
          doorWarning: { name: 'Door warning', type: 'select', default: '', options: DOOR_WARNING_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStationOptions>,
    approachingStation: {
      name: 'Approaching station',
      component: CustomAnnouncementPane,
      defaultState: { wording: APPROACHING, stationCode: 'HOV', isFinalStop: false, mindTheGap: false },
      props: {
        playHandler: this.playApproachingStation.bind(this),
        presets: [
          { name: 'Hove', state: { stationCode: 'HOV' } },
          { name: 'Lewes', state: { stationCode: 'LWS' } },
          { name: 'Falmer', state: { stationCode: 'FMR' } },
          { name: 'Southease', state: { stationCode: 'SEE', mindTheGap: true } },
          { name: 'Brighton (terminating)', state: { stationCode: 'BTN', isFinalStop: true } },
          { name: 'Seaford (terminating)', state: { stationCode: 'SEF', isFinalStop: true } },
          { name: 'West Worthing (terminating)', state: { stationCode: 'WWO', isFinalStop: true } },
        ],
        options: {
          wording: { name: 'Next stop wording', type: 'select', default: APPROACHING, options: APPROACHING_OPTIONS },
          stationCode: { name: 'Station', type: 'select', default: 'HOV', options: CALLING_OPTIONS },
          isFinalStop: { name: 'Final stop for this service', type: 'boolean', default: false },
          mindTheGap: { name: 'Mind the gap', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStationOptions>,
    atStation: {
      name: 'At station',
      component: CustomAnnouncementPane,
      defaultState: { stationCode: 'BTN', isFinalStop: false, wording: THIS_TRAIN_IS, terminatesAtCode: 'SEF' },
      props: {
        playHandler: this.playAtStation.bind(this),
        presets: [
          { name: 'Brighton, for Seaford', state: { stationCode: 'BTN' } },
          { name: 'Lewes, for Seaford', state: { stationCode: 'LWS' } },
          { name: 'Lewes, for Brighton', state: { stationCode: 'LWS', terminatesAtCode: 'BTN' } },
          { name: 'Hove, for West Worthing', state: { stationCode: 'HOV', terminatesAtCode: 'WWO' } },
          { name: 'Brighton (terminating)', state: { stationCode: 'BTN', isFinalStop: true } },
          { name: 'Seaford (terminating)', state: { stationCode: 'SEF', isFinalStop: true } },
        ],
        options: {
          stationCode: { name: 'This station', type: 'select', default: 'BTN', options: CALLING_OPTIONS },
          isFinalStop: { name: 'Final stop for this service', type: 'boolean', default: false },
          wording: {
            name: 'Service wording',
            type: 'select',
            default: THIS_TRAIN_IS,
            options: SERVICE_OPTIONS,
            onlyShowWhen: state => !state.isFinalStop,
          },
          terminatesAtCode: {
            name: 'Terminates at',
            type: 'select',
            default: 'SEF',
            options: LOW_STATION_OPTIONS,
            onlyShowWhen: state => !state.isFinalStop,
          },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStationOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'Safety & security': labelledButtons({
            'CCTV in use': 'phrases.for-your-safety-cctv-maintain-constant-recorded-surveillance',
            'Do not leave luggage unattended': 'phrases.please-do-not-leave-unattended-items-of-luggage-in-the-train-or-on-the-station',
            'Smoke detectors in the toilets': 'phrases.for-the-comfort-and-safety-of-all-customers-smoke-detectors-are-fitted-in-the-toilets',
          }),
          'Doors & platforms': labelledButtons({
            'Stand clear, ready to leave': STAND_CLEAR,
            'Mind the gap': MIND_THE_GAP,
            'Slippery platforms': 'phrases.the-platform-conditions-may-be-slippery',
          }),
          'On board': labelledButtons({
            'Move further down the train': 'phrases.would-customers-standing-move-further-down-the-train',
            'Keep aisles clear': 'phrases.please-keep-aisles-clear-of-baggage-and-other-personal-belongings',
            'Use phones considerately': 'phrases.would-customers-using-mobile-phone-use-them-with-consideration',
            'Listen for announcements': 'phrases.please-listen-to-station-and-on-train-announcements',
            'Catering at your seat': 'phrases.a-catering-service-will-be-provided-at-your-seats-during-the-journey',
            'No catering today': 'phrases.we-are-sorry-there-will-be-no-catering-service-on-this-train-today',
          }),
          Tickets: labelledButtons({
            'Ticket check': 'phrases.a-ticket-check-is-about-to-take-place',
          }),
          Delays: labelledButtons({
            'Terminating at the next station, fault': 'phrases.we-apologise-due-a-technical-fault-train-terminates-next-station',
          }),
          'End of journey': labelledButtons({
            'All change': 'phrases.this-train-terminates-here-all-change-please-ensure-you-take-all-personal-belongings',
            'Take all your belongings': 'phrases.please-ensure-you-take-all-your-personal-belongings-with-you',
            'Thank you for travelling with Southern': 'phrases.thank-you-for-travelling-with-southern-we-hope-you-had-a-pleasant-journey',
          }),
          'Crew & sounds': labelledButtons({
            'Call for aid activated': 'phrases.call4aid',
            'Cab to cab': 'phrases.cabtocab',
            'Bing bong': 'phrases.bing-bong',
            'Bong (high)': 'phrases.bonghigh',
            'Bong (medium)': 'phrases.bongmedium',
            'Bong (low)': 'phrases.bonglow',
            Siren: 'phrases.siren',
          }),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
