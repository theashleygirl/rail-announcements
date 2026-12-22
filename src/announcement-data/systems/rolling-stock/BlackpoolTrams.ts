import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipLibraryTab, clipOptions, labelledButtons, sentence } from '../../clipLibrary'
import Clips from './clips/BlackpoolTrams.json'

type Voice = 'andy' | 'bryan'

interface IStartOfJourneyOptions {
  voice: Voice
  destination: string
  doorWarning: boolean
}

interface IDepartingStopOptions {
  voice: Voice
  doorWarning: boolean
  destination: string
  nextStop: string
}

interface IApproachingStopOptions {
  voice: Voice
  stop: string
  isTerminus: boolean
}

interface IAtStopOptions {
  stop: string
  isTerminus: boolean
}

const VOICES: { title: string; value: Voice }[] = [
  { title: 'Andy Mitchell', value: 'andy' },
  { title: 'Bryan Lindop', value: 'bryan' },
]

/** Andy recorded every stop, in order from Fleetwood to Starr Gate. Bryan recorded fewer of them. */
const STOP_OPTIONS = clipOptions(Clips, 'andy.stops.').map(stop => ({
  ...stop,
  voice: `bryan.stops.${stop.value}` in Clips ? undefined : 'andy',
}))
const BRYAN_STOP_OPTIONS = STOP_OPTIONS.filter(stop => !stop.voice)

/** Each announcer recorded different wording. */
const WORDING: Record<Voice, { nextStop: string; terminus: string; destination: string; doors: string }> = {
  andy: {
    nextStop: 'andy.messages.next-stop',
    terminus: 'andy.messages.where-this-service-ends',
    destination: 'andy.messages.this-tram-is-for',
    doors: 'andy.messages.mind-the-doors',
  },
  bryan: {
    nextStop: 'bryan.messages.the-next-stop-is',
    terminus: 'bryan.messages.where-this-service-will-terminate',
    destination: 'bryan.messages.this-service-terminates-at',
    doors: 'bryan.messages.stand-clear-of-the-doors-hold-tight-please',
  },
}

export default class BlackpoolTrams extends AnnouncementSystem {
  readonly NAME = 'Blackpool Trams'
  readonly ID = 'BLACKPOOL_TRAMS_V1'
  readonly FILE_PREFIX = 'Blackpool Trams'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Blackpool tram on-board announcements using real audio recordings of Andy Mitchell and Bryan Lindop.'

  readonly voices = VOICES
  readonly BryanStops: string[] = BRYAN_STOP_OPTIONS.map(stop => stop.value)

  private validateStop(voice: Voice, stop: string): boolean {
    if (voice === 'andy' || this.BryanStops.includes(stop)) return true

    alert("Bryan Lindop didn't record this stop. Choose Andy Mitchell to hear it.")
    return false
  }

  private async playStartOfJourney(options: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    const { voice, destination, doorWarning } = options
    if (!this.validateStop(voice, destination)) return

    const wording = WORDING[voice]
    const files: AudioItem[] = [wording.destination, `${voice}.stops.${destination}`]

    if (doorWarning) files.push(sentence(wording.doors))

    await this.playAudioFiles(files, download)
  }

  private async playDepartingStop(options: IDepartingStopOptions, download: boolean = false): Promise<void> {
    const { voice, doorWarning, destination, nextStop } = options
    if (!this.validateStop(voice, destination) || !this.validateStop(voice, nextStop)) return

    const wording = WORDING[voice]

    await this.playAudioFiles(
      [
        ...(doorWarning ? [wording.doors, sentence(wording.destination)] : [wording.destination]),
        `${voice}.stops.${destination}`,
        sentence(wording.nextStop),
        `${voice}.stops.${nextStop}`,
      ],
      download,
    )
  }

  private async playApproachingStop({ voice, stop, isTerminus }: IApproachingStopOptions, download: boolean = false): Promise<void> {
    if (!this.validateStop(voice, stop)) return

    const { nextStop, terminus } = WORDING[voice]
    await this.playAudioFiles([nextStop, `${voice}.stops.${stop}`, ...(isTerminus ? [terminus] : [])], download)
  }

  private async playAtStop({ stop, isTerminus }: IAtStopOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles(
      [
        'bryan.messages.this-is',
        `bryan.stops.${stop}`,
        ...(isTerminus ? [sentence('bryan.messages.this-service-terminates-here'), sentence('bryan.messages.sa1')] : []),
      ],
      download,
    )
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'andy', destination: 'starr-gate', doorWarning: true },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          { name: 'Fleetwood Ferry to Starr Gate', state: { destination: 'starr-gate' } },
          { name: 'Starr Gate to Fleetwood Ferry', state: { destination: 'fleetwood-ferry' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'andy', options: VOICES },
          destination: { name: 'Terminates at', type: 'select', default: 'starr-gate', options: STOP_OPTIONS },
          doorWarning: { name: 'Door warning', type: 'boolean', default: true },
        },
      },
    } satisfies CustomAnnouncementTab<IStartOfJourneyOptions>,
    departingStop: {
      name: 'Departing stop',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'andy', doorWarning: true, destination: 'starr-gate', nextStop: 'tower' },
      props: {
        playHandler: this.playDepartingStop.bind(this),
        presets: [
          { name: 'North Pier, for Starr Gate', state: { nextStop: 'tower' } },
          { name: 'Tower, for Fleetwood Ferry', state: { destination: 'fleetwood-ferry', nextStop: 'north-pier' } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'andy', options: VOICES },
          doorWarning: { name: 'Door warning', type: 'boolean', default: true },
          destination: { name: 'Terminates at', type: 'select', default: 'starr-gate', options: STOP_OPTIONS },
          nextStop: { name: 'Next stop', type: 'select', default: 'tower', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStopOptions>,
    approachingStop: {
      name: 'Approaching stop',
      component: CustomAnnouncementPane,
      defaultState: { voice: 'andy', stop: 'north-pier', isTerminus: false },
      props: {
        playHandler: this.playApproachingStop.bind(this),
        presets: [
          { name: 'Tower', state: { stop: 'tower' } },
          { name: 'Pleasure Beach', state: { stop: 'pleasure-beach' } },
          { name: 'Starr Gate (terminating)', state: { stop: 'starr-gate', isTerminus: true } },
          { name: 'Fleetwood Ferry (terminating)', state: { stop: 'fleetwood-ferry', isTerminus: true } },
        ],
        options: {
          voice: { name: 'Voice', type: 'select', default: 'andy', options: VOICES },
          stop: { name: 'Stop', type: 'select', default: 'north-pier', options: STOP_OPTIONS },
          isTerminus: { name: 'Final stop for this service', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStopOptions>,
    atStop: {
      name: 'At stop',
      voice: 'bryan',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'north-pier', isTerminus: false },
      props: {
        playHandler: this.playAtStop.bind(this),
        presets: [
          { name: 'North Pier', state: { stop: 'north-pier' } },
          { name: 'Tower', state: { stop: 'tower' } },
          { name: 'Starr Gate (terminating)', state: { stop: 'starr-gate', isTerminus: true } },
          { name: 'Fleetwood Ferry (terminating)', state: { stop: 'fleetwood-ferry', isTerminus: true } },
        ],
        options: {
          stop: { name: 'This stop', type: 'select', default: 'north-pier', options: BRYAN_STOP_OPTIONS },
          isTerminus: { name: 'Final stop for this service', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStopOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'Doors & safety': [
            ...labelledButtons(
              {
                'Mind the doors': 'andy.messages.mind-the-doors',
                'Hold tight, press the stop button to exit': 'andy.messages.hold-tight-and-press-the-stop-button-if-you-wish-to-exit-the-tram',
              },
              'andy',
            ),
            ...labelledButtons({ 'Stand clear of the doors, hold tight': 'bryan.messages.stand-clear-of-the-doors-hold-tight-please' }, 'bryan'),
          ],
          'End of journey': labelledButtons(
            {
              'This service terminates here': 'bryan.messages.this-service-terminates-here',
              'Take your belongings with you': 'bryan.messages.sa1',
            },
            'bryan',
          ),
          Disruption: labelledButtons(
            {
              'Not in service': 'bryan.messages.sa2',
              'Terminating here, unforeseen circumstances': 'bryan.messages.sa3',
            },
            'bryan',
          ),
          Sounds: labelledButtons({
            Gong: 'bryan.messages.gong',
            Ding: 'bryan.messages.tf3',
            Alarm: 'bryan.messages.tf1',
            'Ring alarm': 'bryan.messages.tf2',
            'Rescue call': 'bryan.messages.tf4',
            'Call end': 'bryan.messages.tf5',
            'Line test': 'bryan.messages.linetest',
          }),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips, id => id.split('.')[0]),
  }
}
