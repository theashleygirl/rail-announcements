import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipButtons, clipLibraryTab, clipOptions, sentence } from '../../clipLibrary'
import Clips from './clips/BlackpoolTrams.json'

type Announcer = 'andy' | 'bryan'

interface INextStopOptions {
  announcer: Announcer
  stop: string
  isTerminus: boolean
}

interface IDestinationOptions {
  announcer: Announcer
  destination: string
}

interface IAtStopOptions {
  stop: string
  isTerminus: boolean
}

const ANNOUNCER_OPTIONS: { title: string; value: Announcer }[] = [
  { title: 'Andy Mitchell', value: 'andy' },
  { title: 'Bryan Lindop', value: 'bryan' },
]

/** Andy recorded every stop, in order from Fleetwood to Starr Gate. Bryan recorded fewer of them. */
const STOP_OPTIONS = clipOptions(Clips, 'andy.stops.')
const BRYAN_STOP_OPTIONS = STOP_OPTIONS.filter(stop => `bryan.stops.${stop.value}` in Clips)

/** Each announcer recorded different wording. */
const WORDING: Record<Announcer, { nextStop: string; terminus: string; destination: string; doors: string }> = {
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

  readonly BryanStops: string[] = BRYAN_STOP_OPTIONS.map(stop => stop.value)

  private validateStop(announcer: Announcer, stop: string): boolean {
    if (announcer === 'andy' || this.BryanStops.includes(stop)) return true

    alert("Bryan Lindop didn't record this stop. Choose Andy Mitchell to hear it.")
    return false
  }

  private async playNextStop({ announcer, stop, isTerminus }: INextStopOptions, download: boolean = false): Promise<void> {
    if (!this.validateStop(announcer, stop)) return

    const { nextStop, terminus } = WORDING[announcer]
    await this.playAudioFiles([nextStop, `${announcer}.stops.${stop}`, ...(isTerminus ? [terminus] : [])], download)
  }

  private async playDestination({ announcer, destination }: IDestinationOptions, download: boolean = false): Promise<void> {
    if (!this.validateStop(announcer, destination)) return

    const wording = WORDING[announcer]
    await this.playAudioFiles([wording.destination, `${announcer}.stops.${destination}`, sentence(wording.doors)], download)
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
    nextStop: {
      name: 'Next stop',
      component: CustomAnnouncementPane,
      defaultState: { announcer: 'andy', stop: 'north-pier', isTerminus: false },
      props: {
        playHandler: this.playNextStop.bind(this),
        presets: [
          { name: 'Tower (Andy)', state: { announcer: 'andy', stop: 'tower' } },
          { name: 'Tower (Bryan)', state: { announcer: 'bryan', stop: 'tower' } },
          { name: 'Starr Gate, terminus (Andy)', state: { announcer: 'andy', stop: 'starr-gate', isTerminus: true } },
          { name: 'Fleetwood Ferry, terminus (Bryan)', state: { announcer: 'bryan', stop: 'fleetwood-ferry', isTerminus: true } },
        ],
        options: {
          announcer: { name: 'Announcer', type: 'select', default: 'andy', options: ANNOUNCER_OPTIONS },
          stop: { name: 'Next stop', type: 'select', default: 'north-pier', options: STOP_OPTIONS },
          isTerminus: { name: 'Terminates here?', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<INextStopOptions>,
    destination: {
      name: 'Destination',
      component: CustomAnnouncementPane,
      defaultState: { announcer: 'andy', destination: 'starr-gate' },
      props: {
        playHandler: this.playDestination.bind(this),
        options: {
          announcer: { name: 'Announcer', type: 'select', default: 'andy', options: ANNOUNCER_OPTIONS },
          destination: { name: 'Destination', type: 'select', default: 'starr-gate', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDestinationOptions>,
    atStop: {
      name: 'At a stop (Bryan)',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'north-pier', isTerminus: false },
      props: {
        playHandler: this.playAtStop.bind(this),
        options: {
          stop: { name: 'Stop', type: 'select', default: 'north-pier', options: BRYAN_STOP_OPTIONS },
          isTerminus: { name: 'Terminates here?', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStopOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'Andy Mitchell': clipButtons(Clips, [
            'andy.messages.hold-tight-and-press-the-stop-button-if-you-wish-to-exit-the-tram',
            'andy.messages.mind-the-doors',
          ]),
          'Bryan Lindop': clipButtons(Clips, [
            'bryan.messages.stand-clear-of-the-doors-hold-tight-please',
            'bryan.messages.sa1',
            'bryan.messages.sa2',
            'bryan.messages.sa3',
          ]),
          Sounds: [
            { label: 'Gong', files: ['bryan.messages.gong'] },
            { label: 'Alarm', files: ['bryan.messages.tf1'] },
            { label: 'Ring alarm', files: ['bryan.messages.tf2'] },
            { label: 'Ding', files: ['bryan.messages.tf3'] },
            { label: 'Rescue call', files: ['bryan.messages.tf4'] },
            { label: 'Call end', files: ['bryan.messages.tf5'] },
            { label: 'Line test', files: ['bryan.messages.linetest'] },
          ],
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
