interface SvgIconProps {
  src: string;
  className?: string;
}

/**
 * Renders an external SVG file using CSS mask-image so Tailwind text color utilities
 * (e.g. text-brand-600, group-hover:text-white) still apply without inlining SVG markup.
 */
export function SvgIcon({ src, className = "h-5 w-5" }: SvgIconProps) {
  return (
    <span
      aria-hidden="true"
      className={`block shrink-0 bg-current ${className}`}
      style={{
        maskImage: `url("${src}")`,
        maskRepeat: "no-repeat",
        maskPosition: "center",
        maskSize: "contain",
        WebkitMaskImage: `url("${src}")`,
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        WebkitMaskSize: "contain",
      }}
    />
  );
}
