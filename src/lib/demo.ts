import { SITE_NAME } from "@/lib/brand";

/**
 * Demo build label.
 * Version scheme: MAJOR.MINOR.PATCH (each 0–99).
 * Patch bumps: 0.1.1 → 0.1.2 → … → 0.1.99 → 0.2.1 (then 0.2.2 …).
 */
export const DEMO_VERSION = "0.1.34";

export function demoLabel() {
  return `${SITE_NAME} demo ${DEMO_VERSION}`;
}
