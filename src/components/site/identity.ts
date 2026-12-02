import photos from "../../../data/priority-area-photos.json";
import { vividColors } from "@/components/look";

export type StripSegment = { name: string; color: string };

/** The nine Secretariat priority areas in annual-report order, with their
 * short web titles and the vivid data colours of the results views. */
export const areaSegments: readonly StripSegment[] = photos.photos.map(
  (photo) => ({
    name: photo.webTitle,
    color: vividColors[photo.priority],
  }),
);

/** The 17 Sustainable Development Goals with their official colours. */
export const sdgSegments: readonly StripSegment[] = [
  ["No Poverty", "#e5243b"],
  ["Zero Hunger", "#dda63a"],
  ["Good Health and Well-being", "#4c9f38"],
  ["Quality Education", "#c5192d"],
  ["Gender Equality", "#ff3a21"],
  ["Clean Water and Sanitation", "#26bde2"],
  ["Affordable and Clean Energy", "#fcc30b"],
  ["Decent Work and Economic Growth", "#a21942"],
  ["Industry, Innovation and Infrastructure", "#fd6925"],
  ["Reduced Inequalities", "#dd1367"],
  ["Sustainable Cities and Communities", "#fd9d24"],
  ["Responsible Consumption and Production", "#bf8b2e"],
  ["Climate Action", "#3f7e44"],
  ["Life Below Water", "#0a97d9"],
  ["Life on Land", "#56c02b"],
  ["Peace, Justice and Strong Institutions", "#00689d"],
  ["Partnerships for the Goals", "#19486a"],
].map(([name, color], index) => ({ name: `${index + 1}. ${name}`, color }));
