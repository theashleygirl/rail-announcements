import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import CustomButtonPane from '@components/PanelPanes/CustomButtonPane'
import AnnouncementSystem, { AnyCustomAnnouncementTab, AudioItem, CustomAnnouncementTab, CustomButtonTab } from '../../AnnouncementSystem'
import { clipLibraryTab, clipOptions, sentence } from '../../clipLibrary'
import Clips from './clips/EdinburghTrams.json'

interface INextStopOptions {
  stop: string
  connection: string
  isTerminus: boolean
}

interface IAtStopOptions {
  stop: string
  isTerminus: boolean
  destination: string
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

const CONNECTION_OPTIONS = [
  { title: 'None', value: '' },
  { title: 'Rail', value: 'messages.change-for-onward-rail-connection' },
  { title: 'Rail and bus, including Edinburgh Bus Station', value: 'messages.change-for-onward-rail-and-bus' },
  { title: 'Royal Highland Centre', value: 'messages.royal-highland-centre' },
]

export default class EdinburghTrams extends AnnouncementSystem {
  readonly NAME = 'Edinburgh Trams'
  readonly ID = 'EDINBURGH_TRAMS_V1'
  readonly FILE_PREFIX = 'Edinburgh Trams'
  readonly SYSTEM_TYPE = 'train'
  readonly DESCRIPTION = 'Generate Edinburgh Trams on-board announcements using real audio recordings.'

  private async playNextStop({ stop, connection, isTerminus }: INextStopOptions, download: boolean = false): Promise<void> {
    const files: AudioItem[] = ['messages.next-stop', `stops.${stop}`]

    if (connection) files.push(sentence(connection))
    if (isTerminus) files.push(sentence('messages.approaching-terminus'))

    await this.playAudioFiles(files, download)
  }

  private async playAtStop({ stop, isTerminus, destination }: IAtStopOptions, download: boolean = false): Promise<void> {
    const files: AudioItem[] = [`stops.${stop}`]

    if (isTerminus) files.push(sentence('messages.this-tram-terminates-here'), sentence('messages.please-leave-the-tram'))
    else files.push(sentence('messages.this-tram-is-for'), `stops.${destination}`)

    await this.playAudioFiles(files, download)
  }

  readonly customAnnouncementTabs: Record<string, AnyCustomAnnouncementTab> = {
    nextStop: {
      name: 'Next stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'princes-street', connection: '', isTerminus: false },
      props: {
        playHandler: this.playNextStop.bind(this),
        presets: [
          { name: 'Haymarket', state: { stop: 'haymarket', connection: 'messages.change-for-onward-rail-connection' } },
          { name: 'St Andrew Square', state: { stop: 'st-andrews-square', connection: 'messages.change-for-onward-rail-and-bus' } },
          { name: 'Newhaven (terminus)', state: { stop: 'newhaven', isTerminus: true } },
        ],
        options: {
          stop: { name: 'Next stop', type: 'select', default: 'princes-street', options: STOP_OPTIONS },
          connection: { name: 'Change here for', type: 'select', default: '', options: CONNECTION_OPTIONS },
          isTerminus: { name: 'Terminates here?', type: 'boolean', default: false },
        },
      },
    } satisfies CustomAnnouncementTab<INextStopOptions>,
    atStop: {
      name: 'At a stop',
      component: CustomAnnouncementPane,
      defaultState: { stop: 'newhaven', isTerminus: false, destination: 'edinburgh-airport' },
      props: {
        playHandler: this.playAtStop.bind(this),
        presets: [
          { name: 'Newhaven, for Edinburgh Airport', state: { stop: 'newhaven', destination: 'edinburgh-airport' } },
          {
            name: 'Edinburgh Airport, for the city centre',
            state: { stop: 'edinburgh-airport', destination: 'edinburgh-city-centre-and-newhaven' },
          },
          { name: 'Edinburgh Airport (terminus)', state: { stop: 'edinburgh-airport', isTerminus: true } },
        ],
        options: {
          stop: { name: 'Stop', type: 'select', default: 'newhaven', options: STOP_OPTIONS },
          isTerminus: { name: 'Terminates here?', type: 'boolean', default: false },
          destination: {
            name: 'This tram is for',
            type: 'select',
            default: 'edinburgh-airport',
            options: DESTINATION_OPTIONS,
            onlyShowWhen: state => !state.isTerminus,
          },
        },
      },
    } satisfies CustomAnnouncementTab<IAtStopOptions>,
    announcements: {
      name: 'Announcements',
      component: CustomButtonPane,
      props: {
        buttonSections: {
          General: [
            { label: 'Welcome to Edinburgh Trams', files: ['messages.welcome-to-edinburgh-trams'] },
            { label: 'Busy tram', files: ['messages.busy-tram'] },
            { label: 'Use the luggage racks', files: ['messages.luggage-racks'] },
            { label: 'Priority seats and wheelchair spaces', files: ['messages.priority-seats-and-wheelchairs'] },
            { label: 'Slippery floors', files: ['messages.poor-weather-conditions-caution'] },
            { label: 'Report anything suspicious', files: ['messages.suspicious-packages'] },
          ],
          Tickets: [
            { label: 'Have tickets and smart cards ready', files: ['messages.please-have-tickets-and-smart-cards-ready-short'] },
            { label: 'Remember to tap off', files: ['messages.tapon-tapoff'] },
            { label: 'Ticket checks at Murrayfield', files: ['messages.gate-line-in-force-at-murrayfield'] },
            { label: 'Leaving the city fare zone', files: ['messages.city-fare-zone'] },
            { label: 'Airport fare zone ticket inspection', files: ['messages.airport-fare-zone-ticket-inspection'] },
          ],
          'Airport and Ingliston': [
            { label: 'Approaching Edinburgh Airport', files: ['messages.edi-approach'] },
            { label: 'Prepare for airport security', files: ['messages.prepare-for-airport-security'] },
            { label: 'Travel disruption at the airport', files: ['messages.airport-travel-disruption'] },
            { label: 'Approaching Ingliston, for the Royal Highland Centre', files: ['messages.ingliston-royal-highland'] },
          ],
          Disruption: [
            { label: 'Sorry for the delay', files: ['messages.tram-delay-apology'] },
            { label: 'Sorry for the sudden stop', files: ['messages.emergency-brake-application-apology'] },
            { label: 'The next stop is closed', files: ['messages.next-stop-is-closed'] },
            { label: 'Rail disruption', files: ['messages.rail-travel-disruption'] },
            { label: 'Resetting the tram', files: ['messages.tram-recycling'] },
            { label: 'Incident, remain on board', files: ['messages.tram-out-of-service-accident'] },
            { label: 'Evacuate the tram', files: ['messages.tram-evacuation'] },
          ],
          'This tram will terminate at…': [
            { label: 'The next tram stop', files: ['messages.terminate-at-next-tramstop'] },
            { label: 'Ocean Terminal', files: ['messages.terminate-at-ocean-terminal'] },
            { label: 'Balfour Street', files: ['messages.terminate-at-balfour-street'] },
            { label: 'Picardy Place', files: ['messages.terminate-at-picardy-place'] },
            { label: 'St Andrew Square', files: ['messages.terminate-at-st-andrew-square'] },
            { label: 'West End', files: ['messages.terminate-at-west-end'] },
            { label: 'Haymarket', files: ['messages.terminate-at-haymarket'] },
            { label: 'Haymarket Sidings', files: ['messages.terminate-at-haymarket-sidings'] },
            { label: 'Murrayfield', files: ['messages.terminate-at-murrayfield'] },
            { label: 'Edinburgh Park Station', files: ['messages.terminate-at-edinburgh-park-station'] },
            { label: 'Gyle Centre', files: ['messages.terminate-at-gyle-centre'] },
            { label: 'Gogarburn', files: ['messages.terminate-at-gogarburn'] },
          ],
          'Not in service': [
            { label: 'Out of service, stand clear', files: ['messages.out-of-service'] },
            { label: 'Out of service, please leave the tram', files: ['messages.tram-disembarkation'] },
            { label: 'Testing', files: ['messages.testing-tram'] },
            { label: 'Driver training', files: ['messages.training-tram'] },
          ],
        },
      },
    } satisfies CustomButtonTab,
    library: clipLibraryTab(this, Clips),
  }
}
