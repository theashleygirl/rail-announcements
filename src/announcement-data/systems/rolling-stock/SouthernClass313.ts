import CallingAtSelector, { CallingAtPoint } from '@components/CallingAtSelector'
import CustomAnnouncementPane, { ICustomAnnouncementPreset } from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import crsToStationItemMapper from '@helpers/crsToStationItemMapper'
import { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import TrainAnnouncementSystem from '../../TrainAnnouncementSystem'
import { clipButtons, clipLibraryTab, clipOptions, sentence } from '../../clipLibrary'
import Clips from './clips/SouthernClass313.json'

interface IJourneyOptions {
  wording: string
  terminatesAtCode: string
  callingAtCodes: CallingAtPoint[]
}

interface IStationOptions {
  wording: string
  stationCode: string
  isFinalStop: boolean
  mindTheGap: boolean
}

const stationOptions = (pitch: 'high' | 'low') =>
  clipOptions(Clips, `stations.${pitch}.`)
    .map(({ title, value }) => ({ title: `${title} (${value})`, value }))
    .sort((a, b) => a.title.localeCompare(b.title, 'en'))

/** High names come mid-sentence, and low ones end it. Imperial Wharf was only recorded low. */
const HIGH_STATION_OPTIONS = stationOptions('high')
const LOW_STATION_OPTIONS = stationOptions('low')

/** Newhaven Marine is closed, so it isn't in the national station list and needs its name supplying. */
const AdditionalStations = LOW_STATION_OPTIONS.filter(({ value }) => value === 'NVM')

const JOURNEY_WORDING_OPTIONS = [
  { title: 'Welcome aboard the Southern service to …', value: 'phrases.welcome-aboard-the-southern-service-to' },
  { title: 'This train is the Southern service to …', value: 'phrases.this-train-is-the-southern-service-to' },
]

const STATION_WORDING_OPTIONS = [
  { title: 'We are now approaching …', value: 'phrases.we-are-now-approaching' },
  { title: 'The next station is …', value: 'phrases.the-next-station-is' },
  { title: 'This is …', value: 'phrases.this-is' },
]

function journey(name: string, stops: string[]): ICustomAnnouncementPreset<IJourneyOptions> {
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

  private async playJourney({ wording, terminatesAtCode, callingAtCodes }: IJourneyOptions, download: boolean = false): Promise<void> {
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

  private async playStation({ wording, stationCode, isFinalStop, mindTheGap }: IStationOptions, download: boolean = false): Promise<void> {
    const pitch = isFinalStop ? 'high' : 'low'
    if (!this.validateStationExists(stationCode, pitch)) return

    const files: AudioItem[] = [wording, `stations.${pitch}.${stationCode}`]

    if (isFinalStop) files.push('phrases.our-final-destination-thank-you-for-travelling-with-southern')
    if (mindTheGap) files.push(sentence('phrases.please-mind-the-gap-between-the-platform-and-the-train'))

    await this.playAudioFiles(files, download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { wording: JOURNEY_WORDING_OPTIONS[0].value, terminatesAtCode: 'BTN', callingAtCodes: [] },
      props: {
        playHandler: this.playJourney.bind(this),
        presets: [
          journey('Brighton to Seaford', ['LRB', 'MCB', 'FMR', 'LWS', 'SEE', 'NVN', 'NVH', 'BIP', 'SEF']),
          journey('Seaford to Brighton', ['BIP', 'NVH', 'NVN', 'SEE', 'LWS', 'FMR', 'MCB', 'LRB', 'BTN']),
          journey('Brighton to West Worthing', ['HOV', 'AGT', 'PLD', 'FSG', 'SWK', 'SSE', 'LAC', 'EWR', 'WRH', 'WWO']),
          journey('Brighton to Hove', ['HOV']),
        ],
        options: {
          wording: { name: 'Wording', type: 'select', default: JOURNEY_WORDING_OPTIONS[0].value, options: JOURNEY_WORDING_OPTIONS },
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
    } satisfies CustomAnnouncementTab<IJourneyOptions>,
    station: {
      name: 'Next station',
      component: CustomAnnouncementPane,
      defaultState: { wording: STATION_WORDING_OPTIONS[0].value, stationCode: 'HOV', isFinalStop: false, mindTheGap: false },
      props: {
        playHandler: this.playStation.bind(this),
        presets: [
          { name: 'Approaching Lewes', state: { stationCode: 'LWS' } },
          { name: 'Approaching Brighton (terminus)', state: { stationCode: 'BTN', isFinalStop: true } },
        ],
        options: {
          wording: { name: 'Wording', type: 'select', default: STATION_WORDING_OPTIONS[0].value, options: STATION_WORDING_OPTIONS },
          stationCode: { name: 'Station', type: 'select', default: 'HOV', options: LOW_STATION_OPTIONS },
          isFinalStop: { name: 'Terminates here?', type: 'boolean', default: false },
          mindTheGap: { name: 'Mind the gap?', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<IStationOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          Announcements: clipButtons(Clips, [
            'phrases.please-stand-clear-of-the-doors-ready-to-leave',
            'phrases.please-mind-the-gap-between-the-platform-and-the-train',
            'phrases.the-platform-conditions-may-be-slippery',
            'phrases.a-ticket-check-is-about-to-take-place',
            'phrases.would-customers-standing-move-further-down-the-train',
            'phrases.would-customers-using-mobile-phone-use-them-with-consideration',
            'phrases.please-keep-aisles-clear-of-baggage-and-other-personal-belongings',
            'phrases.please-do-not-leave-unattended-items-of-luggage-in-the-train-or-on-the-station',
            'phrases.for-your-safety-cctv-maintain-constant-recorded-surveillance',
            'phrases.for-the-comfort-and-safety-of-all-customers-smoke-detectors-are-fitted-in-the-toilets',
            'phrases.please-listen-to-station-and-on-train-announcements',
            'phrases.a-catering-service-will-be-provided-at-your-seats-during-the-journey',
            'phrases.we-are-sorry-there-will-be-no-catering-service-on-this-train-today',
            'phrases.please-ensure-you-take-all-your-personal-belongings-with-you',
            'phrases.thank-you-for-travelling-with-southern-we-hope-you-had-a-pleasant-journey',
            'phrases.this-train-terminates-here-all-change-please-ensure-you-take-all-personal-belongings',
            'phrases.we-apologise-due-a-technical-fault-train-terminates-next-station',
          ]),
          'Crew and sounds': [
            { label: 'Call for aid activated', files: ['phrases.call4aid'] },
            { label: 'Cab to cab', files: ['phrases.cabtocab'] },
            { label: 'Bing bong', files: ['phrases.bing-bong'] },
            { label: 'Bong (high)', files: ['phrases.bonghigh'] },
            { label: 'Bong (medium)', files: ['phrases.bongmedium'] },
            { label: 'Bong (low)', files: ['phrases.bonglow'] },
            { label: 'Siren', files: ['phrases.siren'] },
          ],
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
