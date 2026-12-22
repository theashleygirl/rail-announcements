import CallingAtSelector, { CallingAtPoint } from '@components/CallingAtSelector'
import CustomAnnouncementPane, { ICustomAnnouncementPreset } from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import crsToStationItemMapper from '@helpers/crsToStationItemMapper'
import { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import TrainAnnouncementSystem from '../../TrainAnnouncementSystem'
import { ClipTable, clipOptions, labelledButtons, sentence } from '../../clipLibrary'
import ClipsJson from './clips/C2C.json'

const Clips: ClipTable = ClipsJson

type Disruption = 'delayed' | 'running late' | 'over an hour late' | 'terminate' | 'not stop' | 'stop additionally' | 'fewer carriages'

interface IStartOfJourneyOptions {
  terminatesAtCode: string
  callingAtCodes: CallingAtPoint[]
}

interface IDepartingStationOptions {
  terminatesAtCode: string
  nextStationCode: string
}

interface IApproachingStationOptions {
  wording: string
  stationCode: string
  isFinalStop: boolean
  changeFor: string
  mindTheGap: boolean
}

interface IAtStationOptions {
  wording: string
  stationCode: string
  isFinalStop: boolean
  changeFor: string
  terminatesAtCode: string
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

const wordingOptions = (...codes: string[]) => annIds(...codes).map(value => ({ title: `${Clips[value]} …`, value }))
const APPROACHING_OPTIONS = wordingOptions('500', '501')
const AT_STATION_OPTIONS = wordingOptions('506', '502')

const CHANGE_FOR_OPTIONS = [
  { title: 'None', value: '' },
  ...annIds(
    ...['260', '261', '262', '263', '264', '265', '266', '267', '376', '377', '378', '379', '380', '381', '382', '383', '385', '386', '387'],
    ...['392', '395', '435', '436', '437', '439', '440', '441', '445'],
  ).map(value => ({ title: `Please change here for … ${Clips[value]}`, value })),
]

const DISRUPTION_OPTIONS: { title: string; value: Disruption }[] = [
  { title: 'This train is being delayed', value: 'delayed' },
  { title: 'This train is running … minutes late', value: 'running late' },
  { title: 'This train is running over one hour late', value: 'over an hour late' },
  { title: 'This train will terminate at …', value: 'terminate' },
  { title: 'This train will not stop at …', value: 'not stop' },
  { title: 'This train will stop additionally at …', value: 'stop additionally' },
  { title: 'This train has fewer carriages today', value: 'fewer carriages' },
]

/** From two, as the recording says "minutes late". */
const MINUTES_LATE_OPTIONS = Array.from({ length: 58 }, (_, i) => `${i + 2}`).map(value => ({ title: value, value }))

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

/** The same stops the other way, from the terminus back to Fenchurch Street. */
const towardsLondon = (stops: string[]) => [...stops.slice(0, -1).reverse(), 'FST']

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

  private async playDepartingStation(options: IDepartingStationOptions, download: boolean = false): Promise<void> {
    const { terminatesAtCode, nextStationCode } = options
    if (!this.validateStationExists(terminatesAtCode) || !this.validateStationExists(nextStationCode)) return

    await this.playAudioFiles(
      // "Welcome aboard the c2c rail service to …", "The next station is …"
      ['ann.503', `stations.${terminatesAtCode}`, sentence('ann.500'), `stations.${nextStationCode}`],
      download,
    )
  }

  private async playApproachingStation(options: IApproachingStationOptions, download: boolean = false): Promise<void> {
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

  private async playAtStation(options: IAtStationOptions, download: boolean = false): Promise<void> {
    const { wording, stationCode, isFinalStop, changeFor, terminatesAtCode } = options
    if (!this.validateStationExists(stationCode)) return
    if (!isFinalStop && !this.validateStationExists(terminatesAtCode)) return

    const files: AudioItem[] = [wording, `stations.${stationCode}`]

    if (isFinalStop) files.push('ann.507')
    if (changeFor) files.push(sentence('ann.250'), changeFor)
    if (isFinalStop) files.push(sentence('ann.509'), sentence('ann.508'))
    // "Welcome aboard the c2c rail service to …"
    else files.push(sentence('ann.503'), `stations.${terminatesAtCode}`)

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
      // "This train is running over one hour late"
      'over an hour late': ['ann.600', 'ann.603'],
      // "This train will terminate at …"
      terminate: ['ann.A01', 'ann.A03', `stations.${stationCode}`],
      // "This train will not stop at …"
      'not stop': ['ann.A01', 'ann.A04', `stations.${stationCode}`],
      // "This train will stop additionally at …"
      'stop additionally': ['ann.A01', 'ann.A07', `stations.${stationCode}`],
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
          journey('Shoeburyness to Fenchurch Street', towardsLondon(VIA_BASILDON)),
          journey('Grays to Fenchurch Street, via Rainham', towardsLondon(VIA_RAINHAM)),
          journey('Southend Central to Fenchurch Street, via Ockendon', towardsLondon(VIA_OCKENDON)),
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
    departingStation: {
      name: 'Departing station',
      component: CustomAnnouncementPane,
      defaultState: { terminatesAtCode: 'SRY', nextStationCode: 'LHS' },
      props: {
        playHandler: this.playDepartingStation.bind(this),
        presets: [
          { name: 'Fenchurch Street, for Shoeburyness', state: { terminatesAtCode: 'SRY', nextStationCode: 'LHS' } },
          { name: 'Shoeburyness, for Fenchurch Street', state: { terminatesAtCode: 'FST', nextStationCode: 'TPB' } },
          { name: 'Barking, for Grays', state: { terminatesAtCode: 'GRY', nextStationCode: 'DDK' } },
          { name: 'Grays, for Fenchurch Street', state: { terminatesAtCode: 'FST', nextStationCode: 'PFL' } },
          { name: 'Upminster, for Southend Central', state: { terminatesAtCode: 'SOC', nextStationCode: 'OCK' } },
        ],
        options: {
          terminatesAtCode: { name: 'Terminates at', type: 'select', default: 'SRY', options: STATION_OPTIONS },
          nextStationCode: { name: 'Next station', type: 'select', default: 'LHS', options: STATION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStationOptions>,
    approachingStation: {
      name: 'Approaching station',
      component: CustomAnnouncementPane,
      defaultState: { wording: 'ann.501', stationCode: 'WEH', isFinalStop: false, changeFor: '', mindTheGap: false },
      props: {
        playHandler: this.playApproachingStation.bind(this),
        presets: [
          { name: 'Limehouse', state: { stationCode: 'LHS', changeFor: 'ann.263' } },
          { name: 'West Ham', state: { stationCode: 'WEH', changeFor: 'ann.387' } },
          { name: 'Upminster', state: { stationCode: 'UPM', changeFor: 'ann.441' } },
          { name: 'Benfleet', state: { stationCode: 'BEF' } },
          { name: 'Fenchurch Street (terminating)', state: { stationCode: 'FST', isFinalStop: true, changeFor: 'ann.264' } },
          { name: 'Shoeburyness (terminating)', state: { stationCode: 'SRY', isFinalStop: true } },
          { name: 'Grays (terminating)', state: { stationCode: 'GRY', isFinalStop: true } },
        ],
        options: {
          wording: { name: 'Next stop wording', type: 'select', default: 'ann.501', options: APPROACHING_OPTIONS },
          stationCode: { name: 'Station', type: 'select', default: 'WEH', options: STATION_OPTIONS },
          isFinalStop: { name: 'Final stop for this service', type: 'boolean', default: false },
          changeFor: { name: 'Connections', type: 'select', default: '', options: CHANGE_FOR_OPTIONS },
          mindTheGap: { name: 'Mind the gap', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStationOptions>,
    atStation: {
      name: 'At station',
      component: CustomAnnouncementPane,
      defaultState: { wording: 'ann.506', stationCode: 'WEH', isFinalStop: false, changeFor: '', terminatesAtCode: 'SRY' },
      props: {
        playHandler: this.playAtStation.bind(this),
        presets: [
          { name: 'Fenchurch Street, for Shoeburyness', state: { stationCode: 'FST' } },
          { name: 'West Ham, for Shoeburyness', state: { stationCode: 'WEH', changeFor: 'ann.387' } },
          { name: 'Limehouse, for Fenchurch Street', state: { stationCode: 'LHS', changeFor: 'ann.263', terminatesAtCode: 'FST' } },
          { name: 'Upminster, for Fenchurch Street', state: { stationCode: 'UPM', terminatesAtCode: 'FST' } },
          { name: 'Fenchurch Street (terminating)', state: { stationCode: 'FST', isFinalStop: true } },
          { name: 'Shoeburyness (terminating)', state: { stationCode: 'SRY', isFinalStop: true } },
        ],
        options: {
          wording: { name: 'Station wording', type: 'select', default: 'ann.506', options: AT_STATION_OPTIONS },
          stationCode: { name: 'This station', type: 'select', default: 'WEH', options: STATION_OPTIONS },
          isFinalStop: { name: 'Final stop for this service', type: 'boolean', default: false },
          changeFor: { name: 'Connections', type: 'select', default: '', options: CHANGE_FOR_OPTIONS },
          terminatesAtCode: {
            name: 'Terminates at',
            type: 'select',
            default: 'SRY',
            options: STATION_OPTIONS,
            onlyShowWhen: state => !state.isFinalStop,
          },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStationOptions>,
    disruption: {
      name: 'Delays & disruption',
      component: CustomAnnouncementPane,
      defaultState: { disruption: 'delayed', minutesLate: '10', stationCode: 'BKG', reason: 'ann.B49' },
      props: {
        playHandler: this.playDisruption.bind(this),
        presets: [
          { name: 'Delayed, signalling fault', state: { disruption: 'delayed' } },
          { name: '10 minutes late, high winds', state: { disruption: 'running late', reason: 'ann.F19' } },
          { name: 'Terminating at Barking, signalling fault', state: { disruption: 'terminate', stationCode: 'BKG' } },
          { name: 'Not stopping at Limehouse, vandalism', state: { disruption: 'not stop', stationCode: 'LHS', reason: 'ann.B55' } },
          {
            name: 'Extra stop at Barking, earlier cancellation',
            state: { disruption: 'stop additionally', stationCode: 'BKG', reason: 'ann.F78' },
          },
          { name: 'Fewer carriages, vandalism of a train', state: { disruption: 'fewer carriages', reason: 'ann.B53' } },
        ],
        options: {
          disruption: { name: 'Announcement', type: 'select', default: 'delayed', options: DISRUPTION_OPTIONS },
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
            onlyShowWhen: ({ disruption }) => ['terminate', 'not stop', 'stop additionally'].includes(disruption),
          },
          reason: { name: 'Reason', type: 'select', default: 'ann.B49', options: REASON_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDisruptionOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          Emergency: labelledButtons({
            'Stay on board, leave the door handles': 'ann.C04',
            'Police meeting this train': 'ann.C05',
            'Ambulance meeting this train': 'ann.C06',
            'Incident team arriving shortly': 'ann.C17',
            'Engineers coming from East Ham': 'ann.C13',
            'Engineers coming from Shoeburyness': 'ann.C14',
            'Network Rail engineers coming': 'ann.C15',
          }),
          Evacuation: labelledButtons({
            'At the next station': 'ann.C10',
            'To a train alongside': 'ann.C11',
            'Along the track': 'ann.C12',
            'Assistance for mobility impaired passengers': 'ann.C19',
          }),
          'Safety & security': labelledButtons({
            'See it, say it, sorted': 'ann.430',
            'See it, say it, sorted (alternate)': 'ann.434',
            'See it, say it, sorted (critical threat level)': 'ann.433',
            'Report anything suspicious': 'ann.427',
            'CCTV in use': 'ann.432',
            'Security guards on this train': 'ann.417',
            'Take all your belongings': 'ann.419',
            'Keep your belongings with you on the station': 'ann.431',
            'Do not leave luggage unattended': 'ann.426',
            'Mind the gap at the next station': 'ann.400',
          }),
          'On board': labelledButtons({
            'No smoking': 'ann.401',
            'No smoking or e-cigarettes': 'ann.443',
            'Move down the coach': 'ann.418',
            'Feet off the seats': 'ann.404',
            'Quiet coach': 'ann.420',
            'Seats at the front': ['ann.A11', 'ann.A12'],
            'Seats in the middle': ['ann.A11', 'ann.A14'],
            'Seats at the back': ['ann.A11', 'ann.A13'],
            'Folding bicycles only at peak times': 'ann.C01',
            'Toilet out of order': 'ann.402',
            'Train attaching, slight movement': 'ann.C18',
            'Train captain, contact the driver': 'ann.421',
          }),
          Tickets: labelledButtons({
            'Have a valid ticket': 'ann.407',
            'Penalty fares apply': 'ann.C02',
            'One day travelcards not valid': 'ann.406',
            'Travelcards not valid beyond here': 'ann.412',
            'Oyster and travelcards not valid beyond here': 'ann.414',
            'Oyster not valid beyond Upminster': 'ann.422',
            'Oyster not valid beyond Grays': 'ann.423',
          }),
          Delays: labelledButtons({
            'All services suspended': 'ann.100',
            'All services delayed': 'ann.101',
            'Replacement timetable today': 'ann.151',
            'Jubilee line suspended': 'ann.415',
            'East London line suspended': 'ann.416',
            'Terminating at the next station, fault': 'ann.403',
            'Terminated due to an issue': 'ann.C08',
            'Listen for announcements': 'ann.152',
            'Ask station staff': 'ann.C20',
            'Read the signs or ask staff': 'ann.425',
            'Check our website': 'ann.A21',
            'Website and Twitter': 'ann.A22',
            Compensation: 'ann.449',
          }),
          'Not in service': labelledButtons({
            'Not in service': 'ann.405',
            'Going empty to the depot': 'ann.424',
            'No longer in service, please leave': 'ann.C09',
          }),
          'Thanks & apologies': labelledButtons({
            'Sorry for the delay': 'ann.102',
            'Sorry for delaying your journey': 'ann.602',
            'Thank you for travelling with c2c': 'ann.508',
            'Welcome to London 2012': 'ann.428',
          }),
          Sounds: labelledButtons({
            Blip: 'ann.995',
            Ding: 'ann.996',
            Bing: 'ann.997',
            'Ding (alternate)': 'ann.998',
            'Ding dong': 'ann.999',
            'Song 1': 'ann.980',
            'Song 2': 'ann.981',
          }),
        },
      },
    } satisfies CustomButtonTab,
  }
}
