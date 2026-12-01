import photos from "../../data/priority-area-photos-2025.json";
import report from "../../data/priority-area-introductions-2025.json";

export const priorityAreaReport = report;

export function priorityAreaIntroduction(priority: string) {
  return report.areas.find((area) => area.priority === priority);
}

export type PriorityAreaPhoto = (typeof photos.photos)[number];

/** Chapter-opener photo of the priority area in the 2025 annual report. */
export function priorityAreaPhoto(priority: string) {
  return photos.photos.find((photo) => photo.priority === priority);
}
