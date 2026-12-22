import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, {
  AnyCustomAnnouncementTab,
  AudioItem,
  CustomAnnouncementButton,
  CustomAnnouncementTab,
  CustomButtonTab,
} from '../../AnnouncementSystem'
import { ClipTable, clipButtons, clipLibraryTab, clipOptions } from '../../clipLibrary'
import ClipsJson from './clips/Metrolink.json'

const Clips: ClipTable = ClipsJson

interface INextStopOptions {
  stop: string
  note: string
}

interface IServiceOptions {
  destination: string
  via: string
}

interface ITerminusOptions {
  stop: string
}

/**
 * The M5000 clips are named by what they say and a three-letter stop code: `BRY` is "the next stop will be Bury", `DBRY` "this is a service
 * to Bury", `VBRY` the same "via Victoria", and `TBRY` "this is Bury, where this service terminates".
 */
const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, 'en')
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const M5000_CLIPS = clipOptions(Clips, 'm5000.')

const STOP_OPTIONS = M5000_CLIPS.filter(clip => /^[A-Z]{3}$/.test(clip.value))
  .map(({ title, value }) => ({ value, title: title.replace('The next stop will be ', '') }))
  .sort(byTitle)

const DESTINATION_OPTIONS = M5000_CLIPS.filter(clip => /^D[A-Z]{3}$/.test(clip.value))
  .map(({ title, value }) => ({ value: value.slice(1), title: title.replace(/^This is (a )?service to /, '') }))
  .sort(byTitle)

/** The source's `TSHL` (Shudehill) is a copy of the East Didsbury recording, so Shudehill isn't offered. */
const TERMINUS_OPTIONS = M5000_CLIPS.filter(clip => /^T[A-Z]{3}$/.test(clip.value) && !['TERM', 'TSHL'].includes(clip.value))
  .map(({ title, value }) => ({ value: value.slice(1), title: title.replace(/^This is (.*) where this service terminates$/, '$1') }))
  .sort(byTitle)

const VIA_OPTIONS = [
  { title: 'None', value: '' },
  { title: 'Exchange Square', value: 'E' },
  { title: 'Market Street', value: 'H' },
  { title: 'MediaCityUK', value: 'M' },
  { title: 'Oldham', value: 'O' },
  { title: 'Piccadilly', value: 'P' },
  { title: 'Shudehill', value: 'S' },
  { title: 'Victoria', value: 'V' },
  { title: 'Woodlands Road', value: 'W' },
]

const NOTE_OPTIONS = [
  { title: 'None', value: '' },
  ...M5000_CLIPS.filter(clip => clip.value === 'TERM' || (clip.value.startsWith('CN') && clip.value.length > 3)),
]

const T68_ROUTES: [title: string, prefix: string][] = [
  ['Altrincham to Bury', 'AB'],
  ['Altrincham to Piccadilly', 'AP'],
  ['Bury to Altrincham', 'BA'],
  ['Bury to Piccadilly', 'BP'],
  ['Eccles to Piccadilly', 'EP'],
  ['Piccadilly to Altrincham', 'PA'],
  ['Piccadilly to Bury', 'PB'],
  ['Piccadilly to Eccles', 'PE'],
]

/** The T68 clips are whole announcements. The section names the service, so its buttons leave that part out. */
function t68Buttons(prefix: string): CustomAnnouncementButton[] {
  return Object.keys(Clips)
    .filter(id => id.startsWith(`t68.${prefix}_`))
    .map(id => ({ label: capitalise(Clips[id].replace(/^This is an? \w+ service /, '')), files: [id] }))
}

export default class Metrolink extends AnnouncementSystem {
  readonly NAME = 'Manchester Metrolink'
  readonly ID = 'MANCHESTER_METROLINK_V1'
  readonly FILE_PREFIX = 'Metrolink'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Manchester Metrolink M5000, T68 and tram stop announcements using real audio recordings.'

  readonly ClipIds: string[] = Object.keys(Clips)

  private async playNextStop({ stop, note }: INextStopOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles([`m5000.${stop}`, ...(note ? [`m5000.${note}`] : [])], download)
  }

  /** Common routes were recorded whole. The rest join the plain destination and the "via" recordings. */
  private async playService({ destination, via }: IServiceOptions, download: boolean = false): Promise<void> {
    const whole = `m5000.${via || 'D'}${destination}`
    const files: AudioItem[] = this.ClipIds.includes(whole) ? [whole] : [`m5000.D${destination}`, `m5000.${via}VIA`]

    await this.playAudioFiles(files, download)
  }

  private async playTerminus({ stop }: ITerminusOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles([`m5000.T${stop}`], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    nextStop: {
      name: 'M5000 next stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'SPS', note: '' },
      props: {
        playHandler: this.playNextStop.bind(this),
        presets: [
          { name: 'Cornbrook, change for Altrincham and Eccles', state: { stop: 'CNK', note: 'CN01' } },
          { name: 'Bury, where this service terminates', state: { stop: 'BRY', note: 'TERM' } },
        ],
        options: {
          stop: { name: 'Next stop', type: 'select', default: 'SPS', options: STOP_OPTIONS },
          note: { name: 'Followed by', type: 'select', default: '', options: NOTE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<INextStopOptions>,
    service: {
      name: 'M5000 destination',
      component: CustomAnnouncementPane,
      defaultState: { destination: 'BRY', via: '' },
      props: {
        playHandler: this.playService.bind(this),
        presets: [
          { name: 'Manchester Airport via Market Street', state: { destination: 'AIR', via: 'H' } },
          { name: 'Rochdale via Oldham', state: { destination: 'RTC', via: 'O' } },
        ],
        options: {
          destination: { name: 'Destination', type: 'select', default: 'BRY', options: DESTINATION_OPTIONS },
          via: { name: 'Via', type: 'select', default: '', options: VIA_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IServiceOptions>,
    terminus: {
      name: 'M5000 terminus',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'BRY' },
      props: {
        playHandler: this.playTerminus.bind(this),
        options: {
          stop: { name: 'This service terminates at', type: 'select', default: 'BRY', options: TERMINUS_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<ITerminusOptions>,
    t68: {
      name: 'T68',
      component: CustomButtonPane,
      props: { buttonSections: Object.fromEntries(T68_ROUTES.map(([title, prefix]) => [title, t68Buttons(prefix)])) },
    } satisfies CustomButtonTab,
    announcements: {
      name: 'Stops and specials',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'At the tram stop': [
            { label: 'Icy surfaces', files: ['station.adverse-weather-surfaces-icy'] },
            { label: 'Slippery surfaces', files: ['station.adverse-weather-surfaces-slippery'] },
            { label: 'Hot weather', files: ['station.hot-weather-carry-water-if-feel-unwell'] },
            { label: 'Offer your seat (blue badge)', files: ['station.blue-badge-offer-seat-where-possible'] },
            { label: 'Offer your seat', files: ['station.harder-to-stand-offer-seat'] },
            { label: 'Offer your seat (longer)', files: ['station.harder-to-stand-offer-seat-appreciated'] },
            { label: 'Offer your seat (longer, alternate)', files: ['station.harder-to-stand-offer-seat-appreciated-01'] },
            { label: 'Touch in and touch out', files: ['station.contactless-smartcard-touch-in-touch-out'] },
            { label: 'Pay as you go with contactless', files: ['station.did-you-know-pay-as-you-go-with-contactless'] },
            { label: 'Smart readers not accepting cards', files: ['station.smart-readers-not-accepting'] },
            { label: 'Smart readers not accepting contactless', files: ['station.smart-readers-not-accepting-contactless'] },
            { label: 'Fare evasion', files: ['station.metrolink-take-fare-evasion-seriously'] },
            { label: 'For Bury, change in the city centre', files: ['station.for-bury-change-in-city-centre'] },
            { label: 'Keep belongings with you', files: ['station.keep-posessions-with-you-report-suspicions'] },
            { label: 'Keep belongings with you (alternate)', files: ['station.keep-posessions-with-you-report-suspicions-01'] },
            { label: 'See it, say it, sorted', files: ['station.see-it-say-it-sorted'] },
            { label: 'Security announcement', files: ['station.security-annoucement'] },
            { label: 'No smoking', files: ['station.smoking-is-not-permitted'] },
            { label: 'Lift out of service', files: ['station.lift-out-of-service'] },
            { label: 'Lift out of service (alternate)', files: ['station.lift-out-of-service-mp3'] },
            { label: 'Line closed for the night', files: ['station.line-closed-no-further-services'] },
          ],
          'Manchester City specials': clipButtons(Clips, [
            'm5000.BD_PIK',
            'm5000.BD_NIM',
            'm5000.BD_HTH',
            'm5000.BD_ECM',
            'm5000.DB_PIK',
            'm5000.DB_NIM',
            'm5000.DB_HTH',
            'm5000.DB_ECM',
          ]),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
