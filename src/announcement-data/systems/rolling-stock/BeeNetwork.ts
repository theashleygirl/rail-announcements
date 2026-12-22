import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipButtons, clipLibraryTab, clipOptions, sentence } from '../../clipLibrary'
import Clips from './clips/BeeNetwork.json'

interface INextStopOptions {
  stop: string
  isDiverted: boolean
  isTerminus: boolean
  interchange: string
}

interface IServiceOptions {
  route: string
  destination: string
}

const STOP_OPTIONS = clipOptions(Clips, 'stops.').sort((a, b) => a.title.localeCompare(b.title, 'en'))
const ROUTE_OPTIONS = clipOptions(Clips, 'routes.').sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }))

const INTERCHANGE_OPTIONS = [
  { title: 'None', value: '' },
  { title: 'Metrolink', value: 'messages.alight-here-for-metrolink-services' },
  { title: 'National Rail', value: 'messages.alight-here-for-national-rail-services' },
  { title: 'National Rail and Metrolink', value: 'messages.alight-here-for-national-rail-and-metrolink-services' },
]

export default class BeeNetwork extends AnnouncementSystem {
  readonly NAME = 'Bee Network buses'
  readonly ID = 'BEE_NETWORK_BUS_V1'
  readonly FILE_PREFIX = 'Bee Network'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Greater Manchester Bee Network bus announcements using real audio recordings.'

  private async playNextStop({ stop, isDiverted, isTerminus, interchange }: INextStopOptions, download: boolean = false): Promise<void> {
    const files: AudioItem[] = [isDiverted ? 'messages.diversion-and-next-stop' : 'messages.the-next-stop-is', `stops.${stop}`]

    if (isTerminus) files.push('messages.where-this-service-terminates')
    if (interchange) files.push(sentence(interchange))
    if (isTerminus) {
      files.push(
        sentence('messages.please-make-sure-you-take-all-your-belongings-with-you'),
        sentence('messages.thank-you-for-travelling-on-the-bee-network'),
      )
    }

    await this.playAudioFiles(files, download)
  }

  private async playService({ route, destination }: IServiceOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles(['messages.this-is-a', `routes.${route}`, 'messages.service-to', `stops.${destination}`], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    nextStop: {
      name: 'Next stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'piccadilly-gardens', isDiverted: false, isTerminus: false, interchange: '' },
      props: {
        playHandler: this.playNextStop.bind(this),
        presets: [
          {
            name: 'Bury Interchange (terminus)',
            state: { stop: 'bury-interchange', isTerminus: true, interchange: 'messages.alight-here-for-metrolink-services' },
          },
          { name: 'Leigh Bus Station (terminus)', state: { stop: 'leigh-bus-station', isTerminus: true } },
          { name: 'Diverted, next stop Agecroft', state: { stop: 'agecroft', isDiverted: true } },
        ],
        options: {
          stop: { name: 'Next stop (type to search)', type: 'select', default: 'piccadilly-gardens', options: STOP_OPTIONS },
          isDiverted: { name: 'On diversion?', type: 'boolean', default: false },
          isTerminus: { name: 'Terminates here?', type: 'boolean', default: false },
          interchange: { name: 'Alight here for', type: 'select', default: '', options: INTERCHANGE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<INextStopOptions>,
    service: {
      name: 'Route and destination',
      component: CustomAnnouncementPane,
      defaultState: { route: '471', destination: 'bury-interchange' },
      props: {
        playHandler: this.playService.bind(this),
        options: {
          route: { name: 'Route', type: 'select', default: '471', options: ROUTE_OPTIONS },
          destination: { name: 'Destination (type to search)', type: 'select', default: 'bury-interchange', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IServiceOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttons: clipButtons(Clips, [
          'messages.stop-requested',
          'messages.alight-here-for-metrolink-services',
          'messages.alight-here-for-national-rail-services',
          'messages.alight-here-for-national-rail-and-metrolink-services',
          'messages.please-make-sure-you-take-all-your-belongings-with-you',
          'messages.thank-you-for-travelling-on-the-bee-network',
        ]),
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
