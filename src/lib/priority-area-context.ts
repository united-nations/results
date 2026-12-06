import photos from "../../data/priority-area-photos.json";
import report from "../../data/priority-area-introductions-2025.json";

export const priorityAreaReport = report;

export function priorityAreaIntroduction(priority: string) {
  return report.areas.find((area) => area.priority === priority);
}

/** Source of the photos, web titles and headlines (annual report website). */
export const priorityAreaPhotoReport = {
  year: photos.report.match(/\d{4}$/)?.[0] ?? "",
  url: photos.source,
  pdf: photos.pdf,
};

export type PriorityAreaPhoto = (typeof photos.photos)[number];

/** Chapter photo of the priority area in the Annual Report 2026 (website). */
export function priorityAreaPhoto(priority: string) {
  return photos.photos.find((photo) => photo.priority === priority);
}

/** The area's chapter in the Annual Report 2026 PDF (page from the report website). */
export function priorityAreaReportHref(priority: string) {
  const page = priorityAreaPhoto(priority)?.pdfPage;
  return page ? `${photos.pdf}#page=${page}` : photos.pdf;
}
