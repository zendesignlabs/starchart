"use client";

/**
 * CardSkeleton — static neobrutalist skeleton blocks for /now dashboard cards.
 *
 * Locked geometry per UI-SPEC §"Skeleton blocks (CardSkeleton, no shimmer)":
 *   - All blocks fill `bg-background-secondary` (#F5F3E7); no border on individual blocks
 *   - Container: aria-busy="true" aria-live="polite" (UI-SPEC §"ARIA contracts")
 *   - NO animation, NO shimmer (subtlety per CONTEXT §"Card states")
 *
 * Variant geometry (verbatim from UI-SPEC):
 *   - sky-now: 1×(24×120px) Sun+Moon line + 3×(16×80px) retros + 1×(16×220px) positions strip
 *   - lunation-cycle: 3×(16×180px) bands + 1×(8×100%) cycle indicator track
 *   - active-aspects: 5 row-height bars at 20×100% with 8px gap
 *   - upcoming-markers: 6 row-height bars at 18×100% with 8px gap
 *
 * Reused by all 4 cards in plans 11-11..14 — single source of truth.
 */

type Variant =
  | "sky-now"
  | "lunation-cycle"
  | "active-aspects"
  | "upcoming-markers";

type Props = {
  variant: Variant;
};

function Block({ height, width }: { height: number; width: number | string }) {
  return (
    <div
      className="bg-background-secondary"
      style={{ height: `${height}px`, width: typeof width === "number" ? `${width}px` : width }}
    />
  );
}

export function CardSkeleton({ variant }: Props) {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-2">
      {variant === "sky-now" && (
        <>
          <Block height={24} width={120} />
          <Block height={16} width={80} />
          <Block height={16} width={80} />
          <Block height={16} width={80} />
          <Block height={16} width={220} />
        </>
      )}
      {variant === "lunation-cycle" && (
        <>
          <Block height={16} width={180} />
          <Block height={16} width={180} />
          <Block height={16} width={180} />
          <Block height={8} width="100%" />
        </>
      )}
      {variant === "active-aspects" && (
        <>
          <Block height={20} width="100%" />
          <Block height={20} width="100%" />
          <Block height={20} width="100%" />
          <Block height={20} width="100%" />
          <Block height={20} width="100%" />
        </>
      )}
      {variant === "upcoming-markers" && (
        <>
          <Block height={18} width="100%" />
          <Block height={18} width="100%" />
          <Block height={18} width="100%" />
          <Block height={18} width="100%" />
          <Block height={18} width="100%" />
          <Block height={18} width="100%" />
        </>
      )}
    </div>
  );
}
