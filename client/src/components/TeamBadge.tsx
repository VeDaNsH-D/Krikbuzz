const TEAM_ASSETS: Record<string, { src: string; alt: string }> = {
  IND: { src: "/teams/ind.svg", alt: "India flag" },
  AUS: { src: "/teams/aus.svg", alt: "Australia flag" },
  ENG: { src: "/teams/eng.svg", alt: "England flag" },
  SA: { src: "/teams/sa.svg", alt: "South Africa flag" },
  NZ: { src: "/teams/nz.svg", alt: "New Zealand flag" },
  PAK: { src: "/teams/pak.svg", alt: "Pakistan flag" },
  SL: { src: "/teams/sl.svg", alt: "Sri Lanka flag" },
  MI: { src: "/teams/mi.svg", alt: "Mumbai Indians logo" },
  CSK: { src: "/teams/csk.svg", alt: "Chennai Super Kings logo" },
};

interface TeamBadgeProps {
  short: string;
  size?: "sm" | "md" | "lg";
}

export function TeamBadge({ short, size = "sm" }: TeamBadgeProps) {
  const asset = TEAM_ASSETS[short.trim().toUpperCase()];
  const dims =
    size === "lg"
      ? { width: 34, height: 24, radius: 5 }
      : size === "md"
        ? { width: 28, height: 20, radius: 4 }
        : { width: 24, height: 17, radius: 4 };

  if (asset) {
    return (
      <img
        src={asset.src}
        alt={asset.alt}
        className="team-flag-img"
        style={{
          width: dims.width,
          height: dims.height,
          borderRadius: dims.radius,
        }}
      />
    );
  }

  return (
    <span
      className="team-badge"
      style={{
        width: dims.width,
        height: dims.height,
        borderRadius: dims.radius,
      }}
      aria-hidden="true"
    >
      {short.slice(0, 2).toUpperCase()}
    </span>
  );
}
