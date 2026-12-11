import Image from "next/image";
import { typography } from "@un-eosg/ui/typography";
import { withBasePath } from "@/lib/paths";
import type { PriorityAreaPhoto as Photo } from "@/lib/priority-area-context";

/** Annual-report photo with its printed caption and credit. */
export function PriorityAreaPhoto({
  photo,
  aspect = "aspect-[21/9]",
  sizes = "100vw",
}: {
  photo: Photo;
  aspect?: string;
  sizes?: string;
}) {
  return (
    <figure>
      <div className={`${aspect} overflow-hidden rounded-sm bg-secondary`}>
        <Image
          src={withBasePath(photo.src)}
          alt={photo.caption}
          width={photo.width}
          height={photo.height}
          sizes={sizes}
          className="size-full object-cover"
          style={{ objectPosition: photo.focus }}
        />
      </div>
      <figcaption className={`${typography.caption} mt-2`}>
        {photo.caption}
        {photo.placeAndDate ? ` (${photo.placeAndDate})` : ""}{" "}
        <span className="whitespace-nowrap">{photo.credit}</span>
      </figcaption>
    </figure>
  );
}
