"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  PlusIcon,
  ChevronDownIcon,
  GraduationCapIcon,
  FolderKanbanIcon,
  BookMarkedIcon,
  FileTextIcon,
  AwardIcon,
  SparklesIcon,
} from "lucide-react";
import { useCurriculumStore, ModalType } from "@/features/curriculum/store";
import { useCurriculumNav } from "@/hooks/use-curriculum-nav";
import { useAuthStore } from "@/features/authentication/store";
import { cn } from "@/lib/utils";

interface CreatePopoverButtonProps {
  className?: string;
  size?: "default" | "sm" | "lg" | "icon";
  variant?: "default" | "outline" | "secondary" | "ghost";
  showLabel?: boolean;
}

function CreatePopoverButtonInner({
  className,
  size = "default",
  variant = "default",
  showLabel = true,
}: CreatePopoverButtonProps) {
  const [hasMounted, setHasMounted] = React.useState(false);
  const { openModal } = useCurriculumStore();
  const { activeGrade, activeSubject, activeModule } = useCurriculumNav();
  const { canDirectlyEdit, canCreateCurriculumLevels } = useAuthStore();

  React.useEffect(() => {
    setHasMounted(true);
  }, []);

  // Don't render until after hydration to avoid mismatch with persisted auth state
  if (!hasMounted || !canDirectlyEdit()) {
    return null;
  }

  const currentGrade = activeGrade;
  const currentSubject = activeSubject;
  const currentModule = activeModule;

  const canCreateLevels = canCreateCurriculumLevels();

  const handleSelect = (type: ModalType) => {
    openModal(type);
  };

  const createOptions = [
    {
      type: "course" as ModalType,
      title: "Subject",
      icon: GraduationCapIcon,
      color: "text-indigo-600 dark:text-indigo-400",
    },
    {
      type: "module" as ModalType,
      title: "Module",
      icon: FolderKanbanIcon,
      color: "text-amber-600 dark:text-amber-400",
    },
    {
      type: "unit" as ModalType,
      title: "Unit",
      icon: BookMarkedIcon,
      color: "text-emerald-600 dark:text-emerald-400",
    },
    {
      type: "lesson" as ModalType,
      title: "Lesson",
      icon: FileTextIcon,
      color: "text-blue-600 dark:text-blue-400",
    },
    {
      type: "exam" as ModalType,
      title: "Exam",
      icon: AwardIcon,
      color: "text-rose-600 dark:text-rose-400",
    },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size={size}
            variant={variant}
            className={cn(
              "gap-1.5 font-semibold shadow-xs transition-all active:scale-95 group",
              variant === "default" &&
              "bg-linear-to-r from-primary to-primary/90 text-primary-foreground hover:shadow-md",
              className
            )}
          >
            <PlusIcon className="size-4 transition-transform group-hover:rotate-90 duration-200" />
            {showLabel && <span>Create</span>}
          </Button>
        }
      />

      <DropdownMenuContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-50 shadow-xl p-0 border-border/80 rounded-xl"
      >

        <div className="flex flex-col gap-1">
          {createOptions.map((opt) => {
            const Icon = opt.icon;
            const isLevel = opt.type === "course" || opt.type === "module" || opt.type === "unit";
            const needsRequest = isLevel && !canCreateLevels;
            
            return (
              <DropdownMenuItem
                key={opt.type}
                onClick={() => {
                  if (needsRequest) {
                    toast.success(`Request to create new ${opt.title} sent to Administrators.`);
                  } else {
                    handleSelect(opt.type);
                  }
                }}
                className={"px-2 py-2 rounded-none"}
              >
                <div
                  className={opt.color}
                >
                  <Icon className="size-4.5" />
                </div>
                <span className="font-semibold text-sm leading-none">
                  {needsRequest ? `Request ${opt.title}` : opt.title}
                </span>
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function CreatePopoverButton(props: CreatePopoverButtonProps) {
  return (
    <React.Suspense fallback={null}>
      <CreatePopoverButtonInner {...props} />
    </React.Suspense>
  );
}
