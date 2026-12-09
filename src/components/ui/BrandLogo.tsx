import React from "react";

interface BrandLogoProps {
  variant?: "medallion" | "wordmark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandLogo({
  variant = "wordmark",
  size = "md",
  className = "",
}: BrandLogoProps) {
  if (variant === "medallion") {
    const dims =
      size === "lg"
        ? "h-20 w-20 border-[1.5px]"
        : size === "sm"
          ? "h-11 w-11 border"
          : "h-14 w-14 border";

    const oniSize =
      size === "lg"
        ? "text-[26px] leading-[0.88]"
        : size === "sm"
          ? "text-[14px] leading-[0.88]"
          : "text-[18px] leading-[0.88]";

    const homeSize =
      size === "lg"
        ? "text-[9px] tracking-[0.14em]"
        : size === "sm"
          ? "text-[6px] tracking-[0.08em]"
          : "text-[7px] tracking-[0.1em]";

    return (
      <div
        className={`inline-flex flex-col items-center justify-center rounded-full border-[#2F5229]/60 bg-white shadow-sm select-none ${dims} ${className}`}
      >
        <span
          className={`font-brand font-light tracking-[-0.03em] text-[#1A1A1A] ${oniSize}`}
        >
          ONI
        </span>
        <span className={`font-brand font-normal text-[#333333] ${homeSize}`}>
          Homemade
        </span>
      </div>
    );
  }

  const oniText =
    size === "lg"
      ? "text-4xl leading-[0.85]"
      : size === "sm"
        ? "text-2xl leading-[0.85]"
        : "text-3xl leading-[0.85]";

  const subText =
    size === "lg"
      ? "text-xs tracking-[0.18em]"
      : size === "sm"
        ? "text-[9px] tracking-[0.12em]"
        : "text-[11px] tracking-[0.15em]";

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      <span
        className={`font-brand font-light tracking-[-0.03em] text-[#1F1A17] ${oniText}`}
      >
        ONI
      </span>
      <span className={`font-brand font-normal text-[#4A403A] ${subText}`}>
        Homemade
      </span>
    </div>
  );
}
