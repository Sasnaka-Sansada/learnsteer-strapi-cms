import { Suspense } from "react";
import ApprovalQueueView from "./approval-view";
import { getAuthSessionAction } from "@/actions/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ApprovalQueuePage() {
  const session = await getAuthSessionAction();
  
  if (
    !session ||
    !(
      session.role === "Content Approver" ||
      (session.role === "Super Administrator" && session.permissions?.includes("approve_contents"))
    )
  ) {
    redirect("/dashboard/content");
  }

  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      }
    >
      <ApprovalQueueView />
    </Suspense>
  );
}
