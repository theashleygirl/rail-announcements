import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipLibraryTab, clipOptions, labelledButtons, optionalSentence, sentence } from '../../clipLibrary'
import Clips from './clips/EdinburghTrams.json'

interface IStartOfJourneyOptions {
  welcome: string
  destination: string
}

interface IDepartingStopOptions {
  destination: string
  nextStop: string
  connection: string
}

interface IApproachingStopOptions {
  stop: string
  connection: string
  isTerminus: boolean
}

interface IAtStopOptions {
  stop: string
  isTerminus: boolean
  destination: string
}

interface IDisruptionOptions {
  disruption: string
  terminatesAt: string
}

/** The line from north to south, then the places which are only destinations. */
const STOP_ORDER = [
  'newhaven',
  'ocean-terminal',
  'port-of-leith',
  'the-shore',
  'foot-of-the-walk',
  'balfour-street',
  'mcdonald-road',
  'picardy-place',
  'st-andrews-square',
  'princes-street',
  'west-end',
  'haymarket',
  'murrayfield',
  'balgreen',
  'saughton',
  'bankhead',
  'edinburgh-park-station',
  'edinburgh-park-central',
  'gyle-centre',
  'edinburgh-gateway-station',
  'gogarburn',
  'ingliston-park-and-ride',
  'edinburgh-airport',
  'haymarket-sidings',
  'edinburgh-city-centre-and-newhaven',
]

const DESTINATION_OPTIONS = clipOptions(Clips, 'stops.').sort((a, b) => STOP_ORDER.indexOf(a.value) - STOP_ORDER.indexOf(b.value))
const STOP_OPTIONS = DESTINATION_OPTIONS.filter(stop => stop.value !== 'edinburgh-city-centre-and-newhaven')

const WELCOME = 'messages.welcome-to-edinburgh-trams'
const WELCOME_OPTIONS = [
  { title: 'None', value: '' },
  { title: 'Welcome to Edinburgh Trams', value: WELCOME },
]

const RAIL = 'messages.change-for-onward-rail-connection'
const RAIL_AND_BUS = 'messages.change-for-onward-rail-and-bus'
const HIGHLAND_CENTRE = 'messages.royal-highland-centre'

const CONNECTION_OPTIONS = [
  { title: 'None', value: '' },
  { title: 'Change here for onward rail connections', value: RAIL },
  { title: 'Change here for onward rail and bus connections', value: RAIL_AND_BUS },
  { title: 'Change here for the Royal Highland Centre', value: HIGHLAND_CENTRE },
]

/** Terminating early was recorded once for each place. Every other disruption is one clip, which is its own value here. */
const TERMINATING_EARLY = 'terminating early'

const DISRUPTION_OPTIONS = [
  { title: 'Terminating early', value: TERMINATING_EARLY },
  { title: 'Delayed', value: 'messages.tram-delay-apology' },
  { title: 'Sudden stop', value: 'messages.emergency-brake-application-apology' },
  { title: 'Next stop closed', value: 'messages.next-stop-is-closed' },
  { title: 'Resetting the tram', value: 'messages.tram-recycling' },
  { title: 'Rail disruption', value: 'messages.rail-travel-disruption' },
  { title: 'Disruption at Edinburgh Airport', value: 'messages.airport-travel-disruption' },
]

const TERMINATES_AT_OPTIONS = [
  { title: 'The next tram stop', value: 'next-tramstop' },
  { title: 'Ocean Terminal', value: 'ocean-terminal' },
  { title: 'Balfour Street', value: 'balfour-street' },
  { title: 'Picardy Place', value: 'picardy-place' },
  { title: 'St Andrew Square', value: 'st-andrew-square' },
  { title: 'West End', value: 'west-end' },
  { title: 'Haymarket', value: 'haymarket' },
  { title: 'Haymarket Sidings', value: 'haymarket-sidings' },
  { title: 'Murrayfield', value: 'murrayfield' },
  { title: 'Edinburgh Park Station', value: 'edinburgh-park-station' },
  { title: 'Gyle Centre', value: 'gyle-centre' },
  { title: 'Gogarburn', value: 'gogarburn' },
]

export default class EdinburghTrams extends AnnouncementSystem {
  readonly NAME = 'Edinburgh Trams'
  readonly ID = 'EDINBURGH_TRAMS_V1'
  readonly FILE_PREFIX = 'Edinburgh Trams'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Edinburgh Trams on-board announcements using real audio recordings.'

  private async playStartOfJourney({ welcome, destination }: IStartOfJourneyOptions, download: boolean = false): Promise<void> {
    const files: AudioItem[] = welcome ? [welcome, sentence('messages.this-tram-is-for')] : ['messages.this-tram-is-for']

    await this.playAudioFiles([...files, `stops.${destination}`], download)
  }

  private async playDepartingStop({ destination, nextStop, connection }: IDepartingStopOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles(
      [
        'messages.this-tram-is-for',
        `stops.${destination}`,
        sentence('messages.next-stop'),
        `stops.${nextStop}`,
        ...optionalSentence(connection),
      ],
      download,
    )
  }

  private async playApproachingStop({ stop, connection, isTerminus }: IApproachingStopOptions, download: boolean = false): Promise<void> {
    const files: AudioItem[] = ['messages.next-stop', `stops.${stop}`, ...optionalSentence(connection)]

    if (isTerminus) files.push(sentence('messages.approaching-terminus'))

    await this.playAudioFiles(files, download)
  }

  private async playAtStop({ stop, isTerminus, destination }: IAtStopOptions, download: boolean = false): Promise<void> {
    const files: AudioItem[] = [`stops.${stop}`]

    if (isTerminus) files.push(sentence('messages.this-tram-terminates-here'), sentence('messages.please-leave-the-tram'))
    else files.push(sentence('messages.this-tram-is-for'), `stops.${destination}`)

    await this.playAudioFiles(files, download)
  }

  private async playDisruption({ disruption, terminatesAt }: IDisruptionOptions, download: boolean = false): Promise<void> {
    await this.playAudioFiles([disruption === TERMINATING_EARLY ? `messages.terminate-at-${terminatesAt}` : disruption], download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    startOfJourney: {
      name: 'Start of journey',
      component: CustomAnnouncementPane,
      defaultState: { welcome: WELCOME, destination: 'edinburgh-airport' },
      props: {
        playHandler: this.playStartOfJourney.bind(this),
        presets: [
          { name: 'Newhaven to Edinburgh Airport', state: { destination: 'edinburgh-airport' } },
          { name: 'Edinburgh Airport to Newhaven', state: { destination: 'newhaven' } },
          { name: 'Edinburgh Airport to the city centre and Newhaven', state: { destination: 'edinburgh-city-centre-and-newhaven' } },
        ],
        options: {
          welcome: { name: 'Welcome wording', type: 'select', default: WELCOME, options: WELCOME_OPTIONS },
          destination: { name: 'Terminates at', type: 'select', default: 'edinburgh-airport', options: DESTINATION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IStartOfJourneyOptions>,
    departingStop: {
      name: 'Departing stop',
      component: CustomAnnouncementPane,
      defaultState: { destination: 'edinburgh-airport', nextStop: 'ocean-terminal', connection: '' },
      props: {
        playHandler: this.playDepartingStop.bind(this),
        presets: [
          { name: 'Newhaven, for Edinburgh Airport', state: { nextStop: 'ocean-terminal' } },
          { name: 'Picardy Place, for Edinburgh Airport', state: { nextStop: 'st-andrews-square', connection: RAIL_AND_BUS } },
          { name: 'West End, for Edinburgh Airport', state: { nextStop: 'haymarket', connection: RAIL } },
          { name: 'Edinburgh Airport, for Newhaven', state: { destination: 'newhaven', nextStop: 'ingliston-park-and-ride' } },
          { name: 'Murrayfield, for Newhaven', state: { destination: 'newhaven', nextStop: 'haymarket', connection: RAIL } },
        ],
        options: {
          destination: { name: 'Terminates at', type: 'select', default: 'edinburgh-airport', options: DESTINATION_OPTIONS },
          nextStop: { name: 'Next stop', type: 'select', default: 'ocean-terminal', options: STOP_OPTIONS },
          connection: { name: 'Connections at the next stop', type: 'select', default: '', options: CONNECTION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IDepartingStopOptions>,
    approachingStop: {
      name: 'Approaching stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'princes-street', connection: '', isTerminus: false },
      props: {
        playHandler: this.playApproachingStop.bind(this),
        presets: [
          { name: 'Princes Street', state: { stop: 'princes-street' } },
          { name: 'Haymarket', state: { stop: 'haymarket', connection: RAIL } },
          { name: 'St Andrew Square', state: { stop: 'st-andrews-square', connection: RAIL_AND_BUS } },
          { name: 'Ingliston Park and Ride', state: { stop: 'ingliston-park-and-ride', connection: HIGHLAND_CENTRE } },
          { name: 'Newhaven (terminating)', state: { stop: 'newhaven', isTerminus: true } },
          { name: 'Edinburgh Airport (terminating)', state: { stop: 'edinburgh-airport', isTerminus: true } },
        ],
        options: {
          stop: { name: 'Stop', type: 'select', default: 'princes-street', options: STOP_OPTIONS },
          isTerminus: { name: 'Final stop for this service', type: 'boolean', default: false },
          connection: { name: 'Connections', type: 'select', default: '', options: CONNECTION_OPTIONS },
        },
      },
    } satisfies CustomAnnouncementTab<IApproachingStopOptions>,
    atStop: {
      name: 'At stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'newhaven', isTerminus: false, destination: 'edinburgh-airport' },
      props: {
        playHandler: this.playAtStop.bind(this),
        presets: [
          { name: 'Newhaven, for Edinburgh Airport', state: { stop: 'newhaven' } },
          { name: 'Haymarket, for Edinburgh Airport', state: { stop: 'haymarket' } },
          { name: 'Princes Street, for Newhaven', state: { stop: 'princes-street', destination: 'newhaven' } },
          {
            name: 'Edinburgh Airport, for the city centre',
            state: { stop: 'edinburgh-airport', destination: 'edinburgh-city-centre-and-newhaven' },
          },
          { name: 'Newhaven (terminating)', state: { stop: 'newhaven', isTerminus: true } },
          { name: 'Edinburgh Airport (terminating)', state: { stop: 'edinburgh-airport', isTerminus: true } },
        ],
        options: {
          stop: { name: 'This stop', type: 'select', default: 'newhaven', options: STOP_OPTIONS },
          isTerminus: { name: 'Final stop for this service', type: 'boolean', default: false },
          destination: {
            name: 'Terminates at',
            type: 'select',
            default: 'edinburgh-airport',
            options: DESTINATION_OPTIONS,
            onlyShowWhen: state => !state.isTerminus,
          },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStopOptions>,
    disruption: {
      name: 'Delays & disruption',
      component: CustomAnnouncementPane,
      defaultState: { disruption: TERMINATING_EARLY, terminatesAt: 'next-tramstop' },
      props: {
        playHandler: this.playDisruption.bind(this),
        presets: [
          { name: 'Terminating at the next tram stop', state: { terminatesAt: 'next-tramstop' } },
          { name: 'Terminating at Haymarket', state: { terminatesAt: 'haymarket' } },
          { name: 'Terminating at St Andrew Square', state: { terminatesAt: 'st-andrew-square' } },
          { name: 'Delayed, moving shortly', state: { disruption: 'messages.tram-delay-apology' } },
          { name: 'The next stop is closed', state: { disruption: 'messages.next-stop-is-closed' } },
        ],
        options: {
          disruption: { name: 'Announcement', type: 'select', default: TERMINATING_EARLY, options: DISRUPTION_OPTIONS },
          terminatesAt: {
            name: 'Terminates at',
            type: 'select',
            default: 'next-tramstop',
            options: TERMINATES_AT_OPTIONS,
            onlyShowWhen: state => state.disruption === TERMINATING_EARLY,
          },
        },
      },
    } satisfies CustomAnnouncementTab<IDisruptionOptions>,
    announcements: {
      name: 'Announcement buttons',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          Emergency: labelledButtons({
            'Incident, remain on board': 'messages.tram-out-of-service-accident',
            'Evacuate the tram': 'messages.tram-evacuation',
            'Sorry for the sudden stop': 'messages.emergency-brake-application-apology',
          }),
          'Safety & security': labelledButtons({
            'Report anything suspicious': 'messages.suspicious-packages',
            'Slippery floors': 'messages.poor-weather-conditions-caution',
          }),
          'On board': labelledButtons({
            'Welcome to Edinburgh Trams': 'messages.welcome-to-edinburgh-trams',
            'Busy tram, move well inside': 'messages.busy-tram',
            'Use the luggage racks': 'messages.luggage-racks',
            'Priority seats and wheelchair spaces': 'messages.priority-seats-and-wheelchairs',
            'Approaching our terminus': 'messages.approaching-terminus',
          }),
          Tickets: labelledButtons({
            'Have tickets and smart cards ready': 'messages.please-have-tickets-and-smart-cards-ready-short',
            'Remember to tap off': 'messages.tapon-tapoff',
            'Ticket checks at Murrayfield': 'messages.gate-line-in-force-at-murrayfield',
            'Leaving the city fare zone': 'messages.city-fare-zone',
            'Have airport fare zone tickets ready': 'messages.airport-fare-zone-ticket-inspection',
          }),
          Delays: labelledButtons({
            'Sorry for the delay': 'messages.tram-delay-apology',
            'The next stop is closed': 'messages.next-stop-is-closed',
            'Resetting the tram': 'messages.tram-recycling',
            'Rail disruption': 'messages.rail-travel-disruption',
            'Disruption at Edinburgh Airport': 'messages.airport-travel-disruption',
          }),
          'Out of service': labelledButtons({
            'Not stopping, stand clear': 'messages.out-of-service',
            'Out of service, please leave the tram': 'messages.tram-disembarkation',
            'This tram terminates here': 'messages.this-tram-terminates-here',
            'Please leave the tram': 'messages.please-leave-the-tram',
            Testing: 'messages.testing-tram',
            'Driver training': 'messages.training-tram',
          }),
          'Airport & attractions': labelledButtons({
            'Approaching Edinburgh Airport': 'messages.edi-approach',
            'Prepare for airport security': 'messages.prepare-for-airport-security',
            'Approaching Ingliston, for the Royal Highland Centre': 'messages.ingliston-royal-highland',
          }),
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
