"use client";

// Company logo: Dynamic official company logo with static fallback.
export function Logo({
  className = "h-7 w-7",
  alt = "Company Logo",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- dynamic SVG/PNG asset
    <img
      src="/api/company-logo"
      alt={alt}
      width={128}
      height={128}
      className={`inline-block shrink-0 rounded object-contain ${className}`}
      onError={(e) => {
        const target = e.currentTarget as HTMLImageElement;
        if (target.src !== "/logo.png") target.src = "/logo.png";
      }}
    />
  );
}
