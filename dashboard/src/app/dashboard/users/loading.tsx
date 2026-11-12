import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function UsersLoading() {
  return (
    <>
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full">
          {/* Header Banner Skeleton */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl border border-border/80 bg-card/60">
            <div className="space-y-2">
              <Skeleton className="h-7 w-48 rounded-lg" />
              <Skeleton className="h-4 w-72 rounded-md" />
            </div>
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>

          {/* Table Card Skeleton */}
          <Card className="border-border/80">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <Skeleton className="h-9 w-64 rounded-lg" />
              <Skeleton className="h-9 w-32 rounded-lg" />
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 py-2 border-b">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-8 rounded-lg" />
                    <div className="space-y-1">
                      <Skeleton className="h-4 w-32 rounded" />
                      <Skeleton className="h-3 w-44 rounded" />
                    </div>
                  </div>
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-4 w-28 rounded" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="size-6 rounded" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </>
  );
}
