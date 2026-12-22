import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, {
  AnyCustomAnnouncementTab,
  AudioItem,
  CustomAnnouncementButton,
  CustomAnnouncementTab,
  CustomButtonTab,
} from '../../AnnouncementSystem'
import { ClipTable, clipOptions, labelledButtons, SENTENCE_GAP } from '../../clipLibrary'
import ClipsJson from './clips/TyneAndWearMetro.json'

const Clips: ClipTable = ClipsJson

type Voice = 'female' | 'male'
type LastTrain = 'due' | 'at' | 'departed' | 'no more'
type Disruption = 'stopped' | 'suspended' | 'delays to' | 'delays from'

interface INextTrainOptions {
  voice: Voice
  wording: string
  platform: string
  destination: string
  via: string
}

interface ITrainDueOptions {
  voice: Voice
  destination: string
  minutes: string
}

interface ILastTrainOptions {
  voice: Voice
  announcement: LastTrain
  destination: string
  minutes: string
  platform: string
}

interface INotStoppingOptions {
  voice: Voice
  announcement: string
  platform: string
  station: string
}

interface IDepartingStationOptions {
  voice: Voice
  station: string
  nextStation: string
}

interface IApproachingStationOptions {
  voice: Voice
  station: string
  connection: string
}

interface IDisruptionOptions {
  voice: Voice
  disruption: Disruption
  from: string
  to: string
  reason: string
  apologise: boolean
}

interface IReplacementBusOptions {
  voice: Voice
  route: string
  from: string
  to: string
}

/**
 * The PA clips keep Nexus's own codes. `M…` clips are parts of sentences, numbered in the order they are said. `PH…` clips are the words which
 * go between them, recorded twice: `_N` for the middle of a sentence and `_E` for the end of one.
 */
const phraseOptions = (prefix: string) =>
  clipOptions(Clips, 'female.')
    .filter(clip => clip.value.startsWith(prefix) && clip.value.endsWith('_N'))
    .map(({ title, value }) => ({
      title: title.replace('Female: ', ''),
      value: value.slice(0, -2),
      voice: `male.${value}` in Clips ? undefined : 'female',
    }))

const STATION_OPTIONS = phraseOptions('PHSN').sort((a, b) => a.title.localeCompare(b.title, 'en'))
const REASON_OPTIONS = phraseOptions('PHIN')
const PLATFORM_OPTIONS = phraseOptions('PHNO')
const BUS_OPTIONS = ['900', '901', '902', '903', '904'].map((title, index) => ({ title, value: `PHBN0${index + 1}` }))
const MINUTE_OPTIONS = phraseOptions('PHNM').filter(option => Number(option.value.slice(4)) > 1 && Number(option.value.slice(4)) <= 60)

const VOICES: { title: string; value: Voice }[] = [
  { title: 'Female', value: 'female' },
  { title: 'Male', value: 'male' },
]

const NEXT_TRAIN_OPTIONS = [
  { title: 'The next train to arrive on … is for …', value: 'MTS01' },
  { title: 'The train standing at … is for …', value: 'MTS03' },
]

const LAST_TRAIN_OPTIONS: { title: string; value: LastTrain }[] = [
  { title: 'The last train to … is due in … minutes', value: 'due' },
  { title: 'The last train for … is at …', value: 'at' },
  { title: 'The last train for … has already departed', value: 'departed' },
  { title: 'There are no more trains this evening on …', value: 'no more' },
]

/** The only one of these which names a station. The rest name a platform. */
const NOT_STOPPING_AT = 'MTS09'
const NOT_STOPPING_OPTIONS = [
  { title: 'The next train at … will not stop at this station', value: 'MTS10' },
  { title: 'The next train at … is not in passenger service', value: 'MTS11' },
  { title: 'The next train at … terminates here', value: 'MTS13' },
  { title: 'The train at … terminates here', value: 'MTS14' },
  { title: 'This train will not stop at …', value: NOT_STOPPING_AT },
]

/** Later recordings, which only exist in the male voice. */
const CONNECTION_OPTIONS = [
  { title: 'None', value: '' },
  ...['S3_49', 'S3_48', 'S3_62', 'S3_61', 'S3_54', 'S3_59', 'S3_56', 'S3_63'].map(value => ({
    title: `… ${Clips[`male.${value}`].replace(/^Male: For/, 'for')}`,
    value,
    voice: 'male',
  })),
]

const DISRUPTION_OPTIONS: { title: string; value: Disruption }[] = [
  { title: 'The train service has stopped between …', value: 'stopped' },
  { title: 'Due to …, your Metro service has been temporarily suspended between …', value: 'suspended' },
  { title: 'All trains to … are subject to delays', value: 'delays to' },
  { title: 'All trains from … are subject to delays', value: 'delays from' },
]

/** Stops after "Welcome to", so the male voice can't say its button. */
const CUT_SHORT = 'male.MCY01'

/** What each button says, for the recordings which both voices made. */
const GENERAL_BUTTONS: Record<string, Record<string, string | string[]>> = {
  Emergency: {
    'Leave the train immediately': 'MRI02',
    'Leave the station immediately': 'MRI03',
    'Leave by the nearest exit': 'MRI04',
    'Stay on the train': 'MRI05',
    'Incident in this station': 'MIF02',
    'Who pressed the emergency alarm?': 'MRI13',
    'Press the button again to speak to an operator': 'MRI14',
  },
  'Safety & security': {
    'Stand clear of the platform edge': 'MCM01',
    'Wait behind the yellow line': 'MRI07',
    'Let passengers off first': 'MRI08',
    'Do not wait on the concourse': 'MRI09',
    'Do not leave luggage unattended': 'MRI12',
    'Crowd control': 'MCM02',
    'Await further information': 'MCM03',
  },
  'Boarding & last trains': {
    'Board the train immediately': 'MRI01',
    'Do not board this train': 'MTS12',
    'Wait for the next train': 'MRI06',
    'The last train has departed': 'MTS16',
    'Train service has ended for tonight': 'MTS25',
    'The station is about to close': 'MST02',
  },
  'Delays & information': {
    'Sorry for the inconvenience': 'MCY02',
    'Sorry for the delay and disruption': 'MCY09',
    'More information as soon as possible': 'MIF04',
    'Updates over the PA and help points': 'MDD09',
    'Waiting for the emergency services': 'MDD08',
    'No automated train information': 'MRI15',
    'Announcements will give train destinations': 'MCY08',
    'Use other transport': 'MRI10',
    'Single cars only': 'MIF05',
    'Reducing to an off-peak service': 'MIF06',
    'Replacement bus ordered': 'MAB02',
    'Replacement bus in operation': 'MAB03',
    'Staff will direct you to the bus': 'MAB01',
  },
  Tickets: {
    'Ticket machines not working': 'MEQ01',
    'Special season tickets': 'MIF03',
  },
  'Greetings & tests': {
    'Welcome to Metro': 'MCY01',
    'Thank you': 'MCY11',
    'Happy Easter': ['MSE01', 'PHHO01_E'],
    'Happy Christmas': ['MSE01', 'PHHO02_E'],
    'Happy New Year': ['MSE01', 'PHHO04_E'],
    'Attention, please': 'MOP02',
    'Your attention, please': 'MOP03',
    Chime: 'Chime1',
    'Chime (alternate)': 'Chime3',
    'Test message': 'MCY10',
    'Testing the fire alarm': 'MEQ07',
  },
}

const MALE_TRAIN_BUTTONS = {
  'Doors closing': 'male.S3_32E',
  'Stand clear of the doors': 'male.S3_33E',
  'Mind the gap when alighting': 'male.S3_34',
  'Mind the gap when boarding': 'male.S3_35',
  'Mind the gap between the train and the platform, exiting': 'male.S3_36',
  'Mind the gap between the train and the platform, boarding': 'male.S3_37',
  'This train terminates here': 'male.S3_20',
  'Take extra care at level crossings': 'male.S3_45',
  'Take care using the level crossing': 'male.S3_64',
  'Test message (alternate)': 'male.S2_3',
}

/** Announcements which were read out live, and recorded. */
const LIVE_BUTTONS = {
  'Essential maintenance, limited trains': 'female.PUS01',
  'Overhead line fault at Pelaw': 'female.PUS02',
  'Incidents at Whitley Bay and Pelaw': 'female.PUS07',
  'Incidents at Whitley Bay and Pelaw, further information': 'female.PUS08',
  'Staff message': 'female.PUS12',
  'January weekend closures': 'female.PUS13',
  'January weekend closures (alternate)': 'female.PUS14',
  'Fly to Stavanger advert': 'female.PUS15',
  'Monument lift out of service': 'female.PUS16',
  'Wet paint at Benton': 'female.PUS17',
  'Suspended, Jarrow to South Shields': 'female.PUS18',
  'Suspended, Hebburn to South Shields': 'female.PUS19',
  'Suspended, Gateshead Stadium to South Shields': 'female.PUS20',
  'Service resumed, severe delays': 'female.PUS21',
  'Suspended, South Gosforth to Haymarket': 'female.PUS22',
  'Resumed, South Gosforth to Haymarket': 'female.PUS23',
  'Speed restriction at West Jesmond': 'female.PUS24',
  "All trains from platform 1 at St Peter's": 'female.PUS25',
  'Single carriages only this Sunday': 'female.PUS26',
  'Suspended, Airport to Kingston Park': 'female.PUS27',
  'All trains from platform 2 at Kingston Park': 'female.PUS28',
  'Suspended, Airport to Kingston Park (alternate)': 'female.PUS29',
  'Suspended, St James to North Shields': 'female.PUS32',
  'No service, Benton to Monkseaton': 'female.PUS33',
  'No service, Benton to Tynemouth': 'female.PUS34',
}

/** Each button in both voices, leaving out any a voice didn't record. */
const GENERAL_SECTIONS: Record<string, CustomAnnouncementButton[]> = Object.fromEntries(
  Object.entries(GENERAL_BUTTONS).map(([section, buttons]) => [
    section,
    Object.entries(buttons).flatMap(([label, code]) =>
      VOICES.map(({ value: voice }) => ({ label, voice, files: [code].flat().map(id => `${voice}.${id}`) })).filter(({ files }) =>
        files.every(id => id in Clips && id !== CUT_SHORT),
      ),
    ),
  ]),
)

/** "Passengers are reminded that … is not permitted within metro premises", for everything recorded to go in the gap. */
function ruleButtons(voice: Voice): CustomAnnouncementButton[] {
  return [
    { things: 'PHPH', rule: 'MST05' },
    { things: 'PHPE', rule: 'MST06' },
  ].flatMap(({ things, rule }) =>
    Object.keys(Clips)
      .filter(id => id.startsWith(`${voice}.${things}`) && id.endsWith('_N'))
      .map(id => ({
        label: Clips[id].replace(/^(Female|Male): /, ''),
        voice,
        // Alcohol was recorded with the vehicles, which "are" not permitted.
        files: id.includes('PHPE05') ? [`${voice}.MST05_1`, id, `${voice}.MST05_2`] : [`${voice}.${rule}_1`, id, `${voice}.${rule}_2`],
      })),
  )
}

export default class TyneAndWearMetro extends AnnouncementSystem {
  readonly NAME = 'Tyne and Wear Metro'
  readonly ID = 'TYNE_AND_WEAR_METRO_V1'
  readonly FILE_PREFIX = 'Nexus'
  readonly SYSTEM_TYPE = 'station'
  readonly DESCRIPTION = 'Generate Tyne and Wear Metro station, on-train and ticket machine announcements using real audio recordings.'

  readonly voices = VOICES
  readonly ClipIds: string[] = Object.keys(Clips)

  /** Plays the announcement in one voice, unless that voice never recorded part of it. */
  private async playInVoice(voice: Voice, files: (string | { id: string; opts: { delayStart: number } })[], download: boolean): Promise<void> {
    const voiced: AudioItem[] = files.map(file => (typeof file === 'string' ? `${voice}.${file}` : { ...file, id: `${voice}.${file.id}` }))

    if (voiced.some(file => !this.ClipIds.includes(typeof file === 'string' ? file : file.id))) {
      alert("This voice didn't record part of this announcement. Try the other voice.")
      return
    }

    await this.playAudioFiles(voiced, download)
  }

  private async playNextTrain(options: INextTrainOptions, download: boolean = false): Promise<void> {
    const { voice, wording, platform, destination, via } = options

    await this.playInVoice(
      voice,
      [`${wording}_1`, `${platform}_N`, `${wording}_2`, ...(via ? [`${destination}_N`, 'MTS01_3', `${via}_E`] : [`${destination}_E`])],
      download,
    )
  }

  private async playTrainDue({ voice, destination, minutes }: ITrainDueOptions, download: boolean = false): Promise<void> {
    await this.playInVoice(voice, ['MTS28_1', `${destination}_N`, 'MTS28_2', `${minutes}_N`, 'MTS28_3'], download)
  }

  private async playLastTrain(options: ILastTrainOptions, download: boolean = false): Promise<void> {
    const { voice, announcement, destination, minutes, platform } = options

    const files = {
      due: ['MSD02_1', `${destination}_N`, 'MSD02_2', `${minutes}_N`, 'MSD02_3'],
      at: ['MTS17_1', `${destination}_N`, 'MTS17_2', `${platform}_E`],
      departed: ['MTS15_1', `${destination}_N`, 'MTS15_2'],
      'no more': ['MTS27', `${platform}_E`],
    }[announcement]

    await this.playInVoice(voice, files, download)
  }

  private async playNotStopping(options: INotStoppingOptions, download: boolean = false): Promise<void> {
    const { voice, announcement, platform, station } = options

    await this.playInVoice(
      voice,
      announcement === NOT_STOPPING_AT ? [NOT_STOPPING_AT, `${station}_E`] : [`${announcement}_1`, `${platform}_N`, `${announcement}_2`],
      download,
    )
  }

  private async playDepartingStation(options: IDepartingStationOptions, download: boolean = false): Promise<void> {
    const { voice, station, nextStation } = options

    await this.playInVoice(
      voice,
      ['MTS26_1', `${station}_E`, { id: 'MTS26_2', opts: { delayStart: SENTENCE_GAP } }, `${nextStation}_E`],
      download,
    )
  }

  private async playApproachingStation(options: IApproachingStationOptions, download: boolean = false): Promise<void> {
    const { voice, station, connection } = options

    await this.playInVoice(voice, ['MTS26_2', ...(connection ? [`${station}_N`, connection] : [`${station}_E`])], download)
  }

  private async playDisruption(options: IDisruptionOptions, download: boolean = false): Promise<void> {
    const { voice, disruption, from, to, reason, apologise } = options

    const files = {
      stopped: ['MDD06_1', `${from}_N`, 'MDD06_2', `${to}_N`, 'MDD06_3', `${reason}_E`],
      suspended: ['MDD10_1', `${reason}_N`, 'MDD10_2', `${from}_N`, 'MDD10_3', `${to}_E`],
      'delays to': ['MDD01_1', `${to}_N`, 'MDD01_2', `${reason}_E`],
      'delays from': ['MDD02_1', `${from}_N`, 'MDD02_2', `${reason}_E`],
    }[disruption]

    await this.playInVoice(voice, [...files, ...(apologise ? [{ id: 'MCY09', opts: { delayStart: SENTENCE_GAP } }] : [])], download)
  }

  private async playReplacementBus({ voice, route, from, to }: IReplacementBusOptions, download: boolean = false): Promise<void> {
    await this.playInVoice(voice, ['MAB04_1', `${route}_N`, 'MAB04_2', `${from}_N`, 'MAB04_3', `${to}_E`], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    nextTrain: {
      name: 'Next train',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', wording: 'MTS01', platform: 'PHNO01', destination: 'PHSN26', via: '' },
      props: {
        playHandler: this.playNextTrain.bind(this),
        presets: [
          { name: 'Platform 1, for South Shields', state: { destination: 'PHSN26' } },
          { name: 'Platform 1, for South Hylton', state: { destination: 'PHSN59' } },
          { name: 'Platform 2, for Airport', state: { platform: 'PHNO02', destination: 'PHSN02' } },
          { name: 'Platform 2, for St James via the Coast', state: { platform: 'PHNO02', destination: 'PHSN27', via: 'PHSN01' } },
          { name: 'Standing at platform 1, for South Shields', state: { wording: 'MTS03', destination: 'PHSN26' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          wording: { name: 'Train wording', type: 'select', default: 'MTS01', options: NEXT_TRAIN_OPTIONS },
          platform: { name: 'Platform', type: 'select', default: 'PHNO01', options: PLATFORM_OPTIONS },
          destination: { name: 'Terminates at', type: 'select', default: 'PHSN26', options: STATION_OPTIONS },
          via: { name: 'Via', type: 'select', default: '', options: [{ title: 'None', value: '' }, ...STATION_OPTIONS] },
        },
      },
    } satisfies CustomAnnouncementTab<INextTrainOptions>,
    trainDue: {
      name: 'Train due',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', destination: 'PHSN02', minutes: 'PHNM05' },
      props: {
        playHandler: this.playTrainDue.bind(this),
        presets: [
          { name: 'Airport in 5 minutes', state: { destination: 'PHSN02', minutes: 'PHNM05' } },
          { name: 'South Shields in 3 minutes', state: { destination: 'PHSN26', minutes: 'PHNM03' } },
          { name: 'South Hylton in 10 minutes', state: { destination: 'PHSN59', minutes: 'PHNM10' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          destination: { name: 'Terminates at', type: 'select', default: 'PHSN02', options: STATION_OPTIONS },
          minutes: { name: 'Minutes until it arrives', type: 'select', default: 'PHNM05', options: MINUTE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<ITrainDueOptions>,
    lastTrain: {
      name: 'Last train',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', announcement: 'due', destination: 'PHSN02', minutes: 'PHNM05', platform: 'PHNO01' },
      props: {
        playHandler: this.playLastTrain.bind(this),
        presets: [
          { name: 'Airport in 5 minutes', state: { announcement: 'due' } },
          { name: 'South Shields, at platform 1', state: { announcement: 'at', destination: 'PHSN26' } },
          { name: 'South Hylton, already departed', state: { announcement: 'departed', destination: 'PHSN59' } },
          { name: 'No more trains on platform 2', state: { announcement: 'no more', platform: 'PHNO02' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          announcement: { name: 'Announcement', type: 'select', default: 'due', options: LAST_TRAIN_OPTIONS },
          destination: {
            name: 'Terminates at',
            type: 'select',
            default: 'PHSN02',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.announcement !== 'no more',
          },
          minutes: {
            name: 'Minutes until it arrives',
            type: 'select',
            default: 'PHNM05',
            options: MINUTE_OPTIONS,
            onlyShowWhen: state => state.announcement === 'due',
          },
          platform: {
            name: 'Platform',
            type: 'select',
            default: 'PHNO01',
            options: PLATFORM_OPTIONS,
            onlyShowWhen: state => state.announcement === 'at' || state.announcement === 'no more',
          },
        },
      },
    } satisfies CustomAnnouncementTab<ILastTrainOptions>,
    notStopping: {
      name: 'Not stopping & terminating',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', announcement: 'MTS10', platform: 'PHNO01', station: 'PHSN14' },
      props: {
        playHandler: this.playNotStopping.bind(this),
        presets: [
          { name: 'Platform 1, not stopping', state: { announcement: 'MTS10' } },
          { name: 'Platform 2, not in service', state: { announcement: 'MTS11', platform: 'PHNO02' } },
          { name: 'Platform 1, next train terminates here', state: { announcement: 'MTS13' } },
          { name: 'Not stopping at Monument', state: { announcement: NOT_STOPPING_AT } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          announcement: { name: 'Announcement', type: 'select', default: 'MTS10', options: NOT_STOPPING_OPTIONS },
          platform: {
            name: 'Platform',
            type: 'select',
            default: 'PHNO01',
            options: PLATFORM_OPTIONS,
            onlyShowWhen: state => state.announcement !== NOT_STOPPING_AT,
          },
          station: {
            name: 'Station',
            type: 'select',
            default: 'PHSN14',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.announcement === NOT_STOPPING_AT,
          },
        },
      },
    } satisfies CustomAnnouncementTab<INotStoppingOptions>,
    departingStation: {
      name: 'Departing station',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', station: 'PHSN14', nextStation: 'PHSN13' },
      props: {
        playHandler: this.playDepartingStation.bind(this),
        presets: [
          { name: 'Monument, for Airport', state: { station: 'PHSN14', nextStation: 'PHSN13' } },
          { name: 'Monument, for South Shields', state: { station: 'PHSN14', nextStation: 'PHSN15' } },
          { name: 'Airport, for South Hylton', state: { station: 'PHSN02', nextStation: 'PHSN03' } },
          { name: 'South Shields, for St James', state: { station: 'PHSN26', nextStation: 'PHSN25' } },
          { name: 'Sunderland, for South Hylton', state: { station: 'PHSN54', nextStation: 'PHSN55' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          station: { name: 'This station', type: 'select', default: 'PHSN14', options: STATION_OPTIONS },
          nextStation: { name: 'Next station', type: 'select', default: 'PHSN13', options: STATION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStationOptions>,
    approachingStation: {
      name: 'Approaching station',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', station: 'PHSN14', connection: '' },
      props: {
        playHandler: this.playApproachingStation.bind(this),
        presets: [
          { name: 'Monument', state: { station: 'PHSN14' } },
          { name: 'Monument, for the city centre', voice: 'male', state: { station: 'PHSN14', connection: 'S3_49' } },
          { name: 'Haymarket, for city centre shops', voice: 'male', state: { station: 'PHSN13', connection: 'S3_62' } },
          { name: 'Sunderland, for the city centre', voice: 'male', state: { station: 'PHSN54', connection: 'S3_54' } },
          { name: "St Peter's, for the National Glass Centre", voice: 'male', state: { station: 'PHSN53', connection: 'S3_59' } },
          { name: 'South Shields', state: { station: 'PHSN26' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          station: { name: 'Station', type: 'select', default: 'PHSN14', options: STATION_OPTIONS },
          connection: {
            name: 'Connections',
            type: 'select',
            default: '',
            options: CONNECTION_OPTIONS,
          },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStationOptions>,
    disruption: {
      name: 'Delays & disruption',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', disruption: 'stopped', from: 'PHSN20', to: 'PHSN26', reason: 'PHIN02', apologise: true },
      props: {
        playHandler: this.playDisruption.bind(this),
        presets: [
          { name: 'Stopped, Pelaw to South Shields, signalling', state: { disruption: 'stopped' } },
          {
            name: 'Suspended, South Gosforth to Airport, overhead lines',
            state: { disruption: 'suspended', from: 'PHSN09', to: 'PHSN02', reason: 'PHIN14' },
          },
          { name: 'Delays to South Hylton, Network Rail', state: { disruption: 'delays to', to: 'PHSN59', reason: 'PHIN13' } },
          { name: 'Delays from St James, technical fault', state: { disruption: 'delays from', from: 'PHSN27', reason: 'PHIN01' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          disruption: { name: 'Announcement', type: 'select', default: 'stopped', options: DISRUPTION_OPTIONS },
          from: {
            name: 'From',
            type: 'select',
            default: 'PHSN20',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.disruption !== 'delays to',
          },
          to: {
            name: 'To',
            type: 'select',
            default: 'PHSN26',
            options: STATION_OPTIONS,
            onlyShowWhen: state => state.disruption !== 'delays from',
          },
          reason: { name: 'Reason', type: 'select', default: 'PHIN02', options: REASON_OPTIONS },
          apologise: { name: 'Apologise for the disruption', type: 'boolean', default: true },
        },
      },
    } satisfies CustomAnnouncementTab<IDisruptionOptions>,
    replacementBus: {
      name: 'Replacement bus',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', route: 'PHBN01', from: 'PHSN14', to: 'PHSN37' },
      props: {
        playHandler: this.playReplacementBus.bind(this),
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICES },
          route: { name: 'Bus number', type: 'select', default: 'PHBN01', options: BUS_OPTIONS },
          from: { name: 'From', type: 'select', default: 'PHSN14', options: STATION_OPTIONS },
          to: { name: 'To', type: 'select', default: 'PHSN37', options: STATION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IReplacementBusOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          ...GENERAL_SECTIONS,
          'Not permitted on Metro': [...ruleButtons('female'), ...ruleButtons('male')],
          'On the train': labelledButtons(MALE_TRAIN_BUTTONS, 'male'),
          'Live messages': labelledButtons(LIVE_BUTTONS, 'female'),
        },
      },
    } satisfies CustomButtonTab,
    ticketMachine: {
      name: 'Ticket machine buttons',
      component: CustomButtonPane,
      props: {
        buttons: Object.keys(Clips)
          .filter(id => id.startsWith('tvm.'))
          .map(id => ({ label: Clips[id].replace('Ticket machine: ', ''), files: [id] })),
      },
    } satisfies CustomButtonTab,
  }
}
