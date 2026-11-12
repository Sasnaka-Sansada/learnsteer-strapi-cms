"use client";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  BookOpenIcon,
  ClockIcon,
  GlobeIcon,
  UsersIcon,
  TrendingUpIcon,
  CheckCircle2Icon,
} from "lucide-react";
import { useContentStore } from "@/features/content/store";
import { useUserStore } from "@/features/users/store";
import { useCurriculumStore } from "@/features/curriculum/store";

export function SectionCards() {
  const { contents } = useContentStore();
  const { users } = useUserStore();
  const { getCurriculumStats } = useCurriculumStore();

  const stats = getCurriculumStats();
  const totalContent = stats.totalLessons + stats.totalUnits + stats.totalCourses;
  // The curriculum tree and the content list are the same lessons; count each once.
  const pendingCount = Math.max(stats.pendingReviews, contents.filter((c) => c.status === "Pending Review").length);
  const publishedCount = Math.max(stats.publishedLessons, contents.filter((c) => c.status === "Published").length);
  const activeUsersCount = users.filter((u) => u.status === "Active").length;

  return (
    <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 sm:grid-cols-2 lg:grid-cols-4">
      {/* Total Educational Resources */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="space-y-1">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider">
              Educational Catalog
            </CardDescription>
            <CardTitle className="text-3xl font-bold tracking-tight">
              {totalContent}
            </CardTitle>
          </div>
          <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <BookOpenIcon className="size-5" />
          </div>
        </CardHeader>
        {/* <CardFooter className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <span className="flex items-center text-emerald-600 font-medium">
            <TrendingUpIcon className="size-3.5 mr-1" />
            +14.2% this month
          </span>
          <span>{totalContent} custom modules</span>
        </CardFooter> */}
      </Card>

      {/* Pending Approvals */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="space-y-1">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider">
              Pending Approvals
            </CardDescription>
            <CardTitle className="text-3xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
              {pendingCount}
            </CardTitle>
          </div>
          <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <ClockIcon className="size-5" />
          </div>
        </CardHeader>
        {/* <CardFooter className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <Badge variant="outline" className="text-amber-600 border-amber-500/30 text-[10px]">
            Action Required
          </Badge>
          <span>Requires approver review</span>
        </CardFooter> */}
      </Card>

      {/* Live on LearnSteer 2.0 */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="space-y-1">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider">
              Live on LearnSteer 2.0
            </CardDescription>
            <CardTitle className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {publishedCount}
            </CardTitle>
          </div>
          <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <GlobeIcon className="size-5" />
          </div>
        </CardHeader>
      </Card>

      {/* Active Team / RBAC */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="space-y-1">
            <CardDescription className="text-xs font-semibold uppercase tracking-wider">
              Content Team & RBAC
            </CardDescription>
            <CardTitle className="text-3xl font-bold tracking-tight">
              {activeUsersCount}
            </CardTitle>
          </div>
          <div className="size-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
            <UsersIcon className="size-5" />
          </div>
        </CardHeader>
        {/* <CardFooter className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <span className="text-muted-foreground">
            {users.length} registered admins
          </span>
          <span className="font-medium text-foreground">3 RBAC Roles</span>
        </CardFooter> */}
      </Card>
    </div>
  );
}
