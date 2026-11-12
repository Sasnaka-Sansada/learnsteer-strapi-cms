"use client";

import * as React from "react";
import { useCurriculumStore } from "@/features/curriculum/store";
import { CurriculumCardExplorer } from "@/components/curriculum/curriculum-card-explorer";
import { CurriculumLevelSidebar } from "@/components/curriculum/curriculum-level-sidebar";
import { CascadeColumnView } from "@/components/curriculum/cascade-column-view";
import { CreationDialogs } from "@/components/curriculum/creation-dialogs";
import { LessonDetailDrawer } from "@/components/curriculum/lesson-detail-drawer";

export default function ContentView() {
  const { viewMode, loadHierarchyFromDb } = useCurriculumStore();

  React.useEffect(() => {
    loadHierarchyFromDb();
  }, [loadHierarchyFromDb]);

  return (
    <>
        <div className="flex flex-1 flex-col gap-6 p-4">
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
