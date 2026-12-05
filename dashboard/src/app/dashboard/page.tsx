"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table";
import { SectionCards } from "@/components/section-cards";

import { useCurriculumStore } from "@/features/curriculum/store";
import { useUserStore } from "@/features/users/store";
import { useContentStore } from "@/features/content/store";
import { CreationDialogs } from "@/components/curriculum/creation-dialogs";
import { LessonDetailDrawer } from "@/components/curriculum/lesson-detail-drawer";
import { getDashboardBootstrapAction } from "@/actions/dashboard";

const BOOTSTRAP_TTL_MS = 60_000;

export default function DashboardPage() {
  React.useEffect(() => {
    const now = Date.now();
    const fresh =
      now - useCurriculumStore.getState().lastFetchedAt < BOOTSTRAP_TTL_MS &&
      now - useContentStore.getState().lastFetchedAt < BOOTSTRAP_TTL_MS &&
      now - useUserStore.getState().lastFetchedAt < BOOTSTRAP_TTL_MS;
    if (fresh) return;

    let active = true;
    getDashboardBootstrapAction().then(({ hierarchy, content, users }) => {
      if (!active) return;
      const t = Date.now();
      if (hierarchy.success) useCurriculumStore.setState({ grades: hierarchy.data, lastFetchedAt: t, loadError: null });
      if (content.success) useContentStore.setState({ contents: content.data, lastFetchedAt: t });
      if (users.success) useUserStore.setState({ users: users.data, lastFetchedAt: t });
    });
    return () => {
      active = false;
    };
  }, []);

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
