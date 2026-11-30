"use client";

import { Button } from "@/components/ui/button";

/**
 * Send the current page to the printer.
 *
 * The one client boundary on the otherwise server-rendered certificate, hours
 * letter and team print pages, and the only reason they ship JavaScript:
 * `window.print()` has no server equivalent. It is the page's one main action,
 * so it is the green button. It hides itself in print, because a button
 * photographed onto paper is a button nobody can press.
 *
 * The label names what happens, including the outcome most people actually
 * want. "Print" alone reads as "waste paper" to someone who only wants a PDF.
 */
export function PrintButton() {
  return (
    <Button variant="go" onClick={() => window.print()} className="print:hidden">
      Print, or save as PDF
    </Button>
  );
}
