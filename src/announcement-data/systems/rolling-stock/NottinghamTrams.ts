import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipButtons, clipLibraryTab, clipOptions } from '../../clipLibrary'
import Clips from './clips/NottinghamTrams.json'

type Announcer = 'claire' | 'robert'
type Phrase = 'next-stop' | 'next-stop-last' | 'this-is' | 'this-tram-is-for'

interface IStopOptions {
  announcer: Announcer
  phrase: Phrase
  stop: string
}

const ANNOUNCER_OPTIONS: { title: string; value: Announcer }[] = [
  { title: 'Claire', value: 'claire' },
  { title: 'Robert', value: 'robert' },
]

const PHRASE_OPTIONS: { title: string; value: Phrase }[] = [
  { title: 'The next stop is …', value: 'next-stop' },
  { title: 'The next stop is …, which is the last stop', value: 'next-stop-last' },
  { title: 'This is …', value: 'this-is' },
  { title: 'This tram is for …', value: 'this-tram-is-for' },
]

const STOP_OPTIONS = clipOptions(Clips, 'claire.this-tram-is-for.')
  .map(({ title, value }) => ({ value, title: titleCase(title.replace('This tram is for ', '')) }))
  .sort((a, b) => a.title.localeCompare(b.title, 'en'))

function titleCase(name: string): string {
  return name.replace(/\b(?!of\b|'?s\b)[a-z]/g, letter => letter.toUpperCase()).replace('Ng2', 'NG2')
}

/** Every recording in one of an announcer's folders, such as the longer "next stop" announcements. */
function buttonsUnder(...prefixes: string[]) {
  return clipButtons(
    Clips,
    Object.keys(Clips).filter(id => prefixes.some(prefix => id.startsWith(prefix))),
  )
}

export default class NottinghamTrams extends AnnouncementSystem {
  readonly NAME = 'Nottingham Trams'
  readonly ID = 'NOTTINGHAM_TRAMS_V1'
  readonly FILE_PREFIX = 'Nottingham Trams'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Nottingham Express Transit tram announcements using real audio recordings.'

  readonly ClipIds: string[] = Object.keys(Clips)

  /** Every announcement is one whole recording, and only some stops were recorded as the last stop. */
  private async playStop({ announcer, phrase, stop }: IStopOptions, download: boolean = false): Promise<void> {
    const clip = `${announcer}.${phrase}.${stop}`

    if (!this.ClipIds.includes(clip)) {
      alert("This announcer didn't record this stop as the last stop.")
      return
    }

    await this.playAudioFiles([clip], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    stops: {
      name: 'Stops',
      component: CustomAnnouncementPane,
      defaultState: { announcer: 'claire', phrase: 'next-stop', stop: 'old-market-square' },
      props: {
        playHandler: this.playStop.bind(this),
        presets: [
          { name: 'This tram is for Toton Lane', state: { phrase: 'this-tram-is-for', stop: 'toton-lane' } },
          { name: 'This tram is for Clifton South', state: { phrase: 'this-tram-is-for', stop: 'clifton-south' } },
          { name: 'Hucknall, the last stop', state: { phrase: 'next-stop-last', stop: 'hucknall' } },
        ],
        options: {
          announcer: { name: 'Announcer', type: 'select', default: 'claire', options: ANNOUNCER_OPTIONS },
          phrase: { name: 'Announcement', type: 'select', default: 'next-stop', options: PHRASE_OPTIONS },
          stop: { name: 'Stop', type: 'select', default: 'old-market-square', options: STOP_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IStopOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          Claire: buttonsUnder('claire.next-stop-for.', 'claire.messages.'),
          Robert: buttonsUnder('robert.next-stop-for.', 'robert.messages.'),
          Wendy: buttonsUnder('wendy.'),
          'Luke (Covid-19)': buttonsUnder('luke.'),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
