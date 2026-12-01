import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface RefreshIconProps {
  /** Continuously spin the icon (used while a refresh is in flight). */
  isSpinning?: boolean;
  /** Lucide size prop. */
  size?: number;
  className?: string;
}

/**
 * A modern refresh icon with consistent animation across the app.
 *
 * - Smooth hover rotation (subtle tactile feedback)
 * - Continuous spin when `isSpinning` is true
 * - Consistent sizing and colour
 */
export function RefreshIcon({
  isSpinning = false,
  size = 4,
  className,
}: RefreshIconProps) {
  return (
    <RefreshCw
      className={cn(
        `size-[${size}rem] shrink-0`,
        isSpinning ? "animate-spin" : "",
        "transition-transform duration-300 ease-out hover:rotate-90",
        className
      )}
    />
  );
}
