import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { Label, Pie, PieChart } from "recharts";
import {
  AlertTriangle,
  Clock,
  Files,
  HardDrive,
  Image,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { SettingRow, SettingsPanel } from "@/components/settings/settings-ui";
import {
  ScreenpipeError,
  compactDatabase,
  deleteAllData,
  evictMedia,
  getMediaUsage,
  getRetentionStatus,
} from "@/lib/screenpipe";
import { cn } from "@/lib/utils";

function human(bytes?: number) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${units[i]}`;
}

function errMsg(e: unknown) {
  if (e instanceof ScreenpipeError)
    return e.status ? `${e.status}: ${e.message}` : e.message;
  return e instanceof Error ? e.message : String(e);
}

const chartConfig = {
  recent: { label: "Last 7 days", color: "var(--primary)" },
  mid: { label: "7–30 days", color: "var(--chart-3)" },
  old: { label: "Older than 30 days", color: "var(--chart-4)" },
} satisfies ChartConfig;

const STORAGE_KEY = ["storage"] as const;
const epochIso = new Date(0).toISOString();

export function StoragePanel() {
  const qc = useQueryClient();

  const results = useQueries({
    queries: [
      { queryKey: [...STORAGE_KEY, "media", 0], queryFn: () => getMediaUsage(0) },
      { queryKey: [...STORAGE_KEY, "media", 7], queryFn: () => getMediaUsage(7) },
      { queryKey: [...STORAGE_KEY, "media", 30], queryFn: () => getMediaUsage(30) },
      { queryKey: [...STORAGE_KEY, "retention"], queryFn: getRetentionStatus },
    ],
  });
  const [total, older7, older30, retention] = results;

  const isLoading = results.some((r) => r.isLoading);
  const error = results.find((r) => r.error)?.error;

  const invalidate = () => qc.invalidateQueries({ queryKey: STORAGE_KEY });
  const onError = (label: string) => (e: unknown) =>
    toast.error(label, { description: errMsg(e) });

  const evictAll = useMutation({
    mutationFn: () => evictMedia(),
    onSuccess: () => {
      toast.success("Media files deleted");
      invalidate();
    },
    onError: onError("Couldn't delete media"),
  });

  const evictOld = useMutation({
    mutationFn: () =>
      evictMedia({
        start: epochIso,
        end: new Date(Date.now() - 30 * 86_400_000).toISOString(),
      }),
    onSuccess: () => {
      toast.success("Old media deleted");
      invalidate();
    },
    onError: onError("Couldn't delete old media"),
  });

  const compact = useMutation({
    mutationFn: compactDatabase,
    onSuccess: () => {
      toast.success("Database compacted");
      invalidate();
    },
    onError: onError("Couldn't compact database"),
  });

  const wipe = useMutation({
    mutationFn: deleteAllData,
    onSuccess: () => {
      toast.success("All data deleted");
      invalidate();
    },
    onError: onError("Couldn't delete data"),
  });

  const totalBytes = total.data?.bytes ?? 0;
  const recentBytes = Math.max(totalBytes - (older7.data?.bytes ?? 0), 0);
  const midBytes = Math.max(
    (older7.data?.bytes ?? 0) - (older30.data?.bytes ?? 0),
    0,
  );
  const oldBytes = older30.data?.bytes ?? 0;

  const pieData = [
    { key: "recent", label: "Last 7 days", bytes: recentBytes, fill: "var(--color-recent)" },
    { key: "mid", label: "7–30 days", bytes: midBytes, fill: "var(--color-mid)" },
    { key: "old", label: "Older than 30 days", bytes: oldBytes, fill: "var(--color-old)" },
  ].filter((d) => d.bytes > 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Storage
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Media captured on this device, and how to free space. Live from the
          local agent.
        </p>
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="size-5 text-destructive" />
            <div>
              <p className="text-sm font-medium">Couldn&apos;t load storage</p>
              <p className="text-xs text-muted-foreground">{errMsg(error)}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={invalidate} className="gap-1.5">
            <RotateCcw className="size-4" /> Retry
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="flex items-center justify-center rounded-xl border border-border bg-card/40 p-4">
            {isLoading ? (
              <Skeleton className="size-[180px] rounded-full" />
            ) : totalBytes === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No media stored.
              </div>
            ) : (
              <ChartContainer
                config={chartConfig}
                className="mx-auto aspect-square w-full max-w-[220px]"
              >
                <PieChart>
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent nameKey="label" hideLabel />}
                  />
                  <Pie
                    data={pieData}
                    dataKey="bytes"
                    nameKey="label"
                    innerRadius={62}
                    outerRadius={92}
                    strokeWidth={3}
                    paddingAngle={2}
                  >
                    <Label
                      content={({ viewBox }) => {
                        if (!viewBox || !("cx" in viewBox)) return null;
                        return (
                          <text
                            x={viewBox.cx}
                            y={viewBox.cy}
                            textAnchor="middle"
                            dominantBaseline="middle"
                          >
                            <tspan
                              x={viewBox.cx}
                              y={viewBox.cy}
                              className="fill-foreground font-display text-2xl font-semibold"
                            >
                              {human(totalBytes)}
                            </tspan>
                            <tspan
                              x={viewBox.cx}
                              y={(viewBox.cy ?? 0) + 22}
                              className="fill-muted-foreground text-xs"
                            >
                              media
                            </tspan>
                          </text>
                        );
                      }}
                    />
                  </Pie>
                </PieChart>
              </ChartContainer>
            )}
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <StatTile
                icon={Image}
                label="Media"
                value={human(total.data?.bytes)}
                loading={isLoading}
              />
              <StatTile
                icon={Files}
                label="Files"
                value={total.data ? String(total.data.file_count) : "—"}
                loading={isLoading}
              />
              <StatTile
                icon={Clock}
                label="Retention"
                value={
                  retention.data
                    ? retention.data.enabled
                      ? `${retention.data.retention_days}d`
                      : "Off"
                    : "—"
                }
                loading={isLoading}
              />
            </div>

            <div className="divide-y divide-border rounded-xl border border-border bg-card/40">
              <BreakdownRow color="bg-primary" label="Last 7 days" bytes={recentBytes} total={totalBytes} loading={isLoading} />
              <BreakdownRow color="bg-chart-3" label="7–30 days" bytes={midBytes} total={totalBytes} loading={isLoading} />
              <BreakdownRow color="bg-chart-4" label="Older than 30 days" bytes={oldBytes} total={totalBytes} loading={isLoading} />
            </div>
          </div>
        </div>
      )}

      <SettingsPanel
        title="Manage storage"
        description="Frame screenshots can be removed without losing searchable text."
      >
        {oldBytes > 0 && (
          <SettingRow
            label="Delete media older than 30 days"
            description="Free space while keeping recent captures."
          >
            <ActionButton
              variant="outline"
              icon={Clock}
              label="Delete old"
              size={human(oldBytes)}
              pending={evictOld.isPending}
              confirmTitle="Delete media older than 30 days?"
              confirmBody="Screenshot frames older than 30 days will be permanently removed. Transcripts and OCR text stay searchable."
              onConfirm={() => evictOld.mutate()}
            />
          </SettingRow>
        )}
        <SettingRow
          label="Delete all media"
          description="Remove every frame screenshot. Text stays searchable."
        >
          <ActionButton
            variant="destructive"
            icon={Image}
            label="Delete media"
            size={human(total.data?.bytes)}
            pending={evictAll.isPending}
            confirmTitle="Delete all media files?"
            confirmBody="All screenshot frames will be permanently deleted. Your searchable OCR/audio text is kept."
            onConfirm={() => evictAll.mutate()}
          />
        </SettingRow>
        <SettingRow
          label="Compact database"
          description="Reclaim free space inside the database file."
        >
          <ActionButton
            variant="outline"
            icon={HardDrive}
            label="Compact"
            pending={compact.isPending}
            confirmTitle="Compact the database?"
            confirmBody="This rewrites the database to reclaim free space. It may take a moment and won't delete any of your data."
            onConfirm={() => compact.mutate()}
          />
        </SettingRow>
        <SettingRow
          label="Delete everything"
          description="Permanently wipe all captures, transcripts, and memory."
        >
          <ActionButton
            variant="destructive"
            icon={Trash2}
            label="Delete all"
            pending={wipe.isPending}
            confirmTitle="Delete all data?"
            confirmBody="This permanently erases every capture, transcript, frame, and memory on this device. This cannot be undone."
            onConfirm={() => wipe.mutate()}
          />
        </SettingRow>
      </SettingsPanel>

      <p className="text-xs text-muted-foreground">
        Database and total disk usage aren&apos;t exposed by the local API — only
        media and retention are shown here.
      </p>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  loading,
}: {
  icon: typeof HardDrive;
  label: string;
  value: string;
  loading?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/40 p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p className="mt-1 font-display text-2xl font-semibold tracking-tight">
          {value}
        </p>
      )}
    </div>
  );
}

function BreakdownRow({
  color,
  label,
  bytes,
  total,
  loading,
}: {
  color: string;
  label: string;
  bytes: number;
  total: number;
  loading?: boolean;
}) {
  const pct = total > 0 ? Math.round((bytes / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className={cn("size-2.5 rounded-full", color)} />
      <span className="flex-1 text-sm font-medium">{label}</span>
      {loading ? (
        <Skeleton className="h-4 w-16" />
      ) : (
        <>
          <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-muted sm:block">
            <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
          </div>
          <span className="w-16 text-right text-sm tabular-nums text-muted-foreground">
            {human(bytes)}
          </span>
        </>
      )}
    </div>
  );
}

function ActionButton({
  variant,
  icon: Icon,
  label,
  size,
  pending,
  confirmTitle,
  confirmBody,
  onConfirm,
}: {
  variant: "outline" | "destructive";
  icon: typeof HardDrive;
  label: string;
  size?: string;
  pending: boolean;
  confirmTitle: string;
  confirmBody: string;
  onConfirm: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      {size && (
        <span className="text-xs tabular-nums text-muted-foreground">{size}</span>
      )}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant={variant} size="sm" disabled={pending} className="gap-1.5">
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Icon className="size-4" />
            )}
            {label}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{confirmBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={onConfirm}
              className={cn(
                variant === "destructive" &&
                  "bg-destructive text-white hover:bg-destructive/90",
              )}
            >
              {label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
