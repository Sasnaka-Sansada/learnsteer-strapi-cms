import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardHeader } from "@/components/ui/card";

export default function DashboardLoading() {
  return (
    <>
        <div className="flex flex-1 flex-col pb-12">
          <div className="@container/main flex flex-1 flex-col gap-6 py-4 md:py-6">
            {/* Top Stat Cards Skeleton */}
            <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i} className="shadow-xs border-border/80 p-4 space-y-3">
                  <Skeleton className="h-3 w-28 rounded" />
                  <Skeleton className="h-8 w-20 rounded" />
                </Card>
              ))}
            </div>

            {/* Content Table Skeleton */}
            <div className="px-4 lg:px-6">
              <Card className="border-border/80 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-6 w-48 rounded" />
                  <Skeleton className="h-8 w-32 rounded" />
                </div>
                <div className="space-y-3 pt-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-lg" />
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </>
  );
}
