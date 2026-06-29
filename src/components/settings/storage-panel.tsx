import { Label, Pie, PieChart } from "recharts";
import { Brush, Database, HardDrive, Image, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { SettingRow, SettingsPanel } from "@/components/settings/settings-ui";
import { cn } from "@/lib/utils";

const USED_MB = 478;
const DISK_FREE_GB = 88.4;
const DISK_TOTAL_GB = 512;

const CATEGORIES = [
  { key: "database", label: "Database", mb: 277, icon: Database },
  { key: "media", label: "Media", mb: 164, icon: Image },
  { key: "cache", label: "Cache", mb: 37, icon: Brush },
] as const;

const chartConfig = {
  database: { label: "Database", color: "var(--primary)" },
  media: { label: "Media", color: "var(--chart-3)" },
  cache: { label: "Cache", color: "var(--chart-4)" },
} satisfies ChartConfig;

const pieData = CATEGORIES.map((c) => ({
  key: c.key,
  label: c.label,
  mb: c.mb,
  fill: `var(--color-${c.key})`,
}));

const dotColor: Record<string, string> = {
  database: "bg-primary",
  media: "bg-chart-3",
  cache: "bg-chart-4",
};

function fmt(mb: number) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
}

export function StoragePanel() {
  const diskUsedPct = Math.round(
    ((DISK_TOTAL_GB - DISK_FREE_GB) / DISK_TOTAL_GB) * 100,
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Storage
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          What pClaw is keeping on this device, and how to free space.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="rounded-xl border border-border bg-card/40 p-4">
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[220px]"
          >
            <PieChart>
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent nameKey="label" hideLabel />}
              />
              <Pie
                data={pieData}
                dataKey="mb"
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
                          {fmt(USED_MB)}
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy ?? 0) + 22}
                          className="fill-muted-foreground text-xs"
                        >
                          used
                        </tspan>
                      </text>
                    );
                  }}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              icon={HardDrive}
              label="Total used"
              value={fmt(USED_MB)}
            />
            <StatTile
              icon={HardDrive}
              label="Available"
              value={`${DISK_FREE_GB} GB`}
              muted
            />
          </div>

          <div className="divide-y divide-border rounded-xl border border-border bg-card/40">
            {CATEGORIES.map((c) => {
              const pct = Math.round((c.mb / USED_MB) * 100);
              return (
                <div key={c.key} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className={cn("size-2.5 rounded-full", dotColor[c.key])}
                  />
                  <c.icon className="size-4 text-muted-foreground" />
                  <span className="flex-1 text-sm font-medium">{c.label}</span>
                  <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-muted sm:block">
                    <div
                      className={cn("h-full rounded-full", dotColor[c.key])}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-16 text-right text-sm tabular-nums text-muted-foreground">
                    {fmt(c.mb)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card/40 p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium">Disk</span>
          <span className="text-muted-foreground">
            {DISK_TOTAL_GB - DISK_FREE_GB} GB of {DISK_TOTAL_GB} GB used
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${diskUsedPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          pClaw uses {fmt(USED_MB)} ({diskUsedPct < 1 ? "<1" : ""}
          {Math.max(diskUsedPct, 0)}% shown is total disk). {DISK_FREE_GB} GB
          free.
        </p>
      </div>

      <SettingsPanel
        title="Manage storage"
        description="Free space without losing your searchable history."
      >
        <SettingRow
          label="Clear cache"
          description="Temporary WAL & index files. Safe to remove anytime."
        >
          <div className="flex items-center gap-3">
            <span className="text-xs tabular-nums text-muted-foreground">
              {fmt(37)}
            </span>
            <Button variant="outline" size="sm" className="gap-1.5">
              <Brush className="size-4" /> Clear cache
            </Button>
          </div>
        </SettingRow>
        <SettingRow
          label="Delete media"
          description="Frame screenshots. Text stays fully searchable."
        >
          <div className="flex items-center gap-3">
            <span className="text-xs tabular-nums text-muted-foreground">
              {fmt(164)}
            </span>
            <Button variant="destructive" size="sm" className="gap-1.5">
              <Image className="size-4" /> Delete media
            </Button>
          </div>
        </SettingRow>
        <SettingRow
          label="Delete everything"
          description="Permanently wipe all captures, transcripts, and memory."
        >
          <Button variant="destructive" size="sm" className="gap-1.5">
            <Trash2 className="size-4" /> Delete all
          </Button>
        </SettingRow>
      </SettingsPanel>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  muted,
}: {
  icon: typeof HardDrive;
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/40 p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      <p
        className={cn(
          "mt-1 font-display text-2xl font-semibold tracking-tight",
          muted && "text-muted-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}
