import Image from "next/image";
import { colorFor, initials } from "@/components/avatar";
import { cn } from "@/lib/utils";

/** Box art from BGG, or a colored tile with initials when there is no picture. */
export function GameCover({
  title,
  seed,
  src,
  sizes,
  className,
  initialsClassName,
}: {
  title: string;
  seed: string;
  src: string | null;
  /** `sizes` for next/image; set it to the rendered width. */
  sizes: string;
  className?: string;
  initialsClassName?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden", !src && colorFor(seed), className)}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        <span
          aria-hidden="true"
          className={cn("absolute inset-0 flex items-center justify-center font-heading font-bold", initialsClassName)}
        >
          {initials(title)}
        </span>
      )}
    </div>
  );
}
