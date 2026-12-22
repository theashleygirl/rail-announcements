/** The page of each system, by the system's `ID`. Shared links use it to find where an announcement belongs. */
const systemPaths: Record<string, string> = {
  // Rolling stock
  TL_CLASS_700_V1: '/rolling-stock/class-700-707-717',
  SN_CLASS_377_V1: '/rolling-stock/bombardier-xstar',
  TFW_TRAINFX_V1: '/rolling-stock/tfw-trainfx',
  TFW_TELEVIC_V1: '/rolling-stock/tfw-televic',
  FGW_TRAINFX_V1: '/rolling-stock/fgw-trainfx',
  NORTHERN_TRAINFX_V1: '/rolling-stock/northern-trainfx',
  LNER_AZUMA_V1: '/rolling-stock/lner-azuma',
  AWC_PENDOLINO: '/rolling-stock/avanti-west-coast-pendolino',
  WMT_CLASS_172_V1: '/rolling-stock/wmt-class-172',
  WMT_CLASS_323_V1: '/rolling-stock/wmt-class-323',
  MERSEYRAIL_CLASS_777_V1: '/rolling-stock/merseyrail-class-777',

  TFL_ELIZ_LINE_V1: '/rolling-stock/tfl/elizabeth-line',
  TFL_JUBILEE_LINE_V1: '/rolling-stock/tfl/jubilee-line',
  TFL_NORTHERN_LINE_V1: '/rolling-stock/tfl/northern-line',
  TFL_PICCADILLY_LINE_V1: '/rolling-stock/tfl/piccadilly-line',
  TFL_DLR_V1: '/rolling-stock/tfl/dlr',
  EDINBURGH_TRAMS_V1: '/rolling-stock/edinburgh-trams',
  BLACKPOOL_TRAMS_V1: '/rolling-stock/blackpool-trams',
  C2C_V1: '/rolling-stock/c2c',
  BEE_NETWORK_BUS_V1: '/rolling-stock/bee-network',
  MANCHESTER_METROLINK_V1: '/rolling-stock/manchester-metrolink',
  TYNE_AND_WEAR_METRO_V1: '/rolling-stock/tyne-and-wear-metro',
  NOTTINGHAM_TRAMS_V1: '/rolling-stock/nottingham-trams',
  SN_CLASS_313_V1: '/rolling-stock/southern-class-313',
  TPE_V1: '/rolling-stock/transpennine-express',

  // Stations
  AMEY_CELIA_V1: '/stations/amey-celia-drummond',
  AMEY_PHIL_V1: '/stations/amey-phil-sayer',
  SCOTRAIL_STN_V1: '/stations/scotrail',

  // International
  BANEDANMARK_V1: '/international/banedanmark',
}

export default systemPaths
