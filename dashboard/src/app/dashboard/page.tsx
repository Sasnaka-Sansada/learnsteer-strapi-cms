"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table";
import { SectionCards } from "@/components/section-cards";

import { useCurriculumStore } from "@/features/curriculum/store";
import { useUserStore } from "@/features/users/store";
import { useContentStore } from "@/features/content/store";
import { CreationDialogs } from "@/components/curriculum/creation-dialogs";
import { LessonDetailDrawer } from "@/components/curriculum/lesson-detail-drawer";

export default function DashboardPage() {
  const { loadHierarchyFromDb } = useCurriculumStore();
  const { loadUsersFromDb } = useUserStore();
  const { loadContentFromDb } = useContentStore();

  React.useEffect(() => {
    loadHierarchyFromDb();
    loadUsersFromDb();
    loadContentFromDb();
  }, [loadHierarchyFromDb, loadUsersFromDb, loadContentFromDb]);

  return (
    <>
        <div className="flex flex-1 flex-col pb-12">
          <div className="@container/main flex flex-1 flex-col gap-6 py-4 md:py-6">
            {/* Top Stat Cards */}
            <SectionCards />
          
            {/* Content Table / Queue */}
            <DataTable />
          </div>
        </div>

        <CreationDialogs />
        <LessonDetailDrawer />
    </>
  );
}
