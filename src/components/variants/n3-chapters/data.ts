import { priorityAreaReport } from "@/lib/priority-area-context";
import photos from "../../../../data/priority-area-photos-2025.json";

export type ChapterPhoto = {
  src: string;
  width: number;
  height: number;
  caption: string;
  placeAndDate: string | null;
  credit: string;
};

export type ChaptersData = {
  reportTitle: string;
  reportYear: number;
  source: string;
  /** Page of each priority area's chapter in the annual report PDF. */
  pages: Record<string, number>;
  /** Chapter-opener photo of each priority area in the annual report. */
  photos: Record<string, ChapterPhoto>;
};

/** Source of the "Our goals" text: the Secretary-General's annual report. */
export function loadData(): ChaptersData {
  return {
    reportTitle: priorityAreaReport.reportTitle,
    reportYear: priorityAreaReport.reportYear,
    source: priorityAreaReport.source,
    pages: Object.fromEntries(
      priorityAreaReport.areas.map((area) => [area.priority, area.pdfPage]),
    ),
    photos: Object.fromEntries(
      photos.photos.map(
        ({ priority, src, width, height, caption, placeAndDate, credit }) => [
          priority,
          { src, width, height, caption, placeAndDate, credit },
        ],
      ),
    ),
  };
}
