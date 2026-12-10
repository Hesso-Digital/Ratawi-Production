/**
 * Open choices for the wells layer, in one place so a client answer is a
 * one-line change. Nothing else in the app hard-codes these.
 */

export type WellSet = 'all45' | 'online25';

export const WELLS_LAYER_CONFIG = {
  /**
   * UNCONFIRMED. Show the 8 AGUP 2 water disposal wells DD01 to DD08.
   * Every DD point in the client shapefile (AGUP2_WATER_DISP_WELL_PADS_Point)
   * is marked "LOCATION UNCONFIRMED". Hidden (markers, labels and hover targets)
   * since 10 Dec 2026, Gulmira's request. Set to true to draw them again.
   */
  showDisposalWells: false,
  /**
   * Which existing RT wells to draw.
   * - 'all45': every RT / F well in the ALL_Wellpads sheet (45).
   * - 'online25': only the file wells the dashboard has counted as connected (22 of the
   *   25 names are in the client sheet; RT-10, RT-56 and RT-79 come from APPROXIMATE_WELLS below).
   */
  wellSet: 'all45' as WellSet,
} as const;

/**
 * The 25 wells the dashboard has counted as connected (pre GIS ceremony list).
 * This is the only status information we have: the client shapefiles and the
 * ALL_Wellpads sheet carry no connected / not connected column. The flag is kept in
 * the data, but nothing on screen shows it (10 Dec 2026): every well gets the same blue marker.
 */
export const ONLINE_25_WELL_NAMES = [
  'RT-13', 'RT-56', 'RT-50', 'RT-45', 'RT-34', 'RT-03', 'RT-10', 'RT-79', 'RT-17', 'RT-29', 'RT-24', 'RT-04', 'RT-44',
  'RT-42', 'RT-47', 'RT-15', 'RT-21', 'RT-20', 'RT-48', 'RT-36', 'RT-14', 'RT-18', 'RT-23', 'RT-02', 'RT-31',
] as const;

/**
 * Wells that are NOT in the client files, kept here so the real well centre
 * coordinates can replace them in one place (Gulmira, 9 Dec 2026: the files only
 * carry the AGUP related wells and the stakeholder will be asked for well CENTRE
 * coordinates, not pad coordinates).
 *
 * Source: the earlier wells dataset from the 16 Nov wells photograph (git history
 * before 013c82b, src/data/field.ts), mapped into the true scale grid with a
 * least squares fit on the 22 wells that appear in both, and nudged apart where two
 * would sit closer than about 340 m. They are APPROXIMATE (about 0.4 grid units, roughly 500 m,
 * typical error) and are labelled so on screen.
 *
 * - kind 'online': an existing field well from the old "25 connected" list
 *   (RT-10, RT-56, RT-79 are the three of the 25 missing from the client sheet).
 *   Connected.
 * - kind 'agup': the 7 working-set AGUP wells (RT-60 to RT-72). Not connected until
 *   the AGUP switch is turned on, then connected.
 *
 * x, y are scene grid units (+x east, +y south, CPF-1 at 6.2, 6.5; 1 unit = 1134.51 m).
 */
export const APPROXIMATE_WELLS: ReadonlyArray<{ name: string; x: number; y: number; kind: 'online' | 'agup' }> = [
  { name: 'RT-10', x: 4.66, y: 4.41, kind: 'online' },
  { name: 'RT-56', x: 5.21, y: 2.51, kind: 'online' },
  { name: 'RT-79', x: 5.28, y: 3.86, kind: 'online' },
  { name: 'RT-60', x: 6.58, y: 4.84, kind: 'agup' },
  { name: 'RT-63', x: 7.64, y: 8.18, kind: 'agup' },
  { name: 'RT-66', x: 5.84, y: 9.89, kind: 'agup' },
  { name: 'RT-68', x: 4.15, y: 6.24, kind: 'agup' },
  { name: 'RT-70', x: 5.93, y: 11.81, kind: 'agup' },
  { name: 'RT-71', x: 6.74, y: 3.94, kind: 'agup' },
  { name: 'RT-72', x: 4.68, y: 3.54, kind: 'agup' },
];
