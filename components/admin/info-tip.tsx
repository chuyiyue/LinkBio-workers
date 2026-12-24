"use client";

import { Popover } from "@base-ui/react/popover";
import { Info } from "lucide-react";

/** Short ⓘ bubble for a longer explanation. Opens downward. */
export function InfoTip({ label, text }: { label: string; text: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        type="button"
        aria-label={label}
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-admin-muted transition-colors hover:bg-admin-tint hover:text-admin-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-focus data-popup-open:bg-admin-tint data-popup-open:text-admin-text"
      >
        <Info className="size-3.5" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="start"
          sideOffset={6}
          collisionAvoidance={{ side: "none" }}
        >
          <Popover.Popup className="z-[80] w-64 max-w-[70vw] rounded-lg bg-admin-elevated p-3 text-xs leading-relaxed text-admin-text shadow-lg ring-1 ring-admin-line outline-none">
            {text}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
