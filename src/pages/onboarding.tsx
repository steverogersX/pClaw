import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Brain,
  Check,
  Compass,
  Copy,
  Loader2,
  Mic,
  MonitorSmartphone,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ModeToggle } from "@/components/mode-toggle";
import { checkHealth } from "@/lib/screenpipe";
import { cn } from "@/lib/utils";

type HealthStatus = "checking" | "online" | "offline";

const STEPS = [
  { id: "welcome", label: "Welcome", caption: "What pClaw is" },
  { id: "engine", label: "Connect engine", caption: "Local capture backend" },
  { id: "grant", label: "Permissions", caption: "Screen, mic & memory" },
  { id: "ready", label: "All set", caption: "Enter pClaw" },
] as const;

const stepVariants = {
  enter: (d: number) => ({ opacity: 0, x: d * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: d * -28 }),
};

function useScreenpipeHealth(active: boolean) {
  const [status, setStatus] = useState<HealthStatus>("checking");
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const run = async () => {
      const h = await checkHealth();
      if (alive) setStatus(h.ok ? "online" : "offline");
    };
    run();
    const id = setInterval(run, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [active]);
  return status;
}

function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }, [command]);

  return (
    <div className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/60 px-3 py-2.5 font-mono text-sm">
      <span className="truncate">
        <span className="select-none text-muted-foreground">$ </span>
        {command}
      </span>
      <button
        onClick={copy}
        className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
        aria-label="Copy command"
      >
        {copied ? (
          <Check className="size-4 text-primary" />
        ) : (
          <Copy className="size-4" />
        )}
      </button>
    </div>
  );
}

export default function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [grants, setGrants] = useState({
    screen: true,
    mic: true,
    memory: true,
  });

  const health = useScreenpipeHealth(step === 1);
  const isLast = step === STEPS.length - 1;

  const go = useCallback(
    (next: number) => {
      setDirection(next > step ? 1 : -1);
      setStep(Math.max(0, Math.min(STEPS.length - 1, next)));
    },
    [step],
  );

  const finish = useCallback(() => {
    localStorage.setItem("pclaw-onboarded", "true");
    navigate("/");
  }, [navigate]);

  return (
    <div className="relative grid min-h-screen w-full overflow-hidden bg-background lg:grid-cols-[460px_1fr]">
      <Atmosphere />

      <BrandPanel step={step} />

      {/* Right: active step */}
      <section className="relative z-10 flex flex-col px-6 py-6 sm:px-12 lg:py-10">
        <header className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Step {step + 1} / {STEPS.length}
          </span>
          <ModeToggle />
        </header>

        <ProgressDots count={STEPS.length} active={step} />

        <div className="relative flex flex-1 items-center">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={STEPS[step].id}
              custom={direction}
              variants={stepVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-xl"
            >
              {step === 0 && <WelcomeStep />}
              {step === 1 && <EngineStep health={health} />}
              {step === 2 && (
                <GrantStep grants={grants} onChange={setGrants} />
              )}
              {step === 3 && <ReadyStep grants={grants} />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer nav */}
        <footer className="flex items-center justify-between pt-6">
          <Button
            variant="ghost"
            onClick={() => go(step - 1)}
            disabled={step === 0}
            className={cn(step === 0 && "pointer-events-none opacity-0")}
          >
            <ArrowLeft className="size-4" /> Back
          </Button>

          {isLast ? (
            <Button size="lg" onClick={finish} className="group gap-2">
              Enter pClaw
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Button>
          ) : (
            <Button size="lg" onClick={() => go(step + 1)} className="group gap-2">
              {step === 0 ? "Get started" : "Continue"}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Button>
          )}
        </footer>
      </section>
    </div>
  );
}

function Atmosphere() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0">
      <div
        className="absolute -left-40 -top-40 size-[36rem] rounded-full opacity-60 blur-3xl"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--primary) 35%, transparent), transparent)",
        }}
      />
      <div
        className="absolute -bottom-52 right-[-10rem] size-[40rem] rounded-full opacity-40 blur-3xl"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--chart-2) 30%, transparent), transparent)",
        }}
      />
      <div className="grain absolute inset-0 opacity-[0.035] mix-blend-overlay dark:opacity-[0.06]" />
    </div>
  );
}

function BrandPanel({ step }: { step: number }) {
  return (
    <aside className="relative z-10 hidden flex-col justify-between border-r border-border/60 bg-card/40 px-10 py-10 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-2.5">
        <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
          <Brain className="size-5" />
        </div>
        <span className="font-display text-xl font-semibold tracking-tight">
          pClaw
        </span>
      </div>

      <div>
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight"
        >
          Your machine
          <br />
          remembers.
          <br />
          <span className="text-primary">Privately.</span>
        </motion.h2>
        <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
          A local memory for everything you&apos;ve seen, said, or heard — captured
          on-device, searchable in an instant. Nothing leaves your computer.
        </p>
      </div>

      <ol className="space-y-1">
        {STEPS.map((s, i) => {
          const state =
            i < step ? "done" : i === step ? "active" : "upcoming";
          return (
            <li key={s.id} className="flex items-center gap-3 py-1.5">
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold transition-colors",
                  state === "done" &&
                    "border-primary bg-primary text-primary-foreground",
                  state === "active" &&
                    "border-primary text-primary",
                  state === "upcoming" &&
                    "border-border text-muted-foreground",
                )}
              >
                {state === "done" ? <Check className="size-3.5" /> : i + 1}
              </span>
              <div className="leading-tight">
                <p
                  className={cn(
                    "text-sm font-medium transition-colors",
                    state === "upcoming" && "text-muted-foreground",
                  )}
                >
                  {s.label}
                </p>
                <p className="text-xs text-muted-foreground">{s.caption}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

function ProgressDots({ count, active }: { count: number; active: number }) {
  return (
    <div className="mt-6 flex gap-1.5 lg:hidden">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "h-1 flex-1 rounded-full transition-colors",
            i <= active ? "bg-primary" : "bg-border",
          )}
        />
      ))}
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
      {children}
    </span>
  );
}

function WelcomeStep() {
  const features = [
    {
      icon: MonitorSmartphone,
      title: "Total recall",
      body: "OCR + audio transcription of your whole day, captured automatically.",
    },
    {
      icon: ShieldCheck,
      title: "Yours alone",
      body: "Everything stays on-device in a local store. No cloud, no accounts.",
    },
    {
      icon: Compass,
      title: "Ask anything",
      body: "Search by what you saw, said, or heard — or let an agent recall it.",
    },
  ];
  return (
    <div>
      <Eyebrow>
        <Compass className="size-3.5" /> Welcome
      </Eyebrow>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
        Let&apos;s set up your memory
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        pClaw turns your screen and audio history into a private, searchable
        memory. Three quick steps and you&apos;re recording.
      </p>

      <div className="mt-8 grid gap-3">
        {features.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.08, duration: 0.4 }}
            className="flex items-start gap-3.5 rounded-xl border border-border bg-card/50 p-4"
          >
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
              <f.icon className="size-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold">{f.title}</p>
              <p className="text-sm text-muted-foreground">{f.body}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function EngineStep({ health }: { health: HealthStatus }) {
  const meta = {
    checking: {
      tone: "muted",
      label: "Looking for the backend…",
      icon: <Loader2 className="size-4 animate-spin" />,
    },
    online: {
      tone: "ok",
      label: "Engine connected",
      icon: <Radio className="size-4" />,
    },
    offline: {
      tone: "down",
      label: "Engine not detected",
      icon: <Radio className="size-4" />,
    },
  }[health];

  return (
    <div>
      <Eyebrow>
        <Radio className="size-3.5" /> The engine
      </Eyebrow>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
        Connect the capture backend
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        pClaw reads from the screenpipe backend running locally on your machine.
        We&apos;ll detect it automatically once it&apos;s recording.
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card/50 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "relative grid size-9 place-items-center rounded-lg",
                meta.tone === "ok" && "bg-primary/15 text-primary",
                meta.tone === "down" && "bg-destructive/10 text-destructive",
                meta.tone === "muted" && "bg-muted text-muted-foreground",
              )}
            >
              {meta.icon}
              {health === "online" && (
                <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-70" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
                </span>
              )}
            </span>
            <div>
              <p className="text-sm font-semibold">{meta.label}</p>
              <p className="font-mono text-xs text-muted-foreground">
                localhost:3030
              </p>
            </div>
          </div>
          <Badge
            variant={health === "online" ? "default" : "secondary"}
            className={cn(health === "offline" && "text-destructive")}
          >
            {health === "online"
              ? "Live"
              : health === "checking"
                ? "Scanning"
                : "Waiting"}
          </Badge>
        </div>

        {health !== "online" && (
          <>
            <Separator className="my-4" />
            <p className="mb-2 text-xs text-muted-foreground">
              Not running yet? Start the backend in a terminal:
            </p>
            <CopyCommand command="npx -y screenpipe@latest record" />
          </>
        )}
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        You can continue now — pClaw keeps watching for the engine in the
        background.
      </p>
    </div>
  );
}

type Grants = { screen: boolean; mic: boolean; memory: boolean };

function GrantStep({
  grants,
  onChange,
}: {
  grants: Grants;
  onChange: (g: Grants) => void;
}) {
  const rows = [
    {
      key: "screen" as const,
      icon: MonitorSmartphone,
      title: "Screen capture",
      body: "Index on-screen text via accessibility + OCR fallback.",
    },
    {
      key: "mic" as const,
      icon: Mic,
      title: "Microphone",
      body: "Transcribe meetings and conversations locally.",
    },
    {
      key: "memory" as const,
      icon: Brain,
      title: "Semantic memory",
      body: "Build a private knowledge layer with a local model. No API keys.",
      accent: true,
    },
  ];
  return (
    <div>
      <Eyebrow>
        <ShieldCheck className="size-3.5" /> Permissions
      </Eyebrow>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
        Choose what to remember
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        Toggle the sources pClaw can use. You can change any of these later from
        settings.
      </p>

      <div className="mt-8 grid gap-3">
        {rows.map((r) => (
          <label
            key={r.key}
            className={cn(
              "flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition-colors",
              grants[r.key]
                ? "border-primary/40 bg-accent/40"
                : "border-border bg-card/50 hover:bg-accent/20",
            )}
          >
            <div
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-lg",
                grants[r.key]
                  ? "bg-primary/15 text-primary"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <r.icon className="size-5" />
            </div>
            <div className="flex-1">
              <p className="flex items-center gap-2 text-sm font-semibold">
                {r.title}
                {r.accent && (
                  <Badge variant="secondary" className="text-[10px]">
                    cognee
                  </Badge>
                )}
              </p>
              <p className="text-sm text-muted-foreground">{r.body}</p>
            </div>
            <Switch
              checked={grants[r.key]}
              onCheckedChange={(v) => onChange({ ...grants, [r.key]: v })}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function ReadyStep({ grants }: { grants: Grants }) {
  const enabled = useMemo(
    () =>
      [
        grants.screen && "screen",
        grants.mic && "microphone",
        grants.memory && "semantic memory",
      ].filter(Boolean) as string[],
    [grants],
  );

  return (
    <div className="text-center sm:text-left">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 220, damping: 16 }}
        className="mx-auto mb-6 grid size-16 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-xl shadow-primary/25 sm:mx-0"
      >
        <Check className="size-8" strokeWidth={2.5} />
      </motion.div>

      <Eyebrow>
        <BadgeCheck className="size-3.5" /> Ready
      </Eyebrow>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
        You&apos;re all set
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        pClaw will quietly build your memory in the background. Open the app
        anytime to search across everything you&apos;ve seen, said, or heard.
      </p>

      <div className="mt-7 flex flex-wrap justify-center gap-2 sm:justify-start">
        {enabled.length ? (
          enabled.map((e) => (
            <Badge key={e} variant="secondary" className="gap-1.5">
              <Check className="size-3 text-primary" />
              {e}
            </Badge>
          ))
        ) : (
          <Badge variant="secondary">capture paused — enable in settings</Badge>
        )}
      </div>
    </div>
  );
}
