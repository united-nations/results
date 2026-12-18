// UN names (UN M49 / UNTERM) of the result tag locations where the
// reference lists use other forms. scripts/match-oict-results.mjs applies
// them to data/result-locations.json, which every view of the places reads
// (place filter, lead, reach badge, card list, search and downloads).
export const unLocationNames = {
  FK: "Falkland Islands (Malvinas)",
  GB: "United Kingdom of Great Britain and Northern Ireland",
  GS: "South Georgia and the South Sandwich Islands",
  HM: "Heard Island and McDonald Islands",
  MF: "Saint Martin (French Part)",
  NL: "Netherlands (Kingdom of the)",
  PM: "Saint Pierre and Miquelon",
  PN: "Pitcairn",
  SH: "Saint Helena",
  SJ: "Svalbard and Jan Mayen Islands",
  TR: "Türkiye",
  TW: "Taiwan Province of China",
  UM: "United States Minor Outlying Islands",
  VI: "United States Virgin Islands",
  WF: "Wallis and Futuna Islands",
};

/** The UN Member States and the two observer States, by ISO2 code. Every
 * other location of the tags is a territory or area, so a set with one of
 * them is "countries and territories". */
export const unStates = new Set(
  (
    "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS " +
    "BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO " +
    "DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN " +
    "HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ " +
    "LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU " +
    "MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW " +
    "PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ " +
    "TD TG TH TJ TL TM TN TO TR TT TV TZ UA UG US UY UZ VA VC VE VN VU WS YE " +
    "ZA ZM ZW"
  ).split(" "),
);
