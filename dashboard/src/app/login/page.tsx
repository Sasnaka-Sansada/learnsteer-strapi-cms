"use client";

import * as React from "react";
import { LoginForm } from "@/components/login-form";
import { GraduationCapIcon } from "lucide-react";
import Link from "next/link";

export default function LoginPage() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted/40 p-6 md:p-10">
      <div className="flex w-full max-w-md flex-col gap-6">
        
        <React.Suspense
          fallback={
            <div className="h-96 w-full rounded-2xl bg-card border border-border/80 animate-pulse" />
          }
        >
          <LoginForm />
        </React.Suspense>
      </div>
    </div>
  );
}
