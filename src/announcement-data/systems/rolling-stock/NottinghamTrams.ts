import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipLibraryTab, clipOptions, labelledButtons, sentence } from '../../clipLibrary'
import Clips from './clips/NottinghamTrams.json'

type Announcer = 'claire' | 'robert'

/** The folders of whole "the next stop is …" announcements. */
type NextStopWording = 'next-stop' | 'next-stop-for' | 'next-stop-last'

interface IStartOfJourneyOptions {
  announcer: Announcer
  destination: string
}

interface IDepartingStopOptions {
  announcer: Announcer
  destination: string
  wording: NextStopWording
  nextStop: string
}

interface IApproachingStopOptions {
  announcer: Announcer
  wording: NextStopWording
  stop: string
}

interface IAtStopOptions {
  announcer: Announcer
  stop: string
  destination: string
}

const ANNOUNCER_OPTIONS: { title: string; value: Announcer }[] = [
  { title: 'Claire', value: 'claire' },
  { title: 'Robert', value: 'robert' },
]

const NEXT_STOP_OPTIONS: { title: string; value: NextStopWording }[] = [
  { title: 'The next stop is …', value: 'next-stop' },
  { title: 'The next stop is …, for … (connections and attractions)', value: 'next-stop-for' },
  { title: 'The next stop is …, which is the last stop', value: 'next-stop-last' },
]

const STOP_OPTIONS = clipOptions(Clips, 'claire.this-tram-is-for.')
  .map(({ title, value }) => ({ value, title: titleCase(title.replace('This tram is for ', '')) }))
  .sort((a, b) => a.title.localeCompare(b.title, 'en'))

function titleCase(name: string): string {
  return name.replace(/\b(?!of\b|'?s\b)[a-z]/g, letter => letter.toUpperCase()).replace('Ng2', 'NG2')
}

export default class NottinghamTrams extends AnnouncementSystem {
  readonly NAME = 'Nottingham Trams'
  readonly ID = 'NOTTINGHAM_TRAMS_V1'
  readonly FILE_PREFIX = 'Nottingham Trams'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Nottingham Express Transit tram announcements using real audio recordings.'

  readonly ClipIds: string[] = Object.keys(Clips)

  /** Every sentence is one whole recording. Only some stops were recorded as the last stop, or with their connections. */
  private async playSentences(clips: string[], download: boolean): Promise<void> {
    if (!clips.every(clip => this.ClipIds.includes(clip))) {
      alert("This announcer didn't record this wording for this stop. Try another next stop wording.")
      return
    }

    const [first, ...rest] = clips
    await this.playAudioFiles([first, ...rest.map(sentence)], download)
  }

  private async playStartOfJourney({ announcer, destination }: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    await this.playSentences([`${announcer}.this-tram-is-for.${destination}`], download)
  }

  private async playDepartingStop(options: IDepartingStopOptions, download: boolean = false): Promise<void> {
    const { announcer, destination, wording, nextStop } = options

    await this.playSentences([`${announcer}.this-tram-is-for.${destination}`, `${announcer}.${wording}.${nextStop}`], download)
  }

  private async playApproachingStop({ announcer, wording, stop }: IApproachingStopOptions, download: boolean = false): Promise<void> {
    await this.playSentences([`${announcer}.${wording}.${stop}`], download)
  }

  private async playAtStop({ announcer, stop, destination }: IAtStopOptions, download: boolean = false): Promise<void> {
    await this.playSentences([`${announcer}.this-is.${stop}`, `${announcer}.this-tram-is-for.${destination}`], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { announcer: 'claire', destination: 'toton-lane' },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          { name: 'Hucknall to Toton Lane', state: { destination: 'toton-lane' } },
          { name: 'Toton Lane to Hucknall', state: { destination: 'hucknall' } },
          { name: 'Phoenix Park to Clifton South', state: { destination: 'clifton-south' } },
          { name: 'Clifton South to Phoenix Park', state: { destination: 'phoenix-park' } },
        ],
        options: {
          announcer: { name: 'Announcer', type: 'select', default: 'claire', options: ANNOUNCER_OPTIONS },
          destination: { name: 'Terminates at', type: 'select', default: 'toton-lane', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IStartOfJourneyOptions>,
    departingStop: {
      name: 'Departing stop',
      component: CustomAnnouncementPane,
      defaultState: { announcer: 'claire', destination: 'toton-lane', wording: 'next-stop', nextStop: 'butlers-hill' },
      props: {
        playHandler: this.playDepartingStop.bind(this),
        presets: [
          { name: 'Hucknall, for Toton Lane', state: { destination: 'toton-lane', nextStop: 'butlers-hill' } },
          { name: 'Toton Lane, for Hucknall', state: { destination: 'hucknall', nextStop: 'inham-road' } },
          { name: 'Phoenix Park, for Clifton South', state: { destination: 'clifton-south', nextStop: 'cinderhill' } },
          {
            name: 'Royal Centre, for Clifton South',
            state: { destination: 'clifton-south', wording: 'next-stop-for', nextStop: 'old-market-square' },
          },
        ],
        options: {
          announcer: { name: 'Announcer', type: 'select', default: 'claire', options: ANNOUNCER_OPTIONS },
          destination: { name: 'Terminates at', type: 'select', default: 'toton-lane', options: STOP_OPTIONS },
          wording: { name: 'Next stop wording', type: 'select', default: 'next-stop', options: NEXT_STOP_OPTIONS },
          nextStop: { name: 'Next stop', type: 'select', default: 'butlers-hill', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStopOptions>,
    approachingStop: {
      name: 'Approaching stop',
      component: CustomAnnouncementPane,
      defaultState: { announcer: 'claire', wording: 'next-stop', stop: 'old-market-square' },
      props: {
        playHandler: this.playApproachingStop.bind(this),
        presets: [
          { name: 'Old Market Square', state: { wording: 'next-stop-for', stop: 'old-market-square' } },
          { name: 'Nottingham Station', state: { stop: 'nottingham-station' } },
          { name: 'Royal Centre', state: { wording: 'next-stop-for', stop: 'royal-centre' } },
          { name: 'Hucknall (terminating)', state: { wording: 'next-stop-last', stop: 'hucknall' } },
          { name: 'Toton Lane (terminating)', state: { wording: 'next-stop-last', stop: 'toton-lane' } },
          { name: 'Clifton South (terminating)', state: { wording: 'next-stop-last', stop: 'clifton-south' } },
          { name: 'Phoenix Park (terminating)', state: { wording: 'next-stop-last', stop: 'phoenix-park' } },
        ],
        options: {
          announcer: { name: 'Announcer', type: 'select', default: 'claire', options: ANNOUNCER_OPTIONS },
          wording: { name: 'Next stop wording', type: 'select', default: 'next-stop', options: NEXT_STOP_OPTIONS },
          stop: { name: 'Stop', type: 'select', default: 'old-market-square', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStopOptions>,
    atStop: {
      name: 'At stop',
      component: CustomAnnouncementPane,
      defaultState: { announcer: 'claire', stop: 'old-market-square', destination: 'toton-lane' },
      props: {
        playHandler: this.playAtStop.bind(this),
        presets: [
          { name: 'Old Market Square, for Toton Lane', state: { stop: 'old-market-square', destination: 'toton-lane' } },
          { name: 'Old Market Square, for Hucknall', state: { stop: 'old-market-square', destination: 'hucknall' } },
          { name: 'Nottingham Station, for Clifton South', state: { stop: 'nottingham-station', destination: 'clifton-south' } },
          { name: 'Nottingham Station, for Phoenix Park', state: { stop: 'nottingham-station', destination: 'phoenix-park' } },
        ],
        options: {
          announcer: { name: 'Announcer', type: 'select', default: 'claire', options: ANNOUNCER_OPTIONS },
          stop: { name: 'This stop', type: 'select', default: 'old-market-square', options: STOP_OPTIONS },
          destination: { name: 'Terminates at', type: 'select', default: 'toton-lane', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStopOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          Tickets: labelledButtons({
            'Buy a ticket or validate your smart card (Claire)': 'claire.messages.please-ensure-you-have-purchased-a-ticket-or-validated-your',
            'Buy a ticket or scan your smart card (Claire)': 'claire.messages.please-ensure-you-purchase-a-ticket-or-scan-your-smart-card',
            'Buy a ticket or scan your smart card (Robert)': 'robert.messages.please-ensure-you-purchase-a-ticket-or-scan-your-smart-card',
          }),
          'Nottingham Station (Wendy)': labelledButtons({
            'The next stop is Nottingham Station': 'wendy.next-stop.nottingham-station',
            'The next stop is Nottingham Station, the last stop': 'wendy.next-stop-last.nottingham-station',
            'This is Nottingham Station': 'wendy.this-is.nottingham-station',
            'Nottingham Station, for the railway station': 'wendy.this-is-for.nottingham-station',
            'This tram is for Nottingham Station': 'wendy.this-tram-is-for.nottingham-station',
          }),
          'Alternate recordings (Robert)': labelledButtons({
            'The next stop is Bulwell, with connections': 'robert.next-stop-for.bulwell-re-record',
            'The next stop is Hucknall, with connections': 'robert.next-stop-for.hucknall-re-record',
          }),
          'Covid-19 (Luke)': labelledButtons({
            'Tram too busy, wait for the next one': 'luke.busy-tram',
            'Keep your distance': 'luke.distance',
            'Face coverings': 'luke.face-coverings',
          }),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
