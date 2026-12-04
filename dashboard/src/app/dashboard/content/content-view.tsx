"use client";

import * as React from "react";
import { BookOpenIcon, LayersIcon, GlobeIcon, ClockIcon } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCurriculumStore } from "@/features/curriculum/store";
import { CurriculumCardExplorer } from "@/components/curriculum/curriculum-card-explorer";
import { CurriculumLevelSidebar } from "@/components/curriculum/curriculum-level-sidebar";
import { CascadeColumnView } from "@/components/curriculum/cascade-column-view";
import { CreationDialogs } from "@/components/curriculum/creation-dialogs";
import { LessonDetailDrawer } from "@/components/curriculum/lesson-detail-drawer";

export default function ContentView() {
  const { viewMode, loadHierarchyFromDb, getCurriculumStats } = useCurriculumStore();

  React.useEffect(() => {
    loadHierarchyFromDb();
  }, [loadHierarchyFromDb]);

  const stats = getCurriculumStats();

  return (
    <>
        <div className="flex flex-1 flex-col gap-6 p-4">
          {/* Simple Curriculum Dashboard */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="shadow-xs border-border/80">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
                <div className="space-y-0.5">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                    Subjects & Units
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {stats.totalCourses} <span className="text-xs font-normal text-muted-foreground">/ {stats.totalUnits} units</span>
                  </CardTitle>
                </div>
                <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <LayersIcon className="size-4" />
                </div>
              </CardHeader>
            </Card>
            <Card className="shadow-xs border-border/80">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
                <div className="space-y-0.5">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                    Total Lessons
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {stats.totalLessons}
                  </CardTitle>
                </div>
                <div className="size-9 rounded-lg bg-sky-500/10 text-sky-600 flex items-center justify-center">
                  <BookOpenIcon className="size-4" />
                </div>
              </CardHeader>
            </Card>
            <Card className="shadow-xs border-border/80">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
                <div className="space-y-0.5">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                    Published Live
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {stats.publishedLessons}
                  </CardTitle>
                </div>
                <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <GlobeIcon className="size-4" />
                </div>
              </CardHeader>
            </Card>
            <Card className="shadow-xs border-border/80">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
                <div className="space-y-0.5">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                    Pending Review
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {stats.pendingReviews}
                  </CardTitle>
                </div>
                <div className="size-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <ClockIcon className="size-4" />
                </div>
              </CardHeader>
            </Card>
          </div>

          {/* Active View Mode Layout */}
          {viewMode === "drill-down" && (
            <div className="flex flex-col gap-4 bg-transparent! lg:flex-row shadow-xs overflow-hidden">
              {/* Left Column: Dedicated Shadcn Level Hierarchy Sidebar */}
              <CurriculumLevelSidebar />

              {/* Right Column: Single Level Cards Canvas */}
              <div className="flex-1 min-w-0">
                <CurriculumCardExplorer />
              </div>
            </div>
          )}

          {viewMode === "cascade-columns" && <CascadeColumnView />}

          {/* Global Creation Dialogs & Lesson Drawer */}
          <CreationDialogs />
          <LessonDetailDrawer />
        </div>
      </>
  );
}
