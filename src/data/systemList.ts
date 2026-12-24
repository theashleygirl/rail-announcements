import DkFlag from '@twemoji/svg/1f1e9-1f1f0.svg'

interface SystemListing {
  /** The system's `ID`. Shared links use it to find the system's page. */
  id: string
  title: string
  /** The page's address, which is also its path under `src/pages`. */
  url: string
  new?: boolean
  beta?: boolean
  flag?: string
  country?: string
}

interface SystemGroup {
  groupTitle: string
  systems: SystemListing[]
}

/** Every system's page, as the home page lists them. `npm run test:systems` names any registered system which isn't here. */
export const SystemGroups: SystemGroup[] = [
  {
    groupTitle: 'Rolling stock',
    systems: [
      { id: 'SN_CLASS_377_V1', title: 'SN/SE Bombardier Xstar', url: '/rolling-stock/bombardier-xstar' },
      { id: 'TL_CLASS_700_V1', title: 'Class 700/707/717', url: '/rolling-stock/class-700-707-717' },
      { id: 'LNER_AZUMA_V1', title: 'LNER Azuma', url: '/rolling-stock/lner-azuma' },
      { id: 'FGW_TRAINFX_V1', title: 'First Great Western TrainFX', url: '/rolling-stock/fgw-trainfx', beta: true },
      { id: 'NORTHERN_TRAINFX_V1', title: 'Northern TrainFX', url: '/rolling-stock/northern-trainfx', beta: true },
      { id: 'TFW_TRAINFX_V1', title: 'Transport for Wales TrainFX', url: '/rolling-stock/tfw-trainfx' },
      { id: 'TFW_TELEVIC_V1', title: 'Transport for Wales Televic', url: '/rolling-stock/tfw-televic' },
      { id: 'TFL_JUBILEE_LINE_V1', title: 'TfL Jubilee Line', url: '/rolling-stock/tfl/jubilee-line' },
      { id: 'TFL_NORTHERN_LINE_V1', title: 'TfL Northern Line', url: '/rolling-stock/tfl/northern-line' },
      { id: 'TFL_ELIZ_LINE_V1', title: 'TfL Elizabeth Line', url: '/rolling-stock/tfl/elizabeth-line' },
      { id: 'TFL_PICCADILLY_LINE_V1', title: 'TfL Piccadilly Line', url: '/rolling-stock/tfl/piccadilly-line', new: true },
      { id: 'TFL_DLR_V1', title: 'TfL Docklands Light Railway', url: '/rolling-stock/tfl/dlr', new: true },
      { id: 'AWC_PENDOLINO', title: 'Avanti West Coast Pendolino', url: '/rolling-stock/avanti-west-coast-pendolino' },
      { id: 'WMT_CLASS_172_V1', title: 'WMR & LNR Class 172', url: '/rolling-stock/wmt-class-172' },
      { id: 'WMT_CLASS_323_V1', title: 'WMR Class 323', url: '/rolling-stock/wmt-class-323' },
      { id: 'MERSEYRAIL_CLASS_777_V1', title: 'Merseyrail Class 777', url: '/rolling-stock/merseyrail-class-777', new: true },
      { id: 'TPE_V1', title: 'TransPennine Express', url: '/rolling-stock/transpennine-express', new: true },
      { id: 'SN_CLASS_313_V1', title: 'Southern Class 313', url: '/rolling-stock/southern-class-313', new: true },
      { id: 'C2C_V1', title: 'c2c Class 357/387/720', url: '/rolling-stock/c2c', new: true },
    ],
  },
  {
    groupTitle: 'Trams, metros and buses',
    systems: [
      { id: 'EDINBURGH_TRAMS_V1', title: 'Edinburgh Trams', url: '/rolling-stock/edinburgh-trams', new: true },
      { id: 'BLACKPOOL_TRAMS_V1', title: 'Blackpool Trams', url: '/rolling-stock/blackpool-trams', new: true },
      { id: 'BEE_NETWORK_BUS_V1', title: 'Bee Network buses', url: '/rolling-stock/bee-network', new: true },
      { id: 'MANCHESTER_METROLINK_V1', title: 'Manchester Metrolink', url: '/rolling-stock/manchester-metrolink', new: true },
      { id: 'TYNE_AND_WEAR_METRO_V1', title: 'Tyne and Wear Metro', url: '/rolling-stock/tyne-and-wear-metro', new: true },
      { id: 'NOTTINGHAM_TRAMS_V1', title: 'Nottingham Trams', url: '/rolling-stock/nottingham-trams', new: true },
    ],
  },
  {
    groupTitle: 'Stations',
    systems: [
      { id: 'AMEY_PHIL_V1', title: 'Amey — Phil Sayer', url: '/stations/amey-phil-sayer' },
      { id: 'AMEY_CELIA_V1', title: 'Amey — Celia Drummond', url: '/stations/amey-celia-drummond' },
      { id: 'SCOTRAIL_STN_V1', title: 'ScotRail', url: '/stations/scotrail' },
    ],
  },
  {
    groupTitle: 'International',
    systems: [
      { id: 'BANEDANMARK_V1', title: 'Banedanmark (Denmark)', url: '/international/banedanmark', flag: DkFlag, country: 'Denmark', new: true },
    ],
  },
]

/** The page of each system, by the system's `ID`. */
export const systemPaths: Record<string, string> = Object.fromEntries(
  SystemGroups.flatMap(({ systems }) => systems.map(({ id, url }) => [id, url])),
)
