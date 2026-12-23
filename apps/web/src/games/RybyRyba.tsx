import type { RybySpeciesId } from "@kwadrans/games";
import { FISH_BOX, type FishPose, fishShapes, pathOf } from "./rybyLook.ts";

/** Ryba jako SVG: album, wynik i karty. `length` to długość ryby w px, `silhouette` maluje ją jednym kolorem. */
export function Ryba({ id, length, pose, silhouette }: { id: RybySpeciesId; length: number; pose?: FishPose; silhouette?: string }) {
  const { x, y, width, height } = FISH_BOX;
  return (
    <svg viewBox={`${x} ${y} ${width} ${height}`} width={(length * width) / 100} height={(length * height) / 100} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {fishShapes(id, pose, silhouette).map((shape, i) =>
        shape.paint === "fill" ? (
          <path key={i} d={pathOf(shape)} fill={shape.color} opacity={shape.alpha} />
        ) : (
          <path key={i} d={pathOf(shape)} fill="none" stroke={shape.color} strokeWidth={shape.width} opacity={shape.alpha} />
        ),
      )}
    </svg>
  );
}
