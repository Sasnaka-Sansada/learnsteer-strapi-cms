"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { SparklesIcon } from "lucide-react";

export const description = "LearnSteer CMS Content Velocity Chart";

const chartData = [
  { date: "2024-04-01", submissions: 12, approvals: 8 },
  { date: "2024-04-05", submissions: 19, approvals: 15 },
  { date: "2024-04-10", submissions: 14, approvals: 11 },
  { date: "2024-04-15", submissions: 22, approvals: 18 },
  { date: "2024-04-20", submissions: 28, approvals: 21 },
  { date: "2024-04-25", submissions: 25, approvals: 24 },
  { date: "2024-04-30", submissions: 31, approvals: 27 },
  { date: "2024-05-05", submissions: 35, approvals: 30 },
  { date: "2024-05-10", submissions: 29, approvals: 26 },
  { date: "2024-05-15", submissions: 42, approvals: 38 },
  { date: "2024-05-20", submissions: 38, approvals: 34 },
  { date: "2024-05-25", submissions: 45, approvals: 40 },
  { date: "2024-05-30", submissions: 48, approvals: 44 },
  { date: "2024-06-02", submissions: 52, approvals: 46 },
  { date: "2024-06-05", submissions: 49, approvals: 45 },
  { date: "2024-06-08", submissions: 56, approvals: 50 },
  { date: "2024-06-11", submissions: 58, approvals: 52 },
  { date: "2024-06-14", submissions: 64, approvals: 58 },
  { date: "2024-06-16", submissions: 61, approvals: 55 },
];

const chartConfig = {
  submissions: {
    label: "Draft Submissions",
    color: "var(--color-primary)",
  },
  approvals: {
    label: "Approved & Published",
    color: "var(--color-chart-2)",
  },
} satisfies ChartConfig;

export function ChartAreaInteractive() {
  const [timeRange, setTimeRange] = React.useState("90d");

  const filteredData = React.useMemo(() => {
    const referenceDate = new Date("2024-06-16");
    let daysToSubtract = 90;
    if (timeRange === "30d") {
      daysToSubtract = 30;
    } else if (timeRange === "7d") {
      daysToSubtract = 7;
    }
    const startDate = new Date(referenceDate);
    startDate.setDate(startDate.getDate() - daysToSubtract);

    return chartData.filter((item) => new Date(item.date) >= startDate);
  }, [timeRange]);

  return (
    <Card className="border-border/80 shadow-xs">
      <CardHeader>
        <div className="flex items-center gap-2">
          <SparklesIcon className="size-4 text-primary" />
          <CardTitle>Content Production & Approval Velocity</CardTitle>
        </div>
        <CardDescription>
          Tracking educational material submissions vs publishing throughput to LearnSteer 2.0
        </CardDescription>
        <CardAction>
          <ToggleGroup
            multiple={false}
            value={timeRange ? [timeRange] : []}
            onValueChange={(value) => {
              if (value && value[0]) {
                setTimeRange(value[0]);
              }
            }}
            variant="outline"
            className="hidden sm:flex"
          >
            <ToggleGroupItem value="90d">Quarterly (90d)</ToggleGroupItem>
            <ToggleGroupItem value="30d">Monthly (30d)</ToggleGroupItem>
            <ToggleGroupItem value="7d">Weekly (7d)</ToggleGroupItem>
          </ToggleGroup>
          <Select
            value={timeRange}
            onValueChange={(value) => {
              if (value) {
                setTimeRange(value);
              }
            }}
          >
            <SelectTrigger
              className="flex w-36 sm:hidden"
              size="sm"
              aria-label="Select timeframe"
            >
              <SelectValue placeholder="Quarterly (90d)" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="90d">Quarterly (90d)</SelectItem>
              <SelectItem value="30d">Monthly (30d)</SelectItem>
              <SelectItem value="7d">Weekly (7d)</SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[260px] w-full"
        >
          <AreaChart data={filteredData}>
            <defs>
              <linearGradient id="fillSubmissions" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--primary)"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="var(--primary)"
                  stopOpacity={0.05}
                />
              </linearGradient>
              <linearGradient id="fillApprovals" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--chart-2)"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="var(--chart-2)"
                  stopOpacity={0.05}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={24}
              tickFormatter={(value) => {
                const date = new Date(value);
                return date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
              }}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) =>
                    new Date(value).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  }
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey="submissions"
              type="monotone"
              fill="url(#fillSubmissions)"
              stroke="var(--primary)"
              strokeWidth={2}
              stackId="a"
            />
            <Area
              dataKey="approvals"
              type="monotone"
              fill="url(#fillApprovals)"
              stroke="var(--chart-2)"
              strokeWidth={2}
              stackId="b"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
