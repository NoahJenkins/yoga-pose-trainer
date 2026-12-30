import { useState } from "react";
import { PLACEHOLDER_STILL, type Pose } from "../content/schema";

interface PoseImageProps {
  pose: Pose;
  /** `poster` is the large picture on the pose page. */
  kind: "thumbnail" | "poster";
}

/** A still of the correct form, or the placeholder when there is none or it does not load. */
export function PoseImage({ pose, kind }: PoseImageProps) {
  const [failed, setFailed] = useState(false);
  const poster = kind === "poster";
  const url = failed ? PLACEHOLDER_STILL : poster ? pose.media.posterUrl : pose.media.thumbnailUrl;
  // The placeholder shows no pose, so Wanda's description would be wrong for it.
  const placeholderAlt = poster ? "Placeholder. The picture of this pose is coming later." : "";
  return (
    <img
      src={url}
      alt={url === PLACEHOLDER_STILL ? placeholderAlt : pose.altText}
      loading={poster ? "eager" : "lazy"}
      onError={() => setFailed(true)}
    />
  );
}
