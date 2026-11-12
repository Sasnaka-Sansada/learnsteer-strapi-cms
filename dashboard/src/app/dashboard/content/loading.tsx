import { Skeleton } from "@/components/ui/skeleton";

export default function ContentLoading() {
  return (
    <>
        <div className="flex flex-1 flex-col gap-6 p-4">
          <div className="flex flex-col gap-4 lg:flex-row shadow-xs overflow-hidden">
            {/* Sidebar Skeleton */}
            <div className="w-full lg:w-80 shrink-0 p-4 space-y-4 rounded-xl border border-border/80 bg-card/40">
              <Skeleton className="h-8 w-full rounded-lg" />
              <div className="space-y-2 pt-2">
                <Skeleton className="h-6 w-3/4 rounded" />
                <Skeleton className="h-5 w-5/6 rounded ml-3" />
                <Skeleton className="h-5 w-2/3 rounded ml-6" />
                <Skeleton className="h-6 w-3/4 rounded mt-4" />
                <Skeleton className="h-5 w-4/5 rounded ml-3" />
              </div>
            </div>

            {/* Content Cards Canvas Skeleton */}
            <div className="flex-1 min-w-0 space-y-4">
              <div className="flex items-center justify-between p-2 rounded-xl border border-border/60 bg-muted/20">
                <Skeleton className="h-7 w-48 rounded-lg" />
                <Skeleton className="h-8 w-56 rounded-lg" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="p-6 rounded-2xl border border-border/70 bg-card space-y-4 h-48 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-20 rounded" />
                      <Skeleton className="h-6 w-36 rounded" />
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t">
                      <Skeleton className="h-3 w-16 rounded" />
                      <Skeleton className="h-3 w-20 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </>
  );
}
