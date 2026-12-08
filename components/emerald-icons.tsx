import * as React from "react";

export type EmeraldIconProps = React.SVGProps<SVGSVGElement>;

const iconRoot = "/emerald/icons/";

function IconArtwork({ source, ...props }: EmeraldIconProps & { source: string }) {
  const isLabelled = Boolean(props["aria-label"] || props["aria-labelledby"]);

  return (
    <svg
      viewBox="0 0 256 256"
      fill="none"
      focusable="false"
      {...props}
      aria-hidden={isLabelled ? undefined : true}
    >
      <image
        href={iconRoot + source}
        x="0"
        y="0"
        width="256"
        height="256"
        preserveAspectRatio="xMidYMid meet"
        pointerEvents="none"
      />
    </svg>
  );
}

export function EmeraldHomeIcon(props: EmeraldIconProps) {
  return <IconArtwork source="nav-home.png" {...props} />;
}

export function EmeraldRoomsIcon(props: EmeraldIconProps) {
  return <IconArtwork source="nav-rooms.png" {...props} />;
}

export function EmeraldLibraryIcon(props: EmeraldIconProps) {
  return <IconArtwork source="nav-library.png" {...props} />;
}

export function EmeraldNowPlayingIcon(props: EmeraldIconProps) {
  return <IconArtwork source="nav-now-playing.png" {...props} />;
}

export function EmeraldNavFavouritesIcon(props: EmeraldIconProps) {
  return <IconArtwork source="nav-favourites.png" {...props} />;
}

export function EmeraldFavouritesIcon({ className, ...props }: EmeraldIconProps) {
  const filled = className?.split(/\s+/).includes("is-filled");
  return (
    <IconArtwork
      source={filled ? "favourite-filled.png" : "favourite-outline.png"}
      className={className}
      {...props}
    />
  );
}

export function EmeraldSearchIcon(props: EmeraldIconProps) {
  return <IconArtwork source="search.png" {...props} />;
}

export function EmeraldAddIcon(props: EmeraldIconProps) {
  return <IconArtwork source="add.png" {...props} />;
}

export function EmeraldMenuIcon(props: EmeraldIconProps) {
  return <IconArtwork source="menu.png" {...props} />;
}

export function EmeraldPlayIcon(props: EmeraldIconProps) {
  return <IconArtwork source="play.png" {...props} />;
}

export function EmeraldPauseIcon(props: EmeraldIconProps) {
  return <IconArtwork source="pause.png" {...props} />;
}

export function EmeraldBack15Icon(props: EmeraldIconProps) {
  return <IconArtwork source="skip-back.png" {...props} />;
}

export function EmeraldForward15Icon(props: EmeraldIconProps) {
  return <IconArtwork source="skip-forward.png" {...props} />;
}

export function EmeraldSpeedIcon(props: EmeraldIconProps) {
  return <IconArtwork source="speed.png" {...props} />;
}

export function EmeraldSleepTimerIcon(props: EmeraldIconProps) {
  return <IconArtwork source="sleep-timer.png" {...props} />;
}

export function EmeraldQueueIcon(props: EmeraldIconProps) {
  return <IconArtwork source="queue.png" {...props} />;
}

export function EmeraldBackIcon(props: EmeraldIconProps) {
  return <IconArtwork source="back.png" {...props} />;
}

export function EmeraldDownloadIcon(props: EmeraldIconProps) {
  return <IconArtwork source="download.png" {...props} />;
}

export function EmeraldUploadIcon(props: EmeraldIconProps) {
  return <IconArtwork source="upload.png" {...props} />;
}
