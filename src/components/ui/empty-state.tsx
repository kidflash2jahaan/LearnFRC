import * as React from "react";
import { cn } from "@/lib/utils";
import { Led } from "@/components/ui/led";

/**
 * An honest empty state: a dashed edge, an LED that is still off, one line
 * saying what is empty, one saying how to fill it, and at most one action.
 * Never invent rows to make an empty list look busy.
 *
 *   <EmptyState
 *     title="No bookmarks yet"
 *     action={<Link className="btn btn--line btn--sm" href="/guides">Browse the lessons</Link>}
 *   >
 *     Bookmark a lesson from its page and it shows up here.
 *   </EmptyState>
 */
export function EmptyState({
  title,
  children,
  action,
  className,
  as: Tag = "div",
}: {
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  as?: "div" | "section" | "li";
}) {
  return (
    <Tag className={cn("empty", className)}>
      <Led />
      <div>
        <p className="empty__title">{title}</p>
        {children ? <div className="empty__body">{children}</div> : null}
      </div>
      {action ? <div className="empty__act">{action}</div> : null}
    </Tag>
  );
}
