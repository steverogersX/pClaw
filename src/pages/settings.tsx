import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Cable,
  Check,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  HardDrive,
  Info,
  Loader2,
  Monitor,
  Palette,
  Plus,
  RotateCcw,
  Shield,
  Sparkle,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ModeToggle } from "@/components/mode-toggle";
import { useTheme } from "@/components/theme-provider";
import { useAgentStatus } from "@/hooks/use-agent-status";
import { SettingRow, SettingsPanel } from "@/components/settings/settings-ui";
import { StoragePanel } from "@/components/settings/storage-panel";
import { cn } from "@/lib/utils";

const NAV = [
  { id: "profile", label: "Profile", icon: User },
  { id: "capture", label: "Capture", icon: Monitor },
  { id: "ai", label: "AI & Memory", icon: Sparkle },
  { id: "storage", label: "Storage", icon: HardDrive },
  { id: "connection", label: "Connection", icon: Cable },
  { id: "privacy", label: "Privacy", icon: Shield },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "about", label: "About", icon: Info },
] as const;

type SectionId = (typeof NAV)[number]["id"];

function SecretInput({
  defaultValue,
  placeholder,
}: {
  defaultValue?: string;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative w-72">
      <Input
        type={show ? "text" : "password"}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="pr-16 font-mono text-xs"
      />
      <div className="absolute right-1 top-1/2 flex -translate-y-1/2">
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide" : "Show"}
        >
          {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground"
          onClick={() => {
            if (defaultValue) navigator.clipboard?.writeText(defaultValue);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          }}
          aria-label="Copy"
        >
          {copied ? (
            <Check className="size-3.5 text-primary" />
          ) : (
            <Copy className="size-3.5" />
          )}
        </Button>
      </div>
    </div>
  );
}

function AppExclusions() {
  const [apps, setApps] = useState(["1Password", "Banking", "Messages"]);
  const [val, setVal] = useState("");
  const add = () => {
    const v = val.trim();
    if (v && !apps.includes(v)) setApps([...apps, v]);
    setVal("");
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {apps.length ? (
          apps.map((a) => (
            <Badge key={a} variant="secondary" className="gap-1 pr-1">
              {a}
              <button
                onClick={() => setApps(apps.filter((x) => x !== a))}
                className="rounded-sm text-muted-foreground hover:text-foreground"
                aria-label={`Remove ${a}`}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">
            No apps excluded.
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="App or window name…"
          className="h-9 max-w-xs"
        />
        <Button variant="outline" size="sm" onClick={add} className="gap-1.5">
          <Plus className="size-4" /> Add
        </Button>
      </div>
    </div>
  );
}

function ProfilePanel() {
  return (
    <SettingsPanel
      title="Profile"
      description="Your identity in pClaw. Your name also labels you in speaker identification."
    >
      <SettingRow label="Avatar" description="Shown across the app.">
        <div className="flex items-center gap-3">
          <Avatar className="size-12">
            <AvatarFallback className="bg-primary/15 font-semibold text-primary">
              BW
            </AvatarFallback>
          </Avatar>
          <Button variant="outline" size="sm">
            Change
          </Button>
        </div>
      </SettingRow>
      <SettingRow label="Name" htmlFor="name" stacked>
        <Input id="name" defaultValue="Bruce Wayne" className="max-w-xs" />
      </SettingRow>
      <SettingRow label="Email" htmlFor="email" stacked>
        <Input
          id="email"
          type="email"
          defaultValue="bruce@wayne.enterprises"
          className="max-w-xs"
        />
      </SettingRow>
    </SettingsPanel>
  );
}

function CapturePanel() {
  return (
    <div className="space-y-6">
      <SettingsPanel
        title="Capture"
        description="Choose what pClaw records. Everything is processed and stored locally."
      >
        <SettingRow
          label="Screen capture"
          description="Index on-screen text via accessibility, with OCR fallback."
        >
          <Switch defaultChecked />
        </SettingRow>
        <SettingRow
          label="Microphone"
          description="Transcribe meetings and conversations on-device."
        >
          <Switch defaultChecked />
        </SettingRow>
        <SettingRow
          label="UI monitoring"
          description="Capture UI elements for richer, structured context."
        >
          <Switch defaultChecked />
        </SettingRow>
        <SettingRow label="Monitor" description="Which display to record.">
          <Select defaultValue="all">
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All monitors</SelectItem>
              <SelectItem value="primary">Primary display</SelectItem>
            </SelectContent>
          </Select>
        </SettingRow>
        <SettingRow label="Audio device" description="Input source for transcription.">
          <Select defaultValue="default">
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">System default</SelectItem>
              <SelectItem value="mic">Microphone Array (Realtek)</SelectItem>
            </SelectContent>
          </Select>
        </SettingRow>
      </SettingsPanel>

      <SettingsPanel
        title="Excluded apps"
        description="Windows matching these names are never recorded."
      >
        <SettingRow label="Ignored windows" stacked>
          <AppExclusions />
        </SettingRow>
      </SettingsPanel>
    </div>
  );
}

function AiPanel() {
  const [provider, setProvider] = useState("native-ollama");
  const [ctx, setCtx] = useState([8000]);
  const needsKey = provider === "openai" || provider === "custom";
  return (
    <div className="space-y-6">
      <SettingsPanel
        title="AI & Memory"
        description="The model that answers your questions and builds memory."
      >
        <SettingRow label="Provider" description="Where inference runs.">
          <Select value={provider} onValueChange={setProvider}>
            <SelectTrigger className="w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="native-ollama">Ollama (local)</SelectItem>
              <SelectItem value="openai">OpenAI</SelectItem>
              <SelectItem value="screenpipe-cloud">screenpipe cloud</SelectItem>
              <SelectItem value="custom">Custom (OpenAI-compatible)</SelectItem>
            </SelectContent>
          </Select>
        </SettingRow>
        <SettingRow label="Model" htmlFor="model">
          <Input
            id="model"
            defaultValue="llama3.2"
            className="w-52"
          />
        </SettingRow>
        {(provider === "custom" || provider === "native-ollama") && (
          <SettingRow label="Base URL" htmlFor="aiurl">
            <Input
              id="aiurl"
              defaultValue="http://localhost:11434/v1"
              className="w-72 font-mono text-xs"
            />
          </SettingRow>
        )}
        {needsKey && (
          <SettingRow label="API key" stacked>
            <SecretInput placeholder="sk-…" />
          </SettingRow>
        )}
        <SettingRow
          label="Max context"
          description="Characters of memory sent to the model per query."
        >
          <div className="flex w-60 items-center gap-3">
            <Slider
              value={ctx}
              onValueChange={setCtx}
              min={2000}
              max={32000}
              step={1000}
            />
            <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
              {(ctx[0] / 1000).toFixed(0)}k
            </span>
          </div>
        </SettingRow>
        <SettingRow label="Custom prompt" stacked>
          <Textarea
            rows={3}
            defaultValue="You are pClaw, a private memory assistant. Answer from the user's local screen and audio history."
            className="max-w-xl resize-none text-sm"
          />
        </SettingRow>
      </SettingsPanel>

      <SettingsPanel
        title="Semantic memory"
        description="An optional local knowledge layer (cognee) for deeper recall."
      >
        <SettingRow
          label="Embedded local LLM"
          description="Run a small model in-process for summarization."
        >
          <Switch defaultChecked />
        </SettingRow>
        <SettingRow
          label="Semantic memory (cognee)"
          description="Build a private knowledge graph from your captures. No API keys."
        >
          <Switch defaultChecked />
        </SettingRow>
      </SettingsPanel>
    </div>
  );
}

function ConnectionPanel() {
  const { running, checking, retry } = useAgentStatus();
  return (
    <SettingsPanel
      title="Connection"
      description="How pClaw talks to the local screenpipe backend."
    >
      <SettingRow
        label="Local agent"
        description="The capture daemon serving the local API."
      >
        <div className="flex items-center gap-3">
          <Badge
            variant={running ? "default" : "secondary"}
            className={cn("gap-1.5", !running && "text-muted-foreground")}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                running ? "bg-primary-foreground" : "bg-amber-500",
              )}
            />
            {running ? "Running" : "Not running"}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={retry}
            disabled={checking}
            className="gap-1.5"
          >
            {checking ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RotateCcw className="size-4" />
            )}
            {checking ? "Checking…" : "Retry"}
          </Button>
        </div>
      </SettingRow>
      <SettingRow
        label="API key"
        description="Bearer token for authenticated API access."
        stacked
      >
        <SecretInput defaultValue="sp_live_8f3a92c1b7e04d6f" />
      </SettingRow>
      <SettingRow label="Port" htmlFor="port">
        <Input id="port" defaultValue="3030" className="w-28 font-mono text-xs" />
      </SettingRow>
      <SettingRow label="Data directory" description="Where captures are stored." stacked>
        <div className="flex max-w-md gap-2">
          <Input
            defaultValue="C:\Users\pavan\.screenpipe"
            className="font-mono text-xs"
          />
          <Button variant="outline" size="icon" aria-label="Open folder">
            <FolderOpen className="size-4" />
          </Button>
        </div>
      </SettingRow>
    </SettingsPanel>
  );
}

function PrivacyPanel() {
  return (
    <div className="space-y-6">
      <SettingsPanel
        title="Privacy"
        description="You own your data. Nothing leaves your device unless you enable a cloud provider."
      >
        <SettingRow
          label="PII redaction"
          description="Automatically blur sensitive text and images on capture."
        >
          <Switch />
        </SettingRow>
        <SettingRow
          label="Anonymous analytics"
          description="Send only error-level diagnostics. No content."
        >
          <Switch />
        </SettingRow>
        <SettingRow label="Retention" description="Auto-delete captures older than this.">
          <Select defaultValue="forever">
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 days</SelectItem>
              <SelectItem value="30">30 days</SelectItem>
              <SelectItem value="90">90 days</SelectItem>
              <SelectItem value="forever">Keep forever</SelectItem>
            </SelectContent>
          </Select>
        </SettingRow>
      </SettingsPanel>

      <SettingsPanel
        title="Danger zone"
        description="Irreversible actions."
      >
        <SettingRow
          label="Clear all data"
          description="Permanently delete every capture, transcript, and memory."
        >
          <Button variant="destructive" size="sm" className="gap-1.5">
            <Trash2 className="size-4" /> Clear data
          </Button>
        </SettingRow>
      </SettingsPanel>
    </div>
  );
}

function AppearancePanel() {
  const { theme, setTheme } = useTheme();
  return (
    <SettingsPanel title="Appearance" description="Make pClaw yours.">
      <SettingRow label="Theme" description="Light, dark, or follow your system.">
        <Select
          value={theme}
          onValueChange={(v) => setTheme(v as "light" | "dark" | "system")}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="light">Light</SelectItem>
            <SelectItem value="dark">Dark</SelectItem>
            <SelectItem value="system">System</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>
    </SettingsPanel>
  );
}

function AboutPanel() {
  return (
    <SettingsPanel title="About" description="Version and updates.">
      <SettingRow label="Version" description="pClaw desktop">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono">
            0.1.0
          </Badge>
        </div>
      </SettingRow>
      <SettingRow label="Updates" description="You're on the latest version.">
        <Button variant="outline" size="sm">
          Check for updates
        </Button>
      </SettingRow>
      <SettingRow label="Onboarding" description="Re-run the first-time setup flow.">
        <Button asChild variant="outline" size="sm">
          <Link to="/onboarding">Replay</Link>
        </Button>
      </SettingRow>
    </SettingsPanel>
  );
}

const PANELS: Record<SectionId, React.ReactNode> = {
  profile: <ProfilePanel />,
  capture: <CapturePanel />,
  ai: <AiPanel />,
  storage: <StoragePanel />,
  connection: <ConnectionPanel />,
  privacy: <PrivacyPanel />,
  appearance: <AppearancePanel />,
  about: <AboutPanel />,
};

export default function Settings() {
  const [active, setActive] = useState<SectionId>("profile");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            aria-label="Back"
          >
            <Link to="/">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <span className="font-display text-base font-semibold tracking-tight">
            Settings
          </span>
        </div>
        <ModeToggle />
      </header>

      <div className="mx-auto flex max-w-5xl gap-8 px-4 py-8">
        <nav className="sticky top-20 hidden h-fit w-52 shrink-0 flex-col gap-0.5 sm:flex">
          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => setActive(item.id)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                active === item.id
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
              )}
            >
              <item.icon
                className={cn(
                  "size-4",
                  active === item.id && "text-primary",
                )}
              />
              {item.label}
            </button>
          ))}
        </nav>

        <main className="min-w-0 flex-1 pb-16">{PANELS[active]}</main>
      </div>
    </div>
  );
}
