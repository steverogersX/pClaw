export type ChatSummary = {
  id: string;
  title: string;
  preview: string;
};

export type ChatGroup = {
  label: string;
  chats: ChatSummary[];
};

export type MemorySource = {
  kind: "screen" | "audio" | "window";
  label: string;
  meta: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: string;
  sources?: MemorySource[];
};

export const CHAT_HISTORY: ChatGroup[] = [
  {
    label: "Today",
    chats: [
      {
        id: "1",
        title: "Where did I see the pricing table?",
        preview: "You viewed it in Chrome around 2pm…",
      },
      {
        id: "2",
        title: "Summary of standup call",
        preview: "The team discussed the auth migration…",
      },
    ],
  },
  {
    label: "Yesterday",
    chats: [
      {
        id: "3",
        title: "Figma feedback from Maya",
        preview: "She mentioned spacing on the hero…",
      },
      {
        id: "4",
        title: "That error in the terminal",
        preview: "EADDRINUSE on port 3030…",
      },
    ],
  },
  {
    label: "Previous 7 days",
    chats: [
      {
        id: "5",
        title: "Links shared in Slack",
        preview: "Three articles about local-first apps…",
      },
      {
        id: "6",
        title: "Recall the demo script",
        preview: "Open with the onboarding flow…",
      },
      {
        id: "7",
        title: "What did the client ask for?",
        preview: "Export to CSV and a dark theme…",
      },
    ],
  },
];

export const SAMPLE_THREAD: ChatMessage[] = [
  {
    id: "m1",
    role: "user",
    content: "What was that pricing table I looked at this afternoon?",
    time: "2:46 PM",
  },
  {
    id: "m2",
    role: "assistant",
    content:
      "You opened a pricing page in Chrome at around 2:11 PM. It showed three tiers — Starter, Pro, and Scale — with Pro highlighted at $29/mo. There was also a note about annual billing saving two months.",
    time: "2:46 PM",
    sources: [
      { kind: "screen", label: "Chrome — Pricing", meta: "2:11 PM · OCR" },
      { kind: "window", label: "stripe.com/pricing", meta: "viewed 4 min" },
    ],
  },
  {
    id: "m3",
    role: "user",
    content: "Did anyone mention it on the standup call?",
    time: "2:47 PM",
  },
  {
    id: "m4",
    role: "assistant",
    content:
      "Yes — during the 10:00 AM standup, Maya brought up aligning our own pricing with that structure. She suggested matching the Pro tier and revisiting it after the launch.",
    time: "2:47 PM",
    sources: [
      { kind: "audio", label: "Standup call", meta: "10:04 AM · transcript" },
    ],
  },
];

export const SUGGESTIONS = [
  "Summarize what I worked on today",
  "Find the link Maya shared yesterday",
  "What did I say in my last meeting?",
  "Recall the error from this morning",
];
