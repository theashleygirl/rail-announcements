import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, {
  AnyCustomAnnouncementTab,
  AudioItem,
  CustomAnnouncementButton,
  CustomAnnouncementTab,
  CustomButtonTab,
} from '../../AnnouncementSystem'
import { ClipTable, clipButtons, clipLibraryTab, clipOptions, SENTENCE_GAP } from '../../clipLibrary'
import ClipsJson from './clips/TyneAndWearMetro.json'

const Clips: ClipTable = ClipsJson

type Voice = 'female' | 'male'
type Disruption = 'stopped' | 'suspended' | 'delays to' | 'delays from'

interface INextTrainOptions {
  voice: Voice
  platform: string
  destination: string
  via: string
}

interface ITrainDueOptions {
  voice: Voice
  destination: string
  minutes: string
}

interface IOnTrainOptions {
  voice: Voice
  station: string
  nextStation: string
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
    .map(({ title, value }) => ({ title: title.replace('Female: ', ''), value: value.slice(0, -2) }))

const STATION_OPTIONS = phraseOptions('PHSN').sort((a, b) => a.title.localeCompare(b.title, 'en'))
const REASON_OPTIONS = phraseOptions('PHIN')
const PLATFORM_OPTIONS = phraseOptions('PHNO')
const BUS_OPTIONS = ['900', '901', '902', '903', '904'].map((title, index) => ({ title, value: `PHBN0${index + 1}` }))
const MINUTE_OPTIONS = phraseOptions('PHNM').filter(option => Number(option.value.slice(4)) > 1 && Number(option.value.slice(4)) <= 60)

const VOICE_OPTIONS: { title: string; value: Voice }[] = [
  { title: 'Female', value: 'female' },
  { title: 'Male', value: 'male' },
]

const DISRUPTION_OPTIONS: { title: string; value: Disruption }[] = [
  { title: 'The train service has stopped between …', value: 'stopped' },
  { title: 'Your service has been temporarily suspended between …', value: 'suspended' },
  { title: 'All trains to … are subject to delays', value: 'delays to' },
  { title: 'All trains from … are subject to delays', value: 'delays from' },
]

const GENERAL_CLIPS = [
  'MCY01',
  'MCY02',
  'MCY08',
  'MCY09',
  'MCY10',
  'MCY11',
  'MCM01',
  'MCM02',
  'MCM03',
  'MAB01',
  'MAB02',
  'MAB03',
  'MDD08',
  'MDD09',
  'MEQ01',
  'MEQ07',
  'MIF02',
  'MIF03',
  'MIF04',
  'MIF05',
  'MIF06',
  'MRI01',
  'MRI02',
  'MRI03',
  'MRI04',
  'MRI05',
  'MRI06',
  'MRI07',
  'MRI08',
  'MRI09',
  'MRI10',
  'MRI12',
  'MRI13',
  'MRI14',
  'MRI15',
  'MSE01',
  'MST02',
  'MTS12',
  'MTS16',
  'MTS25',
]

/** Later recordings, which only exist in the male voice. */
const MALE_ONLY_CLIPS = [
  'S2_3',
  'S3_20',
  'S3_34',
  'S3_35',
  'S3_36',
  'S3_37',
  'S3_45',
  'S3_64',
  'S3_32E',
  'S3_33E',
  'S3_48',
  'S3_49',
  'S3_54',
  'S3_56',
  'S3_59',
  'S3_61',
  'S3_62',
  'S3_63',
]

function generalButtons(voice: Voice, codes: string[]): CustomAnnouncementButton[] {
  return clipButtons(
    Clips,
    codes.map(code => `${voice}.${code}`).filter(id => id in Clips),
  ).map(button => ({ ...button, label: button.label.replace(/^(Female|Male): /, '') }))
}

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

  private async playNextTrain({ voice, platform, destination, via }: INextTrainOptions, download: boolean = false): Promise<void> {
    await this.playInVoice(
      voice,
      ['MTS01_1', `${platform}_N`, 'MTS01_2', ...(via ? [`${destination}_N`, 'MTS01_3', `${via}_E`] : [`${destination}_E`])],
      download,
    )
  }

  private async playTrainDue({ voice, destination, minutes }: ITrainDueOptions, download: boolean = false): Promise<void> {
    await this.playInVoice(voice, ['MTS28_1', `${destination}_N`, 'MTS28_2', `${minutes}_N`, 'MTS28_3'], download)
  }

  private async playOnTrain({ voice, station, nextStation }: IOnTrainOptions, download: boolean = false): Promise<void> {
    await this.playInVoice(
      voice,
      ['MTS26_1', `${station}_E`, { id: 'MTS26_2', opts: { delayStart: SENTENCE_GAP } }, `${nextStation}_E`],
      download,
    )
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
      defaultState: { voice: 'female', platform: 'PHNO01', destination: 'PHSN26', via: '' },
      props: {
        playHandler: this.playNextTrain.bind(this),
        presets: [
          { name: 'South Shields, platform 1', state: { platform: 'PHNO01', destination: 'PHSN26' } },
          { name: 'St James via the coast, platform 2', state: { platform: 'PHNO02', destination: 'PHSN27', via: 'PHSN01' } },
          { name: 'Airport, platform 2 (male)', state: { voice: 'male', platform: 'PHNO02', destination: 'PHSN02' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICE_OPTIONS },
          platform: { name: 'Platform', type: 'select', default: 'PHNO01', options: PLATFORM_OPTIONS },
          destination: { name: 'Destination', type: 'select', default: 'PHSN26', options: STATION_OPTIONS },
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
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICE_OPTIONS },
          destination: { name: 'Destination', type: 'select', default: 'PHSN02', options: STATION_OPTIONS },
          minutes: { name: 'Minutes', type: 'select', default: 'PHNM05', options: MINUTE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<ITrainDueOptions>,
    onTrain: {
      name: 'On the train',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', station: 'PHSN14', nextStation: 'PHSN13' },
      props: {
        playHandler: this.playOnTrain.bind(this),
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICE_OPTIONS },
          station: { name: 'This is', type: 'select', default: 'PHSN14', options: STATION_OPTIONS },
          nextStation: { name: 'The next station is', type: 'select', default: 'PHSN13', options: STATION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IOnTrainOptions>,
    disruption: {
      name: 'Disruption',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'female', disruption: 'stopped', from: 'PHSN20', to: 'PHSN26', reason: 'PHIN02', apologise: true },
      props: {
        playHandler: this.playDisruption.bind(this),
        options: {
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICE_OPTIONS },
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
          apologise: { name: 'Apologise?', type: 'boolean', default: true },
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
          voice: { name: 'Voice', type: 'select', default: 'female', options: VOICE_OPTIONS },
          route: { name: 'Bus number', type: 'select', default: 'PHBN01', options: BUS_OPTIONS },
          from: { name: 'Between', type: 'select', default: 'PHSN14', options: STATION_OPTIONS },
          to: { name: 'And', type: 'select', default: 'PHSN37', options: STATION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IReplacementBusOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'General (female)': generalButtons('female', GENERAL_CLIPS),
          'General (male)': generalButtons('male', [...GENERAL_CLIPS, ...MALE_ONLY_CLIPS]),
          'Not permitted on Metro (female)': ruleButtons('female'),
          'Not permitted on Metro (male)': ruleButtons('male'),
        },
      },
    } satisfies CustomButtonTab,
    ticketMachine: {
      name: 'Ticket machine',
      component: CustomButtonPane,
      props: {
        buttons: clipButtons(
          Clips,
          Object.keys(Clips).filter(id => id.startsWith('tvm.')),
        ).map(button => ({ ...button, label: button.label.replace('Ticket machine: ', '') })),
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
