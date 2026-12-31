import { useState } from "react";
import { PLACEHOLDER_STILL, type BodyMedia, type Pose } from "../content/schema";
import { useSettings } from "../settings";

interface PoseImageProps {
  pose: Pose;
  /** `poster` is the large picture on the pose page. */
  kind: "thumbnail" | "poster";
  /** The body to show, when it is not the one that the learner chose. */
  media?: BodyMedia;
  /** Another picture than the poster. */
  url?: string;
  /** The description, when it is not the pose's own. */
  alt?: string;
  /** Shows the description as text while there is no picture, because a flash card is about nothing without one. */
  describe?: boolean;
}

/** A still of the correct form, or the placeholder when there is none or it does not load. */
export function PoseImage({ pose, kind, media: shown, url: other, alt = pose.altText, describe }: PoseImageProps) {
  const [failed, setFailed] = useState<string>();
  const { body } = useSettings();
  const media = shown ?? (body === "male" ? pose.media : pose.media.female);
  const poster = kind === "poster";
  const wanted = other ?? (poster ? media.posterUrl : media.thumbnailUrl);
  const url = failed === wanted ? PLACEHOLDER_STILL : wanted;
  // The placeholder shows no pose, so Wanda's description would be wrong for it.
  const placeholderAlt = poster && alt ? "Placeholder. The picture of this pose is coming later." : "";
  const image = (
    <img
      src={url}
      alt={url === PLACEHOLDER_STILL ? placeholderAlt : alt}
      loading={poster ? "eager" : "lazy"}
      onError={() => setFailed(wanted)}
    />
  );
  if (!describe || url !== PLACEHOLDER_STILL) return image;
  return (
    <>
      {image}
      <p className="picture-text">{alt}</p>
    </>
  );
}
