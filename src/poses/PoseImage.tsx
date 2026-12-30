import { useState } from "react";
import { PLACEHOLDER_STILL, type BodyMedia, type Pose } from "../content/schema";

interface PoseImageProps {
  pose: Pose;
  /** `poster` is the large picture on the pose page. */
  kind: "thumbnail" | "poster";
  /** The body to show. */
  media?: BodyMedia;
  /** Another picture than the poster. */
  url?: string;
  /** The description, when it is not the pose's own. */
  alt?: string;
}

/** A still of the correct form, or the placeholder when there is none or it does not load. */
export function PoseImage({ pose, kind, media = pose.media, url: other, alt = pose.altText }: PoseImageProps) {
  const [failed, setFailed] = useState(false);
  const poster = kind === "poster";
  const url = failed ? PLACEHOLDER_STILL : (other ?? (poster ? media.posterUrl : media.thumbnailUrl));
  // The placeholder shows no pose, so Wanda's description would be wrong for it.
  const placeholderAlt = poster && alt ? "Placeholder. The picture of this pose is coming later." : "";
  return (
    <img
      src={url}
      alt={url === PLACEHOLDER_STILL ? placeholderAlt : alt}
      loading={poster ? "eager" : "lazy"}
      onError={() => setFailed(true)}
    />
  );
}
