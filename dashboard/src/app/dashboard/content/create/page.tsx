import { Suspense } from "react";
import CreateResourceView from "./create-content-view";

export const dynamic = "force-dynamic";

export default function CreateResourcePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      }
    >
      <CreateResourceView />
    </Suspense>
  );
}
