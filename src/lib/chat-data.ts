export type TimelineKind = "screen" | "audio" | "window";

export type TimelineEntry = {
  id: string;
  /** minutes since midnight — lets the view sort/label dynamically */
  at: number;
  kind: TimelineKind;
  title: string;
  detail: string;
  app: string;
};

const t = (h: number, m: number) => h * 60 + m;

// Mock capture feed for "today". Rendered dynamically and sorted by time.
export const TODAY_TIMELINE: TimelineEntry[] = [
  {
    id: "t1",
    at: t(9, 14),
    kind: "screen",
    title: "Reviewed the Q3 roadmap",
    detail: "Scanned the product roadmap and left two comments.",
    app: "Notion",
  },
  {
    id: "t2",
    at: t(10, 4),
    kind: "audio",
    title: "Standup call",
    detail: "Team discussed the auth migration and pricing alignment.",
    app: "Zoom",
  },
  {
    id: "t3",
    at: t(11, 22),
    kind: "window",
    title: "Figma feedback from Maya",
    detail: "She flagged the spacing on the hero section.",
    app: "Figma",
  },
  {
    id: "t4",
    at: t(13, 15),
    kind: "screen",
    title: "Hit a terminal error",
    detail: "EADDRINUSE on port 3030 while starting the dev server.",
    app: "VS Code",
  },
  {
    id: "t5",
    at: t(14, 11),
    kind: "screen",
    title: "Looked at a pricing table",
    detail: "Three tiers — Starter, Pro, Scale — Pro highlighted at $29/mo.",
    app: "Chrome",
  },
  {
    id: "t6",
    at: t(15, 40),
    kind: "audio",
    title: "Client call",
    detail: "They asked for CSV export and a dark theme before launch.",
    app: "Google Meet",
  },
  {
    id: "t7",
    at: t(16, 30),
    kind: "window",
    title: "Links shared in Slack",
    detail: "Three articles about local-first app architecture.",
    app: "Slack",
  },
];
