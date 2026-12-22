import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, {
  AnyCustomAnnouncementTab,
  AudioItem,
  CustomAnnouncementButton,
  CustomAnnouncementTab,
  CustomButtonTab,
} from '../../AnnouncementSystem'
import { ClipTable, clipLibraryTab, clipOptions, labelledButtons, sentence } from '../../clipLibrary'
import ClipsJson from './clips/Metrolink.json'

const Clips: ClipTable = ClipsJson

interface IStartOfJourneyOptions {
  destination: string
  via: string
}

interface IDepartingStopOptions {
  destination: string
  via: string
  nextStop: string
  note: string
}

interface IApproachingStopOptions {
  stop: string
  note: string
}

interface IAtStopOptions {
  stop: string
}

/**
 * The M5000 clips are named by what they say and a three-letter stop code: `BRY` is "the next stop will be Bury", `DBRY` "this is a service
 * to Bury", `VBRY` the same "via Victoria", and `TBRY` "this is Bury, where this service terminates".
 */
const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, 'en')

const M5000_CLIPS = clipOptions(Clips, 'm5000.')

const STOP_OPTIONS = M5000_CLIPS.filter(clip => /^[A-Z]{3}$/.test(clip.value))
  .map(({ title, value }) => ({ value, title: title.replace('The next stop will be ', '') }))
  .sort(byTitle)

const DESTINATION_OPTIONS = M5000_CLIPS.filter(clip => /^D[A-Z]{3}$/.test(clip.value))
  .map(({ title, value }) => ({ value: value.slice(1), title: title.replace(/^This is (a )?service to /, '') }))
  .sort(byTitle)

/** The source's `TSHL` (Shudehill) is a copy of the East Didsbury recording, so Shudehill isn't offered. */
const TERMINUS_OPTIONS = M5000_CLIPS.filter(clip => /^T[A-Z]{3}$/.test(clip.value) && !['TERM', 'TSHL'].includes(clip.value))
  .map(({ title, value }) => ({ value: value.slice(1), title: title.replace(/^This is (.*), where this service terminates$/, '$1') }))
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

const TERMINATES = 'TERM'

/** "This service will not stop at …". Every other note carries on the sentence before it: "… where passengers should change for …". */
const NOT_STOPPING = ['CN20', 'CN21', 'CN22', 'CN23']

const NOTE_OPTIONS = [
  { title: 'None', value: '' },
  ...M5000_CLIPS.filter(clip => clip.value === TERMINATES || (clip.value.startsWith('CN') && clip.value.length > 3)).map(clip => ({
    ...clip,
    title: NOT_STOPPING.includes(clip.value) ? clip.title : `… ${clip.title.replace(/^Where/, 'where')}`,
  })),
]

function noteClips(note: string): AudioItem[] {
  if (!note) return []
  return [NOT_STOPPING.includes(note) ? sentence(`m5000.${note}`) : `m5000.${note}`]
}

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

/**
 * The T68 clips are whole announcements. The section names the service, so its buttons leave that part out, and the full stop of what is then
 * a single sentence.
 */
function t68Buttons(prefix: string): CustomAnnouncementButton[] {
  return Object.keys(Clips)
    .filter(id => id.startsWith(`t68.${prefix}_`))
    .map(id => ({ label: Clips[id].replace(/^This is an? \w+ service\. /, '').replace(/^([^.]*)\.$/, '$1'), files: [id] }))
}

export default class Metrolink extends AnnouncementSystem {
  readonly NAME = 'Manchester Metrolink'
  readonly ID = 'MANCHESTER_METROLINK_V1'
  readonly FILE_PREFIX = 'Metrolink'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Manchester Metrolink M5000, T68 and tram stop announcements using real audio recordings.'

  readonly ClipIds: string[] = Object.keys(Clips)

  /** Common routes were recorded whole. The rest join the plain destination and the "via" recordings. */
  private serviceTo(destination: string, via: string): string[] {
    const whole = `m5000.${via || 'D'}${destination}`

    return this.ClipIds.includes(whole) ? [whole] : [`m5000.D${destination}`, `m5000.${via}VIA`]
  }

  private async playStartOfJourney({ destination, via }: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles(this.serviceTo(destination, via), download)
  }

  private async playDepartingStop(options: IDepartingStopOptions, download: boolean = false): Promise<void> {
    const { destination, via, nextStop, note } = options

    await this.playAudioFiles([...this.serviceTo(destination, via), sentence(`m5000.${nextStop}`), ...noteClips(note)], download)
  }

  private async playApproachingStop({ stop, note }: IApproachingStopOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles([`m5000.${stop}`, ...noteClips(note)], download)
  }

  private async playAtStop({ stop }: IAtStopOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles([`m5000.T${stop}`], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { destination: 'BRY', via: '' },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          { name: 'Altrincham to Bury', state: { destination: 'BRY' } },
          { name: 'Bury to Altrincham', state: { destination: 'ALT' } },
          { name: 'East Didsbury to Rochdale, via Oldham', state: { destination: 'RTC', via: 'O' } },
          { name: 'Rochdale to East Didsbury', state: { destination: 'EDD' } },
          { name: 'Victoria to Manchester Airport, via Market Street', state: { destination: 'AIR', via: 'H' } },
          { name: 'Manchester Airport to Victoria', state: { destination: 'VIC' } },
          { name: 'Eccles to Ashton-under-Lyne', state: { destination: 'ASH' } },
          { name: 'Ashton-under-Lyne to Eccles', state: { destination: 'ECC' } },
        ],
        options: {
          destination: { name: 'Terminates at', type: 'select', default: 'BRY', options: DESTINATION_OPTIONS },
          via: { name: 'Via', type: 'select', default: '', options: VIA_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IStartOfJourneyOptions>,
    departingStop: {
      name: 'Departing stop',
      component: CustomAnnouncementPane,
      defaultState: { destination: 'BRY', via: '', nextStop: 'NAV', note: '' },
      props: {
        playHandler: this.playDepartingStop.bind(this),
        presets: [
          { name: 'Altrincham, for Bury', state: { destination: 'BRY', nextStop: 'NAV' } },
          { name: 'Bury, for Altrincham', state: { destination: 'ALT', nextStop: 'RAD' } },
          { name: 'Deansgate-Castlefield, for Altrincham', state: { destination: 'ALT', nextStop: 'CNK', note: 'CN11' } },
          { name: 'Trafford Bar, for Rochdale', state: { destination: 'RTC', via: 'O', nextStop: 'CNK' } },
          { name: 'Radcliffe, for Bury', state: { destination: 'BRY', nextStop: 'BRY', note: TERMINATES } },
        ],
        options: {
          destination: { name: 'Terminates at', type: 'select', default: 'BRY', options: DESTINATION_OPTIONS },
          via: { name: 'Via', type: 'select', default: '', options: VIA_OPTIONS },
          nextStop: { name: 'Next stop', type: 'select', default: 'NAV', options: STOP_OPTIONS },
          note: { name: 'Next stop information', type: 'select', default: '', options: NOTE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStopOptions>,
    approachingStop: {
      name: 'Approaching stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'SPS', note: '' },
      props: {
        playHandler: this.playApproachingStop.bind(this),
        presets: [
          { name: "St Peter's Square", state: { stop: 'SPS' } },
          { name: 'Cornbrook, change for Altrincham and Eccles', state: { stop: 'CNK', note: 'CN01' } },
          { name: 'Victoria, change for Oldham and Rochdale', state: { stop: 'VIC', note: 'CN12' } },
          { name: "St Werburgh's Road, change for Manchester Airport", state: { stop: 'SWR', note: 'CN24' } },
          { name: 'Bury (terminating)', state: { stop: 'BRY', note: TERMINATES } },
          { name: 'Altrincham (terminating)', state: { stop: 'ALT', note: TERMINATES } },
          { name: 'Manchester Airport (terminating)', state: { stop: 'AIR', note: TERMINATES } },
          { name: 'Piccadilly (terminating, change here)', state: { stop: 'PIC', note: 'CNXX_TERMINATES' } },
        ],
        options: {
          stop: { name: 'Stop', type: 'select', default: 'SPS', options: STOP_OPTIONS },
          note: { name: 'Stop information', type: 'select', default: '', options: NOTE_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStopOptions>,
    atStop: {
      name: 'At final stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'BRY' },
      props: {
        playHandler: this.playAtStop.bind(this),
        presets: [
          { name: 'Bury (terminating)', state: { stop: 'BRY' } },
          { name: 'Altrincham (terminating)', state: { stop: 'ALT' } },
          { name: 'East Didsbury (terminating)', state: { stop: 'EDD' } },
          { name: 'Rochdale Town Centre (terminating)', state: { stop: 'RTC' } },
          { name: 'Manchester Airport (terminating)', state: { stop: 'AIR' } },
        ],
        options: {
          stop: { name: 'This stop', type: 'select', default: 'BRY', options: TERMINUS_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStopOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          'Safety & security': labelledButtons({
            'See it, say it, sorted': 'station.see-it-say-it-sorted',
            'Keep your belongings with you': 'station.keep-posessions-with-you-report-suspicions',
            'Keep your belongings with you (alternate)': 'station.keep-posessions-with-you-report-suspicions-01',
            'You are being recorded on CCTV': 'station.security-annoucement',
            'No smoking or e-cigarettes': 'station.smoking-is-not-permitted',
            'Slippery surfaces': 'station.adverse-weather-surfaces-slippery',
            'Icy surfaces': 'station.adverse-weather-surfaces-icy',
            'Hot weather, carry water': 'station.hot-weather-carry-water-if-feel-unwell',
          }),
          'On board': labelledButtons({
            'Offer your seat': 'station.harder-to-stand-offer-seat',
            'Offer your seat, appreciated': 'station.harder-to-stand-offer-seat-appreciated',
            'Offer your seat, appreciated (alternate)': 'station.harder-to-stand-offer-seat-appreciated-01',
            'Offer your seat to blue badge wearers': 'station.blue-badge-offer-seat-where-possible',
          }),
          Tickets: labelledButtons({
            'Touch in and touch out': 'station.contactless-smartcard-touch-in-touch-out',
            'Pay as you go with contactless': 'station.did-you-know-pay-as-you-go-with-contactless',
            'Smart readers not accepting cards': 'station.smart-readers-not-accepting',
            'Smart readers not accepting contactless': 'station.smart-readers-not-accepting-contactless',
            'Fare evasion': 'station.metrolink-take-fare-evasion-seriously',
          }),
          'Delays & closures': labelledButtons({
            'For Bury, change in the city centre': 'station.for-bury-change-in-city-centre',
            'Line closed, no more services': 'station.line-closed-no-further-services',
            'Lift out of service': 'station.lift-out-of-service',
            'Lift out of service (alternate)': 'station.lift-out-of-service-mp3',
          }),
          'Manchester City, for Droylsden': labelledButtons({
            'Vincent Kompany, Piccadilly': 'm5000.BD_PIK',
            'James Milner, New Islington': 'm5000.BD_NIM',
            'Joe Hart, Holt Town': 'm5000.BD_HTH',
            'Roberto Mancini, Etihad Campus': 'm5000.BD_ECM',
          }),
          'Manchester City, for Bury': labelledButtons({
            'Vincent Kompany, Piccadilly': 'm5000.DB_PIK',
            'James Milner, New Islington': 'm5000.DB_NIM',
            'Joe Hart, Holt Town': 'm5000.DB_HTH',
            'Roberto Mancini, Etihad Campus': 'm5000.DB_ECM',
          }),
        },
      },
    } satisfies CustomButtonTab,
    t68: {
      name: 'T68 buttons',
      component: CustomButtonPane,
      props: { buttonSections: Object.fromEntries(T68_ROUTES.map(([title, prefix]) => [title, t68Buttons(prefix)])) },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
