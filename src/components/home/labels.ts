/** One wording for the deliverables count on the home page. */
export const deliverablesText = (count: number) =>
  `${count.toLocaleString("en")} outputs (reports, meetings, training and more), planned and reported`;

/** "41 results: 11 achieved in 2025, 30 planned for 2027". The total comes
 * first because the linked view opens on all results. */
export const resultSplit = (
  { all, achieved }: { all: number; achieved: number },
  edition: number,
) =>
  `${all} results: ${achieved} achieved in ${edition - 2}, ${all - achieved} planned for ${edition}`;
