/**
 * Open choices for the wells layer, in one place so a client answer is a
 * one-line change. Nothing else in the app hard-codes these.
 */

export type WellSet = 'all45' | 'online25';

export const WELLS_LAYER_CONFIG = {
  /**
   * UNCONFIRMED. Show the 8 AGUP 2 water disposal wells DD01 to DD08.
   * Every DD point in the client shapefile (AGUP2_WATER_DISP_WELL_PADS_Point)
   * is marked "LOCATION UNCONFIRMED", so they are drawn as hollow, dashed
   * markers tagged "unconfirmed". Set to false to hide them.
   */
  showDisposalWells: true,
  /**
   * Which existing RT wells to draw.
   * - 'all45': every RT / F well in the ALL_Wellpads sheet (45).
   * - 'online25': only the wells the dashboard has counted as online. Of the
   *   25 online names used so far, 22 are in the client sheet; RT-10, RT-56
   *   and RT-79 are not, so this set draws 22 until the client confirms them.
   */
  wellSet: 'all45' as WellSet,
} as const;

/**
 * The 25 wells the dashboard has counted as online (pre GIS ceremony list).
 * This is the only status information we have: the client shapefiles and the
 * ALL_Wellpads sheet carry no online / offline column. A drawn well that is not
 * on this list is shown offline, before and after the AGUP switch.
 */
export const ONLINE_25_WELL_NAMES = [
  'RT-13', 'RT-56', 'RT-50', 'RT-45', 'RT-34', 'RT-03', 'RT-10', 'RT-79', 'RT-17', 'RT-29', 'RT-24', 'RT-04', 'RT-44',
  'RT-42', 'RT-47', 'RT-15', 'RT-21', 'RT-20', 'RT-48', 'RT-36', 'RT-14', 'RT-18', 'RT-23', 'RT-02', 'RT-31',
] as const;
