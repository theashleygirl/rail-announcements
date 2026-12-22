import CallingAtSelector, { CallingAtPoint } from '@components/CallingAtSelector'
import CustomAnnouncementPane, { ICustomAnnouncementPreset } from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import crsToStationItemMapper from '@helpers/crsToStationItemMapper'
import { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import TrainAnnouncementSystem from '../../TrainAnnouncementSystem'
import { ClipTable, clipButtons, clipLibraryTab, clipOptions, sentence } from '../../clipLibrary'
import ClipsJson from './clips/C2C.json'

const Clips: ClipTable = ClipsJson

type Disruption = 'delayed' | 'running late' | 'terminate' | 'not stop' | 'fewer carriages'

interface IStartOfJourneyOptions {
  terminatesAtCode: string
  callingAtCodes: CallingAtPoint[]
}

interface IStationOptions {
  wording: string
  stationCode: string
  isFinalStop: boolean
  changeFor: string
  mindTheGap: boolean
}

interface IDisruptionOptions {
  disruption: Disruption
  minutesLate: string
  stationCode: string
  reason: string
}

/** The `ann` clips keep the numbers they had on the train, so the handlers say in words what each one is. */
const annIds = (...codes: string[]) => codes.map(code => `ann.${code}`)

const STATION_OPTIONS = clipOptions(Clips, 'stations.')
  .map(({ title, value }) => ({ title: `${title} (${value})`, value }))
  .sort((a, b) => a.title.localeCompare(b.title, 'en'))

/** Places on the recordings which aren't National Rail stations, so the calling point selector needs their names. */
const AdditionalStations = STATION_OPTIONS.filter(({ value }) => value === 'CVI' || value === 'LKS')

const WORDING_OPTIONS = annIds('500', '501', '506', '502').map(value => ({ title: `${Clips[value]} …`, value }))

const CHANGE_FOR_OPTIONS = [
  { title: 'None', value: '' },
  ...annIds(
    ...['260', '261', '262', '263', '264', '265', '266', '267', '376', '377', '378', '379', '380', '381', '382', '383', '385', '386', '387'],
    ...['392', '395', '435', '436', '437', '439', '440', '441', '445'],
  ).map(value => ({ title: Clips[value], value })),
]

const DISRUPTION_OPTIONS: { title: string; value: Disruption }[] = [
  { title: 'Delayed', value: 'delayed' },
  { title: 'Running late', value: 'running late' },
  { title: 'Terminating early', value: 'terminate' },
  { title: 'Not stopping at a station', value: 'not stop' },
  { title: 'Fewer carriages', value: 'fewer carriages' },
]

const MINUTES_LATE_OPTIONS = Array.from({ length: 59 }, (_, i) => `${i + 1}`).map(value => ({ title: value, value }))

/** B01 is about the toilet, and B29 to B45 say where or when something happened, so they aren't reasons on their own. */
const REASON_OPTIONS = Object.keys(Clips)
  .filter(id => /^ann\.[BF]\d\d$/.test(id) && id !== 'ann.B01' && !(id >= 'ann.B29' && id <= 'ann.B45'))
  .map(value => ({ title: Clips[value], value }))

function journey(name: string, stops: string[]): ICustomAnnouncementPreset<IStartOfJourneyOptions> {
  return { name, state: { terminatesAtCode: stops[stops.length - 1], callingAtCodes: stops.slice(0, -1).map(crsToStationItemMapper) } }
}

const VIA_BASILDON = ['LHS', 'WEH', 'BKG', 'UPM', 'WHR', 'LAI', 'BSO', 'PSE', 'BEF', 'LES', 'CHW', 'WCF', 'SOC', 'SOE', 'TPB', 'SRY']
const VIA_RAINHAM = ['LHS', 'WEH', 'BKG', 'DDK', 'RNM', 'PFL', 'GRY']
const VIA_OCKENDON = ['LHS', 'WEH', 'BKG', 'UPM', 'OCK', 'CFH', 'GRY', 'TIL', 'ETL', 'SFO', 'PSE', 'BEF', 'LES', 'CHW', 'WCF', 'SOC']

export default class C2C extends TrainAnnouncementSystem {
  readonly NAME = 'c2c Class 357/387/720'
  readonly ID = 'C2C_V1'
  readonly FILE_PREFIX = 'c2c'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate c2c Class 357, 387 and 720 on-train announcements using real audio recordings.'

  readonly AvailableStationNames = {
    high: STATION_OPTIONS.map(({ value }) => value),
    low: STATION_OPTIONS.map(({ value }) => value),
  }

  private async playStartOfJourney({ terminatesAtCode, callingAtCodes }: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    if (![terminatesAtCode, ...callingAtCodes.map(stop => stop.crsCode)].every(crs => this.validateStationExists(crs))) return

    // "Welcome aboard the c2c rail service to …"
    const files: AudioItem[] = ['ann.503', `stations.${terminatesAtCode}`]

    if (callingAtCodes.length > 0) {
      files.push(
        // "Calling at …"
        sentence('ann.504'),
        ...this.pluraliseAudio([...callingAtCodes.map(stop => `stations.${stop.crsCode}`), `stations.${terminatesAtCode}`], {
          andId: 'ann.496',
        }),
      )
    }

    await this.playAudioFiles(files, download)
  }

  private async playStation(options: IStationOptions, download: boolean = false): Promise<void> {
    const { wording, stationCode, isFinalStop, changeFor, mindTheGap } = options
    if (!this.validateStationExists(stationCode)) return

    const files: AudioItem[] = [wording, `stations.${stationCode}`]

    // "Our final destination"
    if (isFinalStop) files.push('ann.507')
    // "Please change here for …"
    if (changeFor) files.push(sentence('ann.250'), changeFor)
    if (mindTheGap) files.push(sentence('ann.413'))
    // "Please remember to take all of your belongings with you", "Thank you for travelling with c2c today"
    if (isFinalStop) files.push(sentence('ann.509'), sentence('ann.508'))

    await this.playAudioFiles(files, download)
  }

  private async playDisruption(options: IDisruptionOptions, download: boolean = false): Promise<void> {
    const { disruption, minutesLate, stationCode, reason } = options
    if (!this.validateStationExists(stationCode)) return

    const files: AudioItem[] = {
      // "This train is being delayed"
      delayed: ['ann.A01', 'ann.A02'],
      // "This train is running … minutes late"
      'running late': ['ann.600', `minutes.${minutesLate}`, 'ann.601'],
      // "This train will terminate at …"
      terminate: ['ann.A01', 'ann.A03', `stations.${stationCode}`],
      // "This train will not stop at …"
      'not stop': ['ann.A01', 'ann.A04', `stations.${stationCode}`],
      // "This train has fewer carriages today"
      'fewer carriages': ['ann.A01', 'ann.A06'],
    }[disruption]

    // "Because of …", "We are sorry for delaying your journey"
    await this.playAudioFiles([...files, 'ann.A08', reason, sentence('ann.602')], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { terminatesAtCode: 'SRY', callingAtCodes: [] },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          journey('Fenchurch Street to Shoeburyness', VIA_BASILDON),
          journey('Fenchurch Street to Grays, via Rainham', VIA_RAINHAM),
          journey('Fenchurch Street to Southend Central, via Ockendon', VIA_OCKENDON),
          journey('Shoeburyness to Fenchurch Street', [...VIA_BASILDON.slice(0, -1).reverse(), 'FST']),
        ],
        options: {
          terminatesAtCode: { name: 'Terminates at', type: 'select', default: 'SRY', options: STATION_OPTIONS },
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
    station: {
      name: 'Next station',
      component: CustomAnnouncementPane,
      defaultState: { wording: 'ann.500', stationCode: 'WEH', isFinalStop: false, changeFor: '', mindTheGap: false },
      props: {
        playHandler: this.playStation.bind(this),
        presets: [
          { name: 'West Ham', state: { stationCode: 'WEH', changeFor: 'ann.437' } },
          { name: 'Limehouse', state: { stationCode: 'LHS', changeFor: 'ann.263' } },
          { name: 'Approaching Shoeburyness (terminus)', state: { wording: 'ann.501', stationCode: 'SRY', isFinalStop: true } },
        ],
        options: {
          wording: { name: 'Wording', type: 'select', default: 'ann.500', options: WORDING_OPTIONS },
          stationCode: { name: 'Station', type: 'select', default: 'WEH', options: STATION_OPTIONS },
          isFinalStop: { name: 'Terminates here?', type: 'boolean', default: false },
          changeFor: { name: 'Please change here for', type: 'select', default: '', options: CHANGE_FOR_OPTIONS },
          mindTheGap: { name: 'Mind the gap?', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<IStationOptions>,
    disruption: {
      name: 'Disruption',
      component: CustomAnnouncementPane,
      defaultState: { disruption: 'delayed', minutesLate: '10', stationCode: 'BKG', reason: 'ann.B49' },
      props: {
        playHandler: this.playDisruption.bind(this),
        options: {
          disruption: { name: 'This train is', type: 'select', default: 'delayed', options: DISRUPTION_OPTIONS },
          minutesLate: {
            name: 'Minutes late',
            type: 'select',
            default: '10',
            options: MINUTES_LATE_OPTIONS,
            onlyShowWhen: state => state.disruption === 'running late',
          },
          stationCode: {
            name: 'Station',
            type: 'select',
            default: 'BKG',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.disruption === 'terminate' || state.disruption === 'not stop',
          },
          reason: { name: 'Because of', type: 'select', default: 'ann.B49', options: REASON_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDisruptionOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'Safety and security': clipButtons(Clips, annIds('400', '417', '419', '426', '427', '430', '432', '433')),
          Tickets: clipButtons(Clips, annIds('406', '407', '412', '414', '422', '423', 'C02')),
          'On board': clipButtons(Clips, annIds('401', '443', '402', '404', '418', '420', '421', 'C01')),
          Disruption: clipButtons(
            Clips,
            annIds('100', '101', '102', '151', '152', '403', '405', '415', '416', '424', '425', '449', 'A21', 'A22'),
          ),
          Emergencies: clipButtons(
            Clips,
            annIds('C04', 'C05', 'C06', 'C08', 'C09', 'C10', 'C11', 'C12', 'C13', 'C14', 'C15', 'C17', 'C18', 'C19', 'C20'),
          ),
          Sounds: clipButtons(Clips, annIds('995', '996', '997', '998', '999', '980', '981')),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
