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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/features/authentication/store";
import { LoginSchema } from "@/lib/validations";
import { forgotPasswordAction, signupAction } from "@/actions/auth";
import {
  getMaintenanceBannerAction,
  type MaintenanceBannerData,
} from "@/actions/maintenance";
import { MAINTENANCE_EVENT } from "@/components/maintenance-banner";
import {
  CheckCircle2Icon,
  ClockIcon,
  Loader2Icon,
  LockIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from "lucide-react";

interface LoginFormProps extends React.ComponentProps<"div"> {
  initialMaintenance?: MaintenanceBannerData | null;
  preservedSession?: { name: string; email: string; role: string } | null;
}

export function LoginForm({
  className,
  initialMaintenance,
  preservedSession,
  ...props
}: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const { login, isLoading } = useAuthStore();

  const [mode, setMode] = React.useState<"login" | "signup">("login");
  const [maintenance, setMaintenance] = React.useState<MaintenanceBannerData | null>(
    initialMaintenance ?? null
  );
  const [showAdminLogin, setShowAdminLogin] = React.useState(false);
  const [checkingStatus, setCheckingStatus] = React.useState(false);
  const returningRef = React.useRef(false);

  // Sign-in state
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [forgotSending, setForgotSending] = React.useState(false);
  const [forgotCooldownSec, setForgotCooldownSec] = React.useState(0);

  // Sync 3-minute forgot-password cooldown from localStorage when email changes
  React.useEffect(() => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setForgotCooldownSec(0);
      return;
    }
    try {
      const raw = window.localStorage.getItem(`ls_forgot_pwd_${normalized}`);
      if (!raw) {
        setForgotCooldownSec(0);
        return;
      }
      const expiresAt = Number(raw);
      const remaining = Math.ceil((expiresAt - Date.now()) / 1000);
      setForgotCooldownSec(remaining > 0 ? remaining : 0);
    } catch {
      setForgotCooldownSec(0);
    }
  }, [email]);

  // Countdown tick for forgot-password cooldown
  React.useEffect(() => {
    if (forgotCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setForgotCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [forgotCooldownSec > 0]);

  // Sign-up state
  const [signupName, setSignupName] = React.useState("");
  const [signupEmail, setSignupEmail] = React.useState("");
  const [signupPassword, setSignupPassword] = React.useState("");
  const [signupDepartment, setSignupDepartment] = React.useState("");
  const [signupRole, setSignupRole] = React.useState<"Content Creator" | "Content Approver">(
    "Content Creator"
  );
  const [signupSubmitted, setSignupSubmitted] = React.useState(false);

  const isLocked = Boolean(maintenance?.enabled && maintenance?.blockAccess);

  const handleResolvedMaintenance = React.useCallback(
    (res: MaintenanceBannerData) => {
      setMaintenance(res);
      const stillLocked = Boolean(res.enabled && res.blockAccess);
      if (preservedSession && !stillLocked && !returningRef.current) {
        returningRef.current = true;
        toast.success("Maintenance ended — returning to your dashboard...");
        router.replace(callbackUrl);
        router.refresh();
      }
    },
    [preservedSession, callbackUrl, router]
  );

  React.useEffect(() => {
    let active = true;
    const poll = () => {
      getMaintenanceBannerAction()
        .then((res) => {
          if (active) handleResolvedMaintenance(res);
        })
        .catch(() => {
          // ignore transient failure
        });
    };

    const interval = window.setInterval(poll, 10_000);
    const onFocus = () => poll();
    const onVisibility = () => {
      if (document.visibilityState === "visible") poll();
    };
    const onCustom = (evt: Event) => {
      const detail = (evt as CustomEvent<MaintenanceBannerData>).detail;
      if (detail && active) handleResolvedMaintenance(detail);
      else poll();
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(MAINTENANCE_EVENT, onCustom);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(MAINTENANCE_EVENT, onCustom);
    };
  }, [handleResolvedMaintenance]);

  React.useEffect(() => {
    if (isLocked && mode !== "login") {
      setMode("login");
      setSignupSubmitted(false);
    }
  }, [isLocked, mode]);

  const handleManualCheck = async () => {
    if (checkingStatus) return;
    setCheckingStatus(true);
    try {
      const res = await getMaintenanceBannerAction();
      setMaintenance(res);
      if (res.enabled && res.blockAccess) {
        toast.info("Maintenance is still in progress. Please check again shortly.");
      } else {
        handleResolvedMaintenance(res);
      }
    } catch {
      toast.error("Could not reach the CMS server yet.");
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const validation = LoginSchema.safeParse({ email, password });
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        if (issue.path[0]) fieldErrors[issue.path[0].toString()] = issue.message;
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

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupName.trim() || signupName.trim().length < 2) {
      toast.error("Please enter your full name.");
      return;
    }
    if (!signupEmail.trim()) {
      toast.error("Please enter your email address.");
      return;
    }
    if (signupPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await signupAction({
        name: signupName.trim(),
        email: signupEmail.trim(),
        password: signupPassword,
        department: signupDepartment.trim() || "Academic Operations",
        requestedRole: signupRole,
      });
      if (res.success) {
        setSignupSubmitted(true);
        toast.success("Signup submitted! Waiting for Administrator approval.");
      } else {
        toast.error(res.error || "Signup failed.");
      }
    } catch {
      toast.error("An error occurred during registration.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const showPreservedLockView = Boolean(isLocked && preservedSession && !showAdminLogin);

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="border-border/80 shadow-md">
        <CardHeader className="text-center space-y-1.5 pb-4">
          <div className="mx-auto mb-1 rounded-xl bg-white px-3 py-2 shadow-xs border border-border/40">
            <img
              src="/learnsteer-logo.png"
              alt="Learn-Steer 2.0 by Sasnaka Sansada"
              className="h-12 w-auto object-contain mx-auto"
            />
          </div>
          <CardTitle className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">
            CMS Dashboard
          </CardTitle>
          <CardDescription className="text-xs">
            {showPreservedLockView
              ? "Dashboard access is temporarily paused for maintenance"
              : mode === "login"
                ? "Sign in with your approved staff account"
                : "Request a new CMS account (requires Admin approval)"}
          </CardDescription>

          {/* Mode Toggle — hidden while dashboard maintenance lock is active */}
          {!isLocked && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted mt-3">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setSignupSubmitted(false);
                }}
                className={cn(
                  "text-xs font-semibold py-1.5 rounded-md transition-colors",
                  mode === "login"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setSignupSubmitted(false);
                }}
                className={cn(
                  "text-xs font-semibold py-1.5 rounded-md transition-colors",
                  mode === "signup"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Sign Up
              </button>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {showPreservedLockView && preservedSession ? (
            <div className="space-y-4 py-1 text-center">
              <div className="mx-auto size-12 rounded-full bg-red-500/15 text-red-600 flex items-center justify-center">
                <LockIcon className="size-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-bold">
                  Dashboard Temporarily Paused
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {maintenance?.message}
                </p>
              </div>

              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-left text-xs text-emerald-900 dark:text-emerald-200 flex gap-2.5">
                <CheckCircle2Icon className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Your session is still active</p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Signed in as <strong>{preservedSession.name}</strong> ({preservedSession.role}). You have not been logged out — you will automatically return to the dashboard once maintenance ends.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="lg"
                className="w-full h-11 text-sm font-bold rounded-full gap-2"
                disabled={checkingStatus}
                onClick={handleManualCheck}
              >
                {checkingStatus ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <RefreshCwIcon className="size-4" />
                )}
                Check & Return to Dashboard
              </Button>

              <button
                type="button"
                onClick={() => setShowAdminLogin(true)}
                className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
              >
                Super Administrator? Sign in here
              </button>
            </div>
          ) : mode === "login" ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {isLocked && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-900 dark:text-red-200 flex gap-2">
                  <ShieldAlertIcon className="size-4 shrink-0 mt-0.5 text-red-600" />
                  <div>
                    Dashboard access is paused for maintenance. Only{" "}
                    <strong>Super Administrators & Developers</strong> can sign in right now.
                  </div>
                </div>
              )}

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
                    <span className="text-xs text-destructive mt-1">{errors.email}</span>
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
                    <span className="text-xs text-destructive mt-1">{errors.password}</span>
                  )}
                </Field>

                <Field>
                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    className="w-full h-11 text-sm font-bold rounded-full"
                    disabled={isSubmitting || isLoading}
                  >
                    {isSubmitting || isLoading ? "Signing in..." : "Sign In"}
                  </Button>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                      disabled={isSubmitting || forgotSending || forgotCooldownSec > 0}
                      onClick={async () => {
                        if (forgotSending || forgotCooldownSec > 0) return;
                        const parsed = LoginSchema.shape.email.safeParse(email);
                        if (!parsed.success) {
                          setErrors({ email: "Enter your email above first." });
                          return;
                        }
                        const normalized = parsed.data.trim().toLowerCase();
                        setErrors({});
                        setForgotSending(true);
                        try {
                          const r = await forgotPasswordAction(normalized);
                          if (r.success) {
                            const cooldown = 180;
                            try {
                              window.localStorage.setItem(
                                `ls_forgot_pwd_${normalized}`,
                                String(Date.now() + cooldown * 1000)
                              );
                            } catch {
                              // ignore storage errors
                            }
                            setForgotCooldownSec(cooldown);
                            toast.success(
                              "If an account exists for that email, a reset link has been sent. You can request another in 3 minutes."
                            );
                          } else {
                            toast.error(r.error || "Could not send reset email.");
                          }
                        } finally {
                          setForgotSending(false);
                        }
                      }}
                    >
                      {forgotSending
                        ? "Sending reset link..."
                        : forgotCooldownSec > 0
                          ? `Resend in ${Math.floor(forgotCooldownSec / 60)}m ${String(forgotCooldownSec % 60).padStart(2, "0")}s`
                          : "Forgot password?"}
                    </button>

                    {isLocked && preservedSession && showAdminLogin && (
                      <button
                        type="button"
                        onClick={() => setShowAdminLogin(false)}
                        className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                      >
                        Back to maintenance status
                      </button>
                    )}
                  </div>
                </Field>
              </FieldGroup>
            </form>
          ) : signupSubmitted ? (
            <div className="text-center space-y-4 py-4">
              <div className="mx-auto size-12 rounded-full bg-amber-500/15 text-amber-600 flex items-center justify-center">
                <ClockIcon className="size-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold">Account Pending Approval</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Your registration for <strong>{signupEmail}</strong> as{" "}
                  <strong>{signupRole}</strong> has been submitted. An Administrator will review and activate your account before you can sign in.
                </p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3 text-[11px] text-muted-foreground flex items-center gap-2 text-left">
                <CheckCircle2Icon className="size-4 text-emerald-600 shrink-0" />
                <span>
                  Once approved, an interactive CMS Simulation Demo will guide you through all tools on your first login.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setMode("login");
                  setEmail(signupEmail);
                  setSignupSubmitted(false);
                }}
              >
                Back to Sign In
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-3">
              <Field>
                <FieldLabel className="text-xs">Full Name</FieldLabel>
                <Input
                  type="text"
                  placeholder="Nimal Perera"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  required
                />
              </Field>

              <Field>
                <FieldLabel className="text-xs">Email</FieldLabel>
                <Input
                  type="email"
                  placeholder="nimal@sasnaka.org"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  required
                />
              </Field>

              <Field>
                <FieldLabel className="text-xs">Password (min 8 characters)</FieldLabel>
                <Input
                  type="password"
                  placeholder="Create a strong password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </Field>

              <div className="grid grid-cols-2 gap-2">
                <Field>
                  <FieldLabel className="text-xs">Role</FieldLabel>
                  <Select
                    value={signupRole}
                    onValueChange={(v) => {
                      if (v === "Content Creator" || v === "Content Approver") {
                        setSignupRole(v);
                      }
                    }}
                  >
                    <SelectTrigger className="w-full text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Content Creator">Content Creator</SelectItem>
                      <SelectItem value="Content Approver">Content Approver</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel className="text-xs">Department</FieldLabel>
                  <Input
                    type="text"
                    placeholder="Physics / Bio"
                    value={signupDepartment}
                    onChange={(e) => setSignupDepartment(e.target.value)}
                  />
                </Field>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full h-11 text-sm font-bold rounded-full mt-2"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Submitting..." : "Request Account"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
