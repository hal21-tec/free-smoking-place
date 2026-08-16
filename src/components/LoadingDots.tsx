"use client";

type Props = {
  label: string;
  className?: string;
};

/** Label + three dots that blink in sequence while loading. */
export function LoadingDots({ label, className }: Props) {
  return (
    <span className={className ? `inline-flex items-baseline ${className}` : "inline-flex items-baseline"}>
      <span>{label}</span>
      <span className="loading-dots" aria-hidden="true">
        <span>.</span>
        <span>.</span>
        <span>.</span>
      </span>
    </span>
  );
}
