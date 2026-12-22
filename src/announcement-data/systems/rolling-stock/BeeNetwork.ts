import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipLibraryTab, clipOptions, labelledButtons, optionalSentence, sentence } from '../../clipLibrary'
import Clips from './clips/BeeNetwork.json'

interface IStartOfJourneyOptions {
  route: string
  destination: string
}

interface IDepartingStopOptions {
  route: string
  destination: string
  nextStopWording: string
  nextStop: string
}

interface IApproachingStopOptions {
  wording: string
  stop: string
  isTerminus: boolean
  interchange: string
}

const STOP_OPTIONS = clipOptions(Clips, 'stops.').sort((a, b) => a.title.localeCompare(b.title, 'en'))
const ROUTE_OPTIONS = clipOptions(Clips, 'routes.').sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }))

const NEXT_STOP = 'messages.the-next-stop-is'
const APPROACHING = 'messages.we-are-now-approaching'
const DIVERSION = 'messages.diversion-and-next-stop'
const NEXT_STOP_OPTIONS = [
  { title: 'The next stop is …', value: NEXT_STOP },
  { title: 'We are now approaching …', value: APPROACHING },
  { title: 'This bus is on a diversion from its regular route. The next stop will be …', value: DIVERSION },
]

const METROLINK = 'messages.alight-here-for-metrolink-services'
const NATIONAL_RAIL = 'messages.alight-here-for-national-rail-services'
const NATIONAL_RAIL_AND_METROLINK = 'messages.alight-here-for-national-rail-and-metrolink-services'

const INTERCHANGE_OPTIONS = [
  { title: 'None', value: '' },
  { title: 'Alight here for Metrolink services', value: METROLINK },
  { title: 'Alight here for National Rail services', value: NATIONAL_RAIL },
  { title: 'Alight here for National Rail and Metrolink services', value: NATIONAL_RAIL_AND_METROLINK },
]

export default class BeeNetwork extends AnnouncementSystem {
  readonly NAME = 'Bee Network buses'
  readonly ID = 'BEE_NETWORK_BUS_V1'
  readonly FILE_PREFIX = 'Bee Network'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Greater Manchester Bee Network bus announcements using real audio recordings.'

  private async playStartOfJourney({ route, destination }: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles(['messages.this-is-a', `routes.${route}`, 'messages.service-to', `stops.${destination}`], download)
  }

  private async playDepartingStop(options: IDepartingStopOptions, download: boolean = false): Promise<void> {
    const { route, destination, nextStopWording, nextStop } = options

    await this.playAudioFiles(
      ['messages.this-is-a', `routes.${route}`, 'messages.service-to', `stops.${destination}`, sentence(nextStopWording), `stops.${nextStop}`],
      download,
    )
  }

  private async playApproachingStop(options: IApproachingStopOptions, download: boolean = false): Promise<void> {
    const { wording, stop, isTerminus, interchange } = options
    const files: AudioItem[] = [wording, `stops.${stop}`]

    if (isTerminus) files.push('messages.where-this-service-terminates')
    files.push(...optionalSentence(interchange))
    if (isTerminus) {
      files.push(
        sentence('messages.please-make-sure-you-take-all-your-belongings-with-you'),
        sentence('messages.thank-you-for-travelling-on-the-bee-network'),
      )
    }

    await this.playAudioFiles(files, download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { route: '471', destination: 'bury-interchange' },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          { name: '471 to Bolton Interchange', state: { route: '471', destination: 'bolton-interchange' } },
          { name: '471 to Rochdale Interchange', state: { route: '471', destination: 'rochdale-interchange' } },
          { name: '163 to Bury Interchange', state: { route: '163', destination: 'bury-interchange' } },
          { name: '582 to Leigh Bus Station', state: { route: '582', destination: 'leigh-bus-station' } },
        ],
        options: {
          route: { name: 'Route', type: 'select', default: '471', options: ROUTE_OPTIONS },
          destination: { name: 'Terminates at (type to search)', type: 'select', default: 'bury-interchange', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IStartOfJourneyOptions>,
    departingStop: {
      name: 'Departing stop',
      component: CustomAnnouncementPane,
      defaultState: { route: '471', destination: 'bury-interchange', nextStopWording: NEXT_STOP, nextStop: 'abbey-grove' },
      props: {
        playHandler: this.playDepartingStop.bind(this),
        options: {
          route: { name: 'Route', type: 'select', default: '471', options: ROUTE_OPTIONS },
          destination: { name: 'Terminates at (type to search)', type: 'select', default: 'bury-interchange', options: STOP_OPTIONS },
          nextStopWording: { name: 'Next stop wording', type: 'select', default: NEXT_STOP, options: NEXT_STOP_OPTIONS },
          nextStop: { name: 'Next stop (type to search)', type: 'select', default: 'abbey-grove', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStopOptions>,
    approachingStop: {
      name: 'Approaching stop',
      component: CustomAnnouncementPane,
      defaultState: { wording: NEXT_STOP, stop: 'piccadilly-gardens', isTerminus: false, interchange: '' },
      props: {
        playHandler: this.playApproachingStop.bind(this),
        presets: [
          { name: 'Piccadilly Gardens', state: { stop: 'piccadilly-gardens', interchange: METROLINK } },
          { name: 'Royal Bolton Hospital', state: { stop: 'royal-bolton-hospital' } },
          { name: 'Agecroft, on diversion', state: { wording: DIVERSION, stop: 'agecroft' } },
          { name: 'Bury Interchange (terminating)', state: { stop: 'bury-interchange', isTerminus: true, interchange: METROLINK } },
          { name: 'Bolton Interchange (terminating)', state: { stop: 'bolton-interchange', isTerminus: true, interchange: NATIONAL_RAIL } },
          { name: 'Leigh Bus Station (terminating)', state: { stop: 'leigh-bus-station', isTerminus: true } },
        ],
        options: {
          wording: { name: 'Next stop wording', type: 'select', default: NEXT_STOP, options: NEXT_STOP_OPTIONS },
          stop: { name: 'Stop (type to search)', type: 'select', default: 'piccadilly-gardens', options: STOP_OPTIONS },
          isTerminus: { name: 'Final stop for this service', type: 'boolean', default: false },
          interchange: { name: 'Connections', type: 'select', default: '', options: INTERCHANGE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStopOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'On board': labelledButtons({
            'Stop requested': 'messages.stop-requested',
            'Take your belongings with you': 'messages.please-make-sure-you-take-all-your-belongings-with-you',
            'Thank you for travelling on the Bee Network': 'messages.thank-you-for-travelling-on-the-bee-network',
          }),
          'Alight here for…': labelledButtons({
            Metrolink: METROLINK,
            'National Rail': NATIONAL_RAIL,
            'National Rail and Metrolink': NATIONAL_RAIL_AND_METROLINK,
          }),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
