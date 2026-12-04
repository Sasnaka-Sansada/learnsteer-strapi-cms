"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  SparklesIcon,
  TrophyIcon,
  Volume2Icon,
  VolumeXIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  CheckCircle2Icon,
  CircleIcon,
  BoldIcon,
  ItalicIcon,
  UnderlineIcon,
  ImageIcon,
  PlusIcon,
  SendIcon,
  ClipboardPasteIcon,
  ShieldAlertIcon,
  UserCheckIcon,
  DatabaseIcon,
  FileCheck2Icon,
  RotateCcwIcon,
  LightbulbIcon,
  EyeIcon,
  EyeOffIcon,
  RocketIcon,
  AwardIcon,
  LockIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/features/authentication/store";
import { completeSimulationAction } from "@/actions/auth";

// --- Subtle Web Audio synthesizer for game chimes (no external audio assets needed) ---
function playChime(kind: "step" | "mission" | "victory", muted: boolean) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes =
      kind === "victory"
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === "mission"
          ? [523.25, 659.25, 783.99]
          : [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "victory" ? "triangle" : "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.08;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

type MissionId =
  | "briefing"
  | "lesson-studio"
  | "quiz-architect"
  | "approval-desk"
  | "staff-ops"
  | "db-control"
  | "graduation";

interface MissionDef {
  id: MissionId;
  code: string;
  title: string;
  subtitle: string;
  coachLine: string;
  hint: string;
  route: string;
  spotlightTarget?: string;
  xpReward: number;
  achievement: string;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const CURRENT_SIMULATION_VERSION = "2026.12.05-v2";

export function SimulationDemo() {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser, setCurrentUser } = useAuthStore();
  const startedAtRef = React.useRef<number>(Date.now());

  const shouldShow = Boolean(currentUser && currentUser.simulationCompleted === false);
  const role = currentUser?.role || "Content Creator";
  const isSuperAdmin = role === "Super Administrator";
  const isAdmin = role === "Administrator" || role === "Developer" || isSuperAdmin;
  const isApprover = role === "Content Approver" || isAdmin;

  // Build role-tailored campaign missions
  const missions = React.useMemo<MissionDef[]>(() => {
    const list: MissionDef[] = [
      {
        id: "briefing",
        code: "MISSION 01",
        title: `Command Center Orientation (${CURRENT_SIMULATION_VERSION})`,
        subtitle: `Clearance Level: ${role} • What's New: Common Dashboard, Quiz Creators, Mini-Dashboards & Direct Publish`,
        coachLine: `Welcome aboard, ${currentUser?.name?.split(" ")[0] || "Agent"}! New features are live: unified Dashboard with Created/Updated dates for Lessons & Quizzes, Quiz Creator names, Curriculum & Quiz overview dashboards, Developer role & direct Publish, exact Last Active timestamps with 90-day auto-inactivation, Maintenance Lockdown, and Redis/LRU caching. Let's run your hands-on training campaign!`,
        hint: "Review the latest platform updates and highlighted sidebar modules, then click Start Campaign.",
        route: "/dashboard",
        spotlightTarget: "sidebar",
        xpReward: 100,
        achievement: "Orientation Complete",
      },
      {
        id: "lesson-studio",
        code: "MISSION 02",
        title: "Lesson Studio & Sub-topic Bundler",
        subtitle: "Rich Text, Font Sizes, Azure Media & Sub-topics",
        coachLine:
          "Time to build your first lesson! Practice pasting notes, styling with Bold + Font Sizes, uploading a diagram to Azure Blob Storage, and bundling sub-topics.",
        hint: "Complete all 4 checklist items inside the Lesson Studio simulator, then click Submit Draft for Review.",
        route: "/dashboard/content",
        spotlightTarget: "nav-curriculums",
        xpReward: 200,
        achievement: "Lesson Crafter",
      },
      {
        id: "quiz-architect",
        code: "MISSION 03",
        title: "Quiz Architect",
        subtitle: "Interactive MCQ, Marks & Explanations",
        coachLine:
          "Students test their mastery through quizzes! Build a sample Physics question, mark the right answer, and save your quiz blueprint.",
        hint: "Click Auto-fill or type a question, select the correct answer circle (F = m × a), and click Save Quiz Blueprint.",
        route: "/dashboard/quizzes",
        spotlightTarget: "nav-quizzes",
        xpReward: 200,
        achievement: "Quiz Architect",
      },
    ];

    if (isApprover) {
      list.push({
        id: "approval-desk",
        code: `MISSION 0${list.length + 1}`,
        title: "Editorial Approval Command",
        subtitle: "Quality Gate: Request Revisions & Publish",
        coachLine:
          "Two drafts just landed in your approval queue! One has an issue and needs revision feedback; the other is ready to go live to students.",
        hint: "Send revision notes on Draft A, then Approve & Publish Draft B to clear the queue.",
        route: "/dashboard/approval",
        spotlightTarget: "nav-approvals",
        xpReward: 250,
        achievement: "Quality Guardian",
      });
    }

    if (isAdmin) {
      list.push({
        id: "staff-ops",
        code: `MISSION 0${list.length + 1}`,
        title: "Staff Ops & Simulation Control",
        subtitle: "Approve Signups & Manage Onboarding",
        coachLine:
          isSuperAdmin
            ? "As Super Administrator, you control all 4 roles. Approve a pending signup and practice re-enabling a user's onboarding simulation."
            : "As Administrator, you manage Content Creators & Content Approvers. Approve a pending signup and toggle a user's simulation status.",
        hint: "Click Approve & Activate on the pending user, then click Enable Simulation on the active user.",
        route: "/dashboard/users",
        spotlightTarget: "nav-user-management",
        xpReward: 250,
        achievement: "Staff Commander",
      });
    }

    if (isSuperAdmin) {
      list.push({
        id: "db-control",
        code: `MISSION 0${list.length + 1}`,
        title: "Cloud Database Projection Drill",
        subtitle: "Super Admin Exclusive: Production vs Staging",
        coachLine:
          "Look at the top-right DB pill! You can switch the live dashboard between Production (Azure DB) and Staging (Neon DB) with typed confirmation. Run a safe drill here.",
        hint: "Type STAGING into the drill input and click Run Safe Switch Drill (this does not change your real DB).",
        route: "/dashboard",
        spotlightTarget: "header-db-switcher",
        xpReward: 300,
        achievement: "Cloud Commander",
      });
    }

    list.push({
      id: "graduation",
      code: "CAMPAIGN COMPLETE",
      title: "CMS Certification Unlocked!",
      subtitle: `Certified ${role}`,
      coachLine:
        "Outstanding work! You've mastered every tool in your role's arsenal. Claim your certificate to enter the live workspace — this simulation will stay off on future logins unless an Admin re-enables it.",
      hint: "Click Claim Certificate & Enter CMS to finish.",
      route: "/dashboard",
      xpReward: 0,
      achievement: "Certified Operator",
    });

    return list;
  }, [currentUser?.name, isAdmin, isApprover, isSuperAdmin, role]);

  const [missionIdx, setMissionIdx] = React.useState(0);
  const [muted, setMuted] = React.useState(false);
  const [showHint, setShowHint] = React.useState(false);
  const [peeking, setPeeking] = React.useState(false);
  const [xp, setXp] = React.useState(0);
  const [xpToast, setXpToast] = React.useState<string | null>(null);
  const [completedMissions, setCompletedMissions] = React.useState<Set<MissionId>>(new Set());
  const [completing, setCompleting] = React.useState(false);
  const [spotlightRect, setSpotlightRect] = React.useState<RectBox | null>(null);

  // --- Mission 2: Lesson Studio simulator state ---
  const [noteText, setNoteText] = React.useState("");
  const [isBold, setIsBold] = React.useState(false);
  const [isItalic, setIsItalic] = React.useState(false);
  const [isUnderline, setIsUnderline] = React.useState(false);
  const [fontSize, setFontSize] = React.useState<"14px" | "18px" | "22px" | "28px">("14px");
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [imageAttached, setImageAttached] = React.useState(false);
  const [subTopics, setSubTopics] = React.useState<string[]>(["1.1 Inertia & Force"]);
  const [reorderedSubTopic, setReorderedSubTopic] = React.useState(false);
  const [lessonSubmitted, setLessonSubmitted] = React.useState(false);

  // --- Mission 3: Quiz Architect simulator state ---
  const [quizQuestion, setQuizQuestion] = React.useState("");
  const [quizCorrectIdx, setQuizCorrectIdx] = React.useState<number | null>(null);
  const [quizExplanation, setQuizExplanation] = React.useState("");
  const [quizSaved, setQuizSaved] = React.useState(false);

  // --- Mission 4: Approval Desk simulator state ---
  const [revisionNote, setRevisionNote] = React.useState("");
  const [draftARevised, setDraftARevised] = React.useState(false);
  const [draftBPublished, setDraftBPublished] = React.useState(false);

  // --- Mission 5: Staff Ops simulator state ---
  const [signupApproved, setSignupApproved] = React.useState(false);
  const [simToggled, setSimToggled] = React.useState(false);

  // --- Mission 6: DB Control simulator state ---
  const [dbDrillInput, setDbDrillInput] = React.useState("");
  const [dbDrillDone, setDbDrillDone] = React.useState(false);

  const awardXp = React.useCallback(
    (amount: number, label: string, sound: "step" | "mission" | "victory" = "step") => {
      setXp((prev) => prev + amount);
      setXpToast(`+${amount} XP • ${label}`);
      playChime(sound, muted);
      window.setTimeout(() => setXpToast(null), 2200);
    },
    [muted]
  );

  const currentMission = missions[Math.min(missionIdx, missions.length - 1)];
  const totalPossibleXp = React.useMemo(
    () => missions.reduce((sum, m) => sum + m.xpReward, 0),
    [missions]
  );

  // Navigate to mission's live route so the real UI appears under the spotlight
  React.useEffect(() => {
    if (!shouldShow || !currentMission) return;
    if (currentMission.route && pathname !== currentMission.route) {
      router.push(currentMission.route);
    }
    setShowHint(false);
  }, [shouldShow, currentMission, pathname, router]);

  // Compute real DOM bounding box for spotlight cutout
  React.useEffect(() => {
    if (!shouldShow || !currentMission?.spotlightTarget) {
      setSpotlightRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(`[data-tour="${currentMission.spotlightTarget}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          setSpotlightRect({
            top: Math.max(4, r.top - 6),
            left: Math.max(4, r.left - 6),
            width: r.width + 12,
            height: r.height + 12,
          });
          return;
        }
      }
      setSpotlightRect(null);
    };

    measure();
    const timer = window.setInterval(measure, 350);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [shouldShow, currentMission, pathname]);

  // Mission completion logic
  const m2Tasks = {
    typed: noteText.trim().length >= 8,
    styled: isBold && fontSize !== "14px",
    media: imageAttached,
    bundled: subTopics.length >= 2 && reorderedSubTopic,
  };
  const m2ReadyToSubmit = m2Tasks.typed && m2Tasks.styled && m2Tasks.media && m2Tasks.bundled;

  const m3Tasks = {
    question: quizQuestion.trim().length >= 5,
    answer: quizCorrectIdx === 1,
    saved: quizSaved,
  };

  const isCurrentMissionComplete = React.useMemo(() => {
    switch (currentMission.id) {
      case "briefing":
        return true;
      case "lesson-studio":
        return lessonSubmitted;
      case "quiz-architect":
        return quizSaved;
      case "approval-desk":
        return draftARevised && draftBPublished;
      case "staff-ops":
        return signupApproved && simToggled;
      case "db-control":
        return dbDrillDone;
      case "graduation":
        return true;
    }
  }, [
    currentMission.id,
    lessonSubmitted,
    quizSaved,
    draftARevised,
    draftBPublished,
    signupApproved,
    simToggled,
    dbDrillDone,
  ]);

  // Mark mission complete & play fanfare the moment its objective finishes
  React.useEffect(() => {
    if (!shouldShow) return;
    const id = currentMission.id;
    if (id === "briefing" || id === "graduation") return;
    if (isCurrentMissionComplete && !completedMissions.has(id)) {
      setCompletedMissions((prev) => new Set(prev).add(id));
      awardXp(currentMission.xpReward, `${currentMission.achievement} Unlocked!`, "mission");
    }
  }, [shouldShow, currentMission, isCurrentMissionComplete, completedMissions, awardXp]);

  if (!shouldShow) return null;

  const progressPct = totalPossibleXp > 0 ? Math.min(100, Math.round((xp / totalPossibleXp) * 100)) : 100;
  const level = Math.min(5, 1 + Math.floor(xp / 200));
  const rankTitle = ["Trainee", "Cadet", "Specialist", "Commander", "Master"][level - 1] || "Master";

  const handleAdvance = () => {
    if (currentMission.id === "briefing" && !completedMissions.has("briefing")) {
      setCompletedMissions((prev) => new Set(prev).add("briefing"));
      awardXp(currentMission.xpReward, "Campaign Started!", "mission");
    }
    const nextIdx = Math.min(missions.length - 1, missionIdx + 1);
    setMissionIdx(nextIdx);
    if (missions[nextIdx]?.id === "graduation") {
      playChime("victory", muted);
    }
  };

  const simulateImageUpload = () => {
    if (imageAttached || uploadProgress > 0) return;
    let p = 0;
    const iv = window.setInterval(() => {
      p += 25;
      setUploadProgress(p);
      if (p >= 100) {
        window.clearInterval(iv);
        setImageAttached(true);
        playChime("step", muted);
      }
    }, 120);
  };

  const handleClaimCertificate = async () => {
    setCompleting(true);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const res = await completeSimulationAction({
      simulationVersion: CURRENT_SIMULATION_VERSION,
      durationSeconds,
      completedSteps: missions.length,
      totalSteps: missions.length,
    });
    setCompleting(false);
    if (res.success && currentUser) {
      playChime("victory", muted);
      setCurrentUser({ ...currentUser, simulationCompleted: true });
      toast.success(`Certification unlocked (${xp} XP • ${CURRENT_SIMULATION_VERSION})! Welcome to LearnSteer CMS.`);
    } else {
      toast.error(res.error || "Could not complete simulation.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* Live Spotlight Cutout Overlay */}
      {!peeking && (
        spotlightRect ? (
          <div
            className="fixed rounded-xl transition-all duration-300 pointer-events-none ring-2 ring-primary shadow-[0_0_0_9999px_rgba(2,6,23,0.62)]"
            style={{
              top: spotlightRect.top,
              left: spotlightRect.left,
              width: spotlightRect.width,
              height: spotlightRect.height,
            }}
          >
            <span className="absolute -top-3 -right-3 flex size-5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full size-5 bg-primary items-center justify-center text-[10px] font-bold text-primary-foreground">
                !
              </span>
            </span>
          </div>
        ) : (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px] transition-opacity pointer-events-auto" />
        )
      )}

      {/* Top Game HUD Bar */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] pointer-events-auto w-[min(94vw,680px)]">
        <div className="rounded-full border border-primary/30 bg-slate-950/92 text-slate-50 shadow-2xl px-4 py-2 flex items-center justify-between gap-3 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/40 text-[10px] font-bold tracking-wider uppercase shrink-0">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SIMULATION
            </span>
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold truncate">
              <TrophyIcon className="size-3.5 text-amber-400 shrink-0" />
              <span>
                Lv.{level} {rankTitle}
              </span>
            </div>
          </div>

          {/* XP Bar */}
          <div className="flex items-center gap-2 flex-1 max-w-[240px]">
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-primary transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-[11px] font-mono font-bold text-amber-300 shrink-0">
              {xp} XP
            </span>
          </div>

          {/* HUD Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPeeking((p) => !p)}
              title={peeking ? "Resume Mission Console" : "Peek at Live Workspace"}
              className="p-1.5 rounded-full hover:bg-slate-800 text-slate-300 hover:text-white transition-colors"
            >
              {peeking ? <EyeIcon className="size-3.5" /> : <EyeOffIcon className="size-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title={muted ? "Unmute sound effects" : "Mute sound effects"}
              className="p-1.5 rounded-full hover:bg-slate-800 text-slate-300 hover:text-white transition-colors"
            >
              {muted ? <VolumeXIcon className="size-3.5" /> : <Volume2Icon className="size-3.5" />}
            </button>
          </div>
        </div>

        {/* Floating XP Gain Notification */}
        {xpToast && (
          <div className="mt-2 mx-auto w-fit px-3.5 py-1 rounded-full bg-emerald-500 text-slate-950 text-xs font-bold shadow-lg animate-bounce">
            {xpToast}
          </div>
        )}
      </div>

      {/* Main Mission Console Card */}
      {!peeking && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[620px] max-h-[82vh] z-[60] pointer-events-auto flex flex-col rounded-2xl border border-border/80 bg-background/98 shadow-2xl overflow-hidden backdrop-blur-md">
          {/* Mission Header */}
          <div className="px-5 py-3.5 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 text-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Badge className="bg-amber-400/20 text-amber-300 border-amber-400/40 text-[10px] font-bold tracking-wider">
                  {currentMission.code}
                </Badge>
                {currentMission.xpReward > 0 && (
                  <span className="text-[11px] text-emerald-300 font-semibold">
                    +{currentMission.xpReward} XP Reward
                  </span>
                )}
              </div>
              <h2 className="text-base font-bold tracking-tight mt-1 truncate">
                {currentMission.title}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">{currentMission.subtitle}</p>
            </div>

            {/* Mission Step Dots */}
            <div className="flex items-center gap-1.5 shrink-0">
              {missions.map((m, i) => (
                <span
                  key={m.id}
                  className={`h-2 rounded-full transition-all ${
                    i === missionIdx
                      ? "w-6 bg-amber-400"
                      : completedMissions.has(m.id)
                        ? "w-2 bg-emerald-400"
                        : "w-2 bg-slate-600"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Coach Briefing Bubble */}
          <div className="px-5 py-3 bg-muted/40 border-b flex items-start gap-3">
            <div className="size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-xs">
              <SparklesIcon className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Coach LearnSteer
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="text-[11px] text-amber-600 hover:underline flex items-center gap-1 font-medium"
                >
                  <LightbulbIcon className="size-3" />
                  {showHint ? "Hide Hint" : "Hint"}
                </button>
              </div>
              <p className="text-xs text-foreground/90 leading-relaxed mt-0.5">
                {currentMission.coachLine}
              </p>
              {showHint && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-md px-2.5 py-1.5 mt-2">
                  <strong>Tip:</strong> {currentMission.hint}
                </p>
              )}
            </div>
          </div>

          {/* Interactive Mission Body */}
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {/* MISSION 1: BRIEFING */}
            {currentMission.id === "briefing" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border p-3 bg-card">
                    <div className="text-muted-foreground text-[11px]">Your Role</div>
                    <div className="font-bold text-sm mt-0.5">{role}</div>
                  </div>
                  <div className="rounded-xl border p-3 bg-card">
                    <div className="text-muted-foreground text-[11px]">Campaign Missions</div>
                    <div className="font-bold text-sm mt-0.5">
                      {missions.length - 1} Interactive Missions ({totalPossibleXp} XP)
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border bg-muted/20 p-3.5 space-y-2 text-xs">
                  <div className="font-semibold text-foreground">Unlocked Abilities for Your Role:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2Icon className="size-3.5 text-emerald-600 shrink-0" />
                      Rich Notes, Font Sizes &amp; Images
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2Icon className="size-3.5 text-emerald-600 shrink-0" />
                      Lesson &amp; Sub-topic Bundling
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2Icon className="size-3.5 text-emerald-600 shrink-0" />
                      Quiz Builder (MCQ / Essay)
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isApprover ? (
                        <CheckCircle2Icon className="size-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <LockIcon className="size-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span className={isApprover ? "" : "text-muted-foreground"}>
                        Approve &amp; Publish Content
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isAdmin ? (
                        <CheckCircle2Icon className="size-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <LockIcon className="size-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span className={isAdmin ? "" : "text-muted-foreground"}>
                        User Approvals &amp; Simulation Control
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isSuperAdmin ? (
                        <CheckCircle2Icon className="size-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <LockIcon className="size-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span className={isSuperAdmin ? "" : "text-muted-foreground"}>
                        Prod ↔ Staging DB Projection Switcher
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MISSION 2: LESSON STUDIO */}
            {currentMission.id === "lesson-studio" && (
              <div className="space-y-3">
                {/* Live Checklist */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { done: m2Tasks.typed, label: "1. Type or paste notes" },
                    { done: m2Tasks.styled, label: "2. Bold + change font size" },
                    { done: m2Tasks.media, label: "3. Upload image diagram" },
                    { done: m2Tasks.bundled, label: "4. Add & reorder sub-topics" },
                  ].map((t) => (
                    <div
                      key={t.label}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${
                        t.done
                          ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold"
                          : "bg-muted/30 text-muted-foreground"
                      }`}
                    >
                      {t.done ? (
                        <CheckCircle2Icon className="size-3.5 shrink-0" />
                      ) : (
                        <CircleIcon className="size-3.5 shrink-0" />
                      )}
                      {t.label}
                    </div>
                  ))}
                </div>

                {/* Simulated Rich Text Toolbar */}
                <div className="rounded-xl border bg-card p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-7 text-[11px] gap-1"
                      onClick={() => {
                        setNoteText(
                          "Newton's Second Law states that force equals mass times acceleration (F = ma)."
                        );
                        playChime("step", muted);
                      }}
                    >
                      <ClipboardPasteIcon className="size-3" />
                      Paste Sample Note
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant={isBold ? "default" : "outline"}
                      className="h-7 px-2"
                      onClick={() => {
                        setIsBold((v) => !v);
                        playChime("step", muted);
                      }}
                      title="Bold"
                    >
                      <BoldIcon className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={isItalic ? "default" : "outline"}
                      className="h-7 px-2"
                      onClick={() => setIsItalic((v) => !v)}
                      title="Italic"
                    >
                      <ItalicIcon className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={isUnderline ? "default" : "outline"}
                      className="h-7 px-2"
                      onClick={() => setIsUnderline((v) => !v)}
                      title="Underline"
                    >
                      <UnderlineIcon className="size-3.5" />
                    </Button>

                    <select
                      value={fontSize}
                      onChange={(e) => {
                        setFontSize(e.target.value as typeof fontSize);
                        playChime("step", muted);
                      }}
                      className="h-7 rounded-md border bg-background px-1.5 text-xs font-medium"
                    >
                      <option value="14px">14px (Default)</option>
                      <option value="18px">18px (Medium)</option>
                      <option value="22px">22px (Large)</option>
                      <option value="28px">28px (Heading)</option>
                    </select>

                    <Button
                      type="button"
                      size="sm"
                      variant={imageAttached ? "default" : "outline"}
                      className="h-7 text-[11px] gap-1 ml-auto"
                      onClick={simulateImageUpload}
                    >
                      <ImageIcon className="size-3.5" />
                      {imageAttached
                        ? "Diagram Uploaded"
                        : uploadProgress > 0
                          ? `Uploading ${uploadProgress}%`
                          : "Insert Image"}
                    </Button>
                  </div>

                  <textarea
                    rows={2}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Type a lesson note or click 'Paste Sample Note'..."
                    className="w-full rounded-md border bg-background px-3 py-2 outline-none resize-none transition-all"
                    style={{
                      fontSize,
                      fontWeight: isBold ? 700 : 400,
                      fontStyle: isItalic ? "italic" : "normal",
                      textDecoration: isUnderline ? "underline" : "none",
                    }}
                  />

                  {imageAttached && (
                    <div className="rounded-lg border bg-sky-500/5 px-3 py-2 flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-2 font-medium text-sky-700 dark:text-sky-300">
                        <ImageIcon className="size-4" />
                        force-diagram.png → Azure Blob Storage (media/uploads)
                      </span>
                      <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-600">
                        Uploaded
                      </Badge>
                    </div>
                  )}
                </div>

                {/* Simulated Sub-topic Bundler */}
                <div className="rounded-xl border bg-card p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">
                      Sub-topic Bundle ({subTopics.length})
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px] gap-1"
                      onClick={() => {
                        setSubTopics((prev) => [
                          ...prev,
                          `1.${prev.length + 1} Worked Examples`,
                        ]);
                        playChime("step", muted);
                      }}
                    >
                      <PlusIcon className="size-3" />
                      Add Sub-topic
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    {subTopics.map((st, idx) => (
                      <div
                        key={`${st}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-medium">
                          #{idx + 1} {st}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-6"
                            disabled={idx === 0}
                            onClick={() => {
                              setSubTopics((prev) => {
                                const next = [...prev];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                return next;
                              });
                              setReorderedSubTopic(true);
                              playChime("step", muted);
                            }}
                          >
                            <ArrowUpIcon className="size-3" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-6"
                            disabled={idx === subTopics.length - 1}
                            onClick={() => {
                              setSubTopics((prev) => {
                                const next = [...prev];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                return next;
                              });
                              setReorderedSubTopic(true);
                              playChime("step", muted);
                            }}
                          >
                            <ArrowDownIcon className="size-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-1 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!m2ReadyToSubmit || lessonSubmitted}
                      onClick={() => setLessonSubmitted(true)}
                      className="h-8 text-xs gap-1.5 font-semibold"
                    >
                      <SendIcon className="size-3" />
                      {lessonSubmitted ? "Submitted (Pending Review) ✓" : "Submit Draft for Review"}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* MISSION 3: QUIZ ARCHITECT */}
            {currentMission.id === "quiz-architect" && (
              <div className="space-y-3">
                <div className="rounded-xl border bg-card p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Question 1 (MCQ • 2 Marks)</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-7 text-[11px]"
                      onClick={() => {
                        setQuizQuestion("Which equation represents Newton's Second Law?");
                        setQuizExplanation("Force equals mass multiplied by acceleration.");
                        playChime("step", muted);
                      }}
                    >
                      Auto-fill Question
                    </Button>
                  </div>

                  <Input
                    value={quizQuestion}
                    onChange={(e) => setQuizQuestion(e.target.value)}
                    placeholder="Type your question (or click Auto-fill Question)..."
                    className="text-xs h-8"
                  />

                  <div className="space-y-1.5">
                    <span className="text-[11px] text-muted-foreground font-medium">
                      Click the circle to mark the correct answer:
                    </span>
                    {["A. E = mc²", "B. F = m × a", "C. V = I × R"].map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setQuizCorrectIdx(idx);
                          playChime("step", muted);
                        }}
                        className={`w-full flex items-center gap-2 rounded-lg border px-3 py-2 text-xs text-left transition-colors ${
                          quizCorrectIdx === idx
                            ? idx === 1
                              ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold"
                              : "border-amber-500 bg-amber-500/10 text-amber-700"
                            : "hover:bg-muted/40"
                        }`}
                      >
                        {quizCorrectIdx === idx ? (
                          <CheckCircle2Icon className="size-4 shrink-0" />
                        ) : (
                          <CircleIcon className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span>{opt}</span>
                        {quizCorrectIdx === idx && idx !== 1 && (
                          <span className="ml-auto text-[10px]">Hint: pick F = m × a</span>
                        )}
                      </button>
                    ))}
                  </div>

                  <Input
                    value={quizExplanation}
                    onChange={(e) => setQuizExplanation(e.target.value)}
                    placeholder="Optional explanation shown after answering..."
                    className="text-xs h-8"
                  />

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!m3Tasks.question || !m3Tasks.answer || quizSaved}
                      onClick={() => setQuizSaved(true)}
                      className="h-8 text-xs font-semibold gap-1.5"
                    >
                      <CheckCircle2Icon className="size-3.5" />
                      {quizSaved ? "Quiz Blueprint Saved ✓" : "Save Quiz Blueprint"}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* MISSION 4: EDITORIAL APPROVAL DESK */}
            {currentMission.id === "approval-desk" && (
              <div className="space-y-3">
                {/* Draft A: Request Revision */}
                <div className="rounded-xl border bg-card p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold">Draft A: Projectile Motion</div>
                      <div className="text-[11px] text-amber-600">
                        Issue detected: Missing trajectory diagram
                      </div>
                    </div>
                    <Badge variant={draftARevised ? "secondary" : "outline"} className="text-[10px]">
                      {draftARevised ? "Revision Sent ✓" : "Pending Review"}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={revisionNote}
                      onChange={(e) => setRevisionNote(e.target.value)}
                      placeholder="Reviewer note (e.g. Please attach trajectory diagram)..."
                      className="h-8 text-xs flex-1"
                      disabled={draftARevised}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={draftARevised}
                      onClick={() => {
                        if (!revisionNote.trim()) setRevisionNote("Please attach the trajectory diagram.");
                        setDraftARevised(true);
                        playChime("step", muted);
                      }}
                      className="h-8 text-xs shrink-0"
                    >
                      Request Revision
                    </Button>
                  </div>
                </div>

                {/* Draft B: Approve & Publish */}
                <div className="rounded-xl border bg-card p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">Draft B: Organic Chemistry — Alkanes</div>
                    <div className="text-[11px] text-emerald-600">
                      Complete notes, 3 sub-topics &amp; verified quiz attached
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={draftBPublished}
                    onClick={() => {
                      setDraftBPublished(true);
                      playChime("step", muted);
                    }}
                    className="h-8 text-xs gap-1.5 shrink-0"
                  >
                    <FileCheck2Icon className="size-3.5" />
                    {draftBPublished ? "Published Live ✓" : "Approve & Publish"}
                  </Button>
                </div>
              </div>
            )}

            {/* MISSION 5: STAFF OPS */}
            {currentMission.id === "staff-ops" && (
              <div className="space-y-3">
                <div className="rounded-xl border bg-card p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">Amaya Silva</span>
                      <Badge
                        variant="outline"
                        className={
                          signupApproved
                            ? "border-emerald-500/40 text-emerald-600 text-[10px]"
                            : "border-amber-500/50 text-amber-700 bg-amber-500/10 text-[10px]"
                        }
                      >
                        {signupApproved ? "Active ✓" : "Pending Approval"}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Requested Role: Content Creator • Physics
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={signupApproved}
                    onClick={() => {
                      setSignupApproved(true);
                      playChime("step", muted);
                    }}
                    className="h-8 text-xs gap-1.5 shrink-0"
                  >
                    <UserCheckIcon className="size-3.5" />
                    {signupApproved ? "Approved ✓" : "Approve & Activate"}
                  </Button>
                </div>

                <div className="rounded-xl border bg-card p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">Kasun Bandara</span>
                      <Badge variant="outline" className="text-[10px]">
                        Simulation: {simToggled ? "Re-enabled ✓" : "Completed"}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Content Approver • Needs a refresher walkthrough
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={simToggled}
                    onClick={() => {
                      setSimToggled(true);
                      playChime("step", muted);
                    }}
                    className="h-8 text-xs gap-1.5 shrink-0"
                  >
                    <RotateCcwIcon className="size-3.5" />
                    {simToggled ? "Enabled for Next Login ✓" : "Enable Simulation Again"}
                  </Button>
                </div>
              </div>
            )}

            {/* MISSION 6: SUPER ADMIN DB CONTROL DRILL */}
            {currentMission.id === "db-control" && (
              <div className="rounded-xl border bg-card p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                  <ShieldAlertIcon className="size-4" />
                  Safe Simulation Drill — Production ↔ Staging Guard
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  The highlighted pill in the top-right header lets <strong>Super Administrators only</strong> switch between{" "}
                  <strong>Production (Azure DB)</strong> and <strong>Staging (Neon DB)</strong>. Type{" "}
                  <code className="px-1 py-0.5 rounded bg-muted font-bold">STAGING</code> below to practice the safety confirmation:
                </p>
                <div className="flex gap-2">
                  <Input
                    value={dbDrillInput}
                    onChange={(e) => setDbDrillInput(e.target.value)}
                    placeholder="Type STAGING"
                    disabled={dbDrillDone}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={dbDrillDone || dbDrillInput.trim().toUpperCase() !== "STAGING"}
                    onClick={() => setDbDrillDone(true)}
                    className="h-8 text-xs gap-1.5 shrink-0"
                  >
                    <DatabaseIcon className="size-3.5" />
                    {dbDrillDone ? "Drill Passed ✓" : "Run Safe Drill"}
                  </Button>
                </div>
              </div>
            )}

            {/* GRADUATION SCREEN */}
            {currentMission.id === "graduation" && (
              <div className="text-center space-y-4 py-2">
                <div className="mx-auto size-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg">
                  <AwardIcon className="size-9" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold tracking-tight">
                    Certified {role}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Campaign Score: <strong className="text-foreground">{xp} XP</strong> • Rank:{" "}
                    <strong className="text-foreground">Lv.{level} {rankTitle}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {missions
                    .filter((m) => m.id !== "graduation")
                    .map((m) => (
                      <Badge
                        key={m.id}
                        variant="secondary"
                        className="text-[11px] gap-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      >
                        <CheckCircle2Icon className="size-3" />
                        {m.achievement}
                      </Badge>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Mission Footer Controls */}
          <div className="px-5 py-3 bg-muted/30 border-t flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={missionIdx === 0 || completing}
              onClick={() => setMissionIdx((i) => Math.max(0, i - 1))}
              className="h-8 text-xs gap-1"
            >
              <ArrowLeftIcon className="size-3.5" />
              Back
            </Button>

            <div className="flex items-center gap-2">
              {currentMission.id === "graduation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={completing}
                  onClick={handleClaimCertificate}
                  className="h-9 px-4 text-xs font-bold gap-1.5"
                >
                  <RocketIcon className="size-3.5" />
                  {completing ? "Saving..." : "Claim Certificate & Enter CMS"}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={!isCurrentMissionComplete}
                  onClick={handleAdvance}
                  className="h-8 px-4 text-xs font-bold gap-1.5"
                >
                  {currentMission.id === "briefing"
                    ? "Start Campaign"
                    : "Next Mission"}
                  <ArrowRightIcon className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact Resume Pill when Peeking at Live Page */}
      {peeking && (
        <div className="fixed bottom-4 right-4 z-[60] pointer-events-auto">
          <Button
            type="button"
            size="sm"
            onClick={() => setPeeking(false)}
            className="rounded-full shadow-xl gap-2 px-4 h-10 font-bold"
          >
            <SparklesIcon className="size-4" />
            Resume {currentMission.code}
          </Button>
        </div>
      )}
    </div>
  );
}
