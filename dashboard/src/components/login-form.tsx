"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/features/authentication/store";
import { LoginSchema } from "@/lib/validations";
import { forgotPasswordAction } from "@/actions/auth";
import { ShieldCheckIcon, GraduationCapIcon, LockIcon } from "lucide-react";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const { login, isLoading } = useAuthStore();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const validation = LoginSchema.safeParse({
      email,
      password,
    });

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        if (issue.path[0]) {
          fieldErrors[issue.path[0].toString()] = issue.message;
        }
      });
      setErrors(fieldErrors);
      toast.error("Please enter a valid email and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await login({
        email: validation.data.email,
        password: validation.data.password,
      });

      if (result.success) {
        toast.success("Successfully authenticated. Welcome to LearnSteer CMS!");
        router.push(callbackUrl);
        router.refresh();
      } else {
        toast.error(result.error || "Authentication failed. Access denied.");
      }
    } catch {
      toast.error("An error occurred during authentication.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="border-border/80 shadow-md">
        <CardHeader className="text-center space∏-y-1.5 pb-4">
          <div className="mx-auto size-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-1">
            <GraduationCapIcon className="size-6" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">
            LearnSteer CMS
          </CardTitle>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <FieldGroup className="space-y-2">
              <Field>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@learnsteer.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(errors.email && "border-destructive")}
                  autoComplete="email"
                  required
                />
                {errors.email && (
                  <span className="text-xs text-destructive mt-1">
                    {errors.email}
                  </span>
                )}
              </Field>

              <Field>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={cn(errors.password && "border-destructive")}
                  autoComplete="current-password"
                  required
                />
                {errors.password && (
                  <span className="text-xs text-destructive mt-1">
                    {errors.password}
                  </span>
                )}
              </Field>

             

              <Field className="">
                <Button
                  type="submit"
                  variant="default" size={"lg"}
                  className="w-full h-12 text-base font-bold rounded-full"
                  disabled={isSubmitting || isLoading}
                >
                  {isSubmitting || isLoading ? (
                    "Signing in..."
                  ) : (
                    <>
                      Sign In
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  className="mt-2 text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                  disabled={isSubmitting}
                  onClick={async () => {
                    const parsed = LoginSchema.shape.email.safeParse(email);
                    if (!parsed.success) {
                      setErrors({ email: "Enter your email above first." });
                      return;
                    }
                    await forgotPasswordAction(parsed.data);
                    toast.success("If that email has an account, a reset link is on its way.");
                  }}
                >
                  Forgot password?
                </button>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
