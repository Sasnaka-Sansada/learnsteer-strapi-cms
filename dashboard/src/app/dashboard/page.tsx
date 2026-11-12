"use client";

import * as React from "react";
import Link from "next/link";
import { DataTable } from "@/components/data-table";
import { SectionCards } from "@/components/section-cards";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCapIcon,
  ChevronRightIcon,
  SparklesIcon,
  ArrowRightIcon,
} from "lucide-react";
import { useCurriculumStore } from "@/features/curriculum/store";
import { useUserStore } from "@/features/users/store";
import { useContentStore } from "@/features/content/store";
import { CreatePopoverButton } from "@/components/curriculum/create-popover-button";
import { CreationDialogs } from "@/components/curriculum/creation-dialogs";
import { LessonDetailDrawer } from "@/components/curriculum/lesson-detail-drawer";

export default function DashboardPage() {
  const { grades, openDetail, loadHierarchyFromDb } = useCurriculumStore();
  const { loadUsersFromDb } = useUserStore();
  const { loadContentFromDb } = useContentStore();

  React.useEffect(() => {
    loadHierarchyFromDb();
    loadUsersFromDb();
    loadContentFromDb();
  }, [loadHierarchyFromDb, loadUsersFromDb, loadContentFromDb]);

  // Find Grade 12 Physics Kinematics for highlight
  const grade12 = grades.find((g) => g.id === "grade-12");
  const physics = grade12?.subjects.find((s) => s.id === "subj-g12-physics");
  const mechanics = physics?.modules.find((m) => m.id === "mod-mechanics");
  const kinematics = mechanics?.units.find((u) => u.id === "unit-kinematics");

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
