"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckSquareIcon,
  ClockIcon,
  CheckCircle2Icon,
  GlobeIcon,
  UserIcon,
  ArrowRight,
} from "lucide-react";
import { useContentStore } from "@/features/content/store";
import { useAuthStore } from "@/features/authentication/store";
import { ContentDetailDrawer } from "@/features/content/content-detail-drawer";
import { CreationDialogs } from "@/components/curriculum/creation-dialogs";
import { LessonDetailDrawer } from "@/components/curriculum/lesson-detail-drawer";

export default function ApprovalQueueView() {
  const {
    contents,
    approveContent,
    publishContent,
    loadContentFromDb,
    isLoading,
  } = useContentStore();
  const { currentUser } = useAuthStore();

  React.useEffect(() => {
    loadContentFromDb();
  }, [loadContentFromDb]);

  const pendingItems = contents.filter((c) => c.status === "Pending Review");
  const approvedItems = contents.filter((c) => c.status === "Approved");
  const revisionItems = contents.filter((c) => c.status === "Needs Revision");
  const publishedItems = contents.filter((c) => c.status === "Published");

  return (
    <>
        <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6 pb-12">
          {/* Header Banner */}

          {/* Workflow Stats */}
          {/* <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="shadow-xs border-amber-500/30 bg-amber-500/5">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs uppercase tracking-wider font-semibold text-amber-700 dark:text-amber-400">
                  Pending Approver Action
                </CardDescription>
                <CardTitle className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                  {pendingItems.length} Resources
                </CardTitle>
              </CardHeader>
            </Card>

            <Card className="shadow-xs border-rose-500/30 bg-rose-500/5">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs uppercase tracking-wider font-semibold text-rose-700 dark:text-rose-400">
                  Returned for Revisions
                </CardDescription>
                <CardTitle className="text-2xl font-bold text-rose-700 dark:text-rose-300">
                  {revisionItems.length} Resources
                </CardTitle>
              </CardHeader>
            </Card>

            <Card className="shadow-xs border-emerald-500/30 bg-emerald-500/5">
              <CardHeader className="pb-2">
                <CardDescription className="text-xs uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-400">
                  Published Live
                </CardDescription>
                <CardTitle className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                  {publishedItems.length} Resources
                </CardTitle>
              </CardHeader>
            </Card>
          </div> */}

          {/* Pending Submissions Queue */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <ClockIcon className="size-5 text-amber-600" />
                Submissions Awaiting Review ({pendingItems.length})
              </h3>
            </div>

            {pendingItems.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground shadow-xs">
                <CheckCircle2Icon className="size-10 mx-auto mb-2 text-emerald-500" />
                <p className="font-semibold text-foreground">
                  The approval queue is completely clear!
                </p>
               
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {pendingItems.map((item) => (
                  <Card key={item.id} className="border-border/80 shadow-xs">
                    <CardHeader className="">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-amber-600/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
                            Pending Review
                          </Badge>
                          {/* <Badge variant="secondary">{item.type}</Badge> */}
                        </div>
                        {/* <span className="text-xs text-muted-foreground">`
                          Submitted: {item.createdAt}
                        </span> */}
                      </div>
                      <CardTitle className="text-lg space-x-2 font-bold ">
                        <ContentDetailDrawer
                          item={item}
                          trigger={
                            <button className="text-left hover:text-primary transition-colors">
                              {item.title}
                            </button>
                          }
                        />
                        <Badge variant="outline">{item.category}</Badge>
                      </CardTitle>
                      <CardDescription className="text-xs leading-relaxed line-clamp-1">
                        {item.summary}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="text-xs space-y-2">
                      <div className="flex items-center gap-4 text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <UserIcon className="size-3.5 text-primary" />
                          <strong>{item.author}</strong>
                        </span>
                        {/* <span className="font-semibold">{item.targetLevel}</span> */}
                        <span className="flex items-center gap-1">
                          <ClockIcon className="size-3.5 text-primary" />
                          {item.targetMinutes} mins
                        </span>
                      </div>
                    </CardContent>

                    <CardFooter className="flex border-0 flex-wrap justify-end bg-transparent items-center gap-2">
                      <Button
                        size="lg"
                        variant={"outline"}
                        className={"rounded-full"}
                        onClick={() => {
                          approveContent(
                            item.id,
                            currentUser?.name || "Approver",
                          );
                          toast.success(
                            `"${item.title}" approved and published live!`,
                          );
                        }}
                      >
                        <CheckCircle2Icon className="size-3.5" />
                        Approve
                      </Button>
                      <ContentDetailDrawer
                        item={item}
                        trigger={
                          <Button
                            variant="default"
                            className={"rounded-full px-3 font-semibold "}
                            size="lg"
                          >
                            View
                            <ArrowRight className="size-3.5" />
                          </Button>
                        }
                      />
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>

        <CreationDialogs />
        <LessonDetailDrawer />
      </>
  );
}
