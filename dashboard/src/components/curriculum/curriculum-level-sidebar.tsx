"use client";

import * as React from "react";
import {
  useCurriculumStore,
} from "@/features/curriculum/store";
import { useCurriculumNav } from "@/hooks/use-curriculum-nav";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  GraduationCapIcon,
  BookOpenIcon,
  FolderKanbanIcon,
  BookMarkedIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
  PlusIcon,
  SparklesIcon,
  AtomIcon,
  FlaskConicalIcon,
  BinaryIcon,
  Code2Icon,
  CompassIcon,
  ShapesIcon,
  LayersIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/features/authentication/store";

import { useOptimisticCurriculum } from "@/hooks/use-optimistic-curriculum";

interface CurriculumLevelSidebarProps {
  className?: string;
}

export function CurriculumLevelSidebar({ className }: CurriculumLevelSidebarProps) {
  const { openModal, isLoading } = useCurriculumStore();
  const { grades } = useOptimisticCurriculum();
  const { gradeId: selectedGradeId, subjectId: selectedSubjectId, moduleId: selectedModuleId, unitId: selectedUnitId, navigate, jumpToLevel } = useCurriculumNav();
  const { canDirectlyEdit } = useAuthStore();

  const [treeSearch, setTreeSearch] = React.useState("");
  const [expandedNodes, setExpandedNodes] = React.useState<Record<string, boolean>>({});

  // Auto-expand active selections when URL params change
  React.useEffect(() => {
    if (selectedGradeId || selectedSubjectId || selectedModuleId) {
      setExpandedNodes((prev) => ({
        ...prev,
        ...(selectedGradeId ? { [selectedGradeId]: true } : {}),
        ...(selectedSubjectId ? { [selectedSubjectId]: true } : {}),
        ...(selectedModuleId ? { [selectedModuleId]: true } : {}),
      }));
    }
  }, [selectedGradeId, selectedSubjectId, selectedModuleId]);

  const toggleExpand = (nodeId: string | number, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = String(nodeId);
    setExpandedNodes((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Determine current active level number (1 to 5)
  const currentLevelNum = selectedUnitId
    ? 5
    : selectedModuleId
    ? 4
    : selectedSubjectId
    ? 3
    : selectedGradeId
    ? 2
    : 1;


  const getSubjectIcon = (iconName: string, iconClass = "size-3.5") => {
    switch (iconName) {
      case "Atom":
        return <AtomIcon className={iconClass} />;
      case "FlaskConical":
        return <FlaskConicalIcon className={iconClass} />;
      case "Binary":
        return <BinaryIcon className={iconClass} />;
      case "Code2":
        return <Code2Icon className={iconClass} />;
      case "Compass":
        return <CompassIcon className={iconClass} />;
      case "Shapes":
        return <ShapesIcon className={iconClass} />;
      default:
        return <BookOpenIcon className={iconClass} />;
    }
  };

  const isTreeSearching = treeSearch.trim().length > 0;
  const q = treeSearch.toLowerCase();

  return (
    <Sidebar
      collapsible="none"
      className={cn(
        "w-full lg:w-80 shrink-0 bg-transparent! text-sidebar-foreground rounded-l-2xl overflow-hidden min-h-[700px]",
        className
      )}
    >
      {/* Sidebar Header */}
      <SidebarHeader className="space-y-2.5 pt-0!">
        {/* <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-sidebar-foreground">
            <div className="p-1 rounded bg-sidebar-primary/10 text-sidebar-primary">
              <LayersIcon className="size-4" />
            </div>
            <span>Curriculum Tiers</span>
          </div>
          <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0 h-5">
            Level {currentLevelNum} of 5
          </Badge>
        </div> */}

        {/* Level Switcher Quick Step Tabs */}
        {/* <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-sidebar-accent/50 border border-sidebar-border text-[10px] font-medium text-center">
          <button
            onClick={() => jumpToLevel("grades")}
            className={cn(
              "py-1 rounded transition-all",
              currentLevelNum === 1
                ? "bg-primary text-primary-foreground font-bold shadow-xs"
                : "text-muted-foreground hover:text-sidebar-foreground"
            )}
            title="Level 1: Grades"
          >
            L1: Grade
          </button>
          <button
            onClick={() => jumpToLevel("subjects")}
            className={cn(
              "py-1 rounded transition-all",
              currentLevelNum === 2
                ? "bg-primary text-primary-foreground font-bold shadow-xs"
                : "text-muted-foreground hover:text-sidebar-foreground"
            )}
            title="Level 2: Subjects"
          >
            L2: Subj
          </button>
          <button
            onClick={() => jumpToLevel("modules")}
            className={cn(
              "py-1 rounded transition-all",
              currentLevelNum === 3
                ? "bg-primary text-primary-foreground font-bold shadow-xs"
                : "text-muted-foreground hover:text-sidebar-foreground"
            )}
            title="Level 3: Modules"
          >
            L3: Mod
          </button>
          <button
            onClick={() => jumpToLevel("units")}
            className={cn(
              "py-1 rounded transition-all",
              currentLevelNum === 4
                ? "bg-primary text-primary-foreground font-bold shadow-xs"
                : "text-muted-foreground hover:text-sidebar-foreground"
            )}
            title="Level 4: Units"
          >
            L4: Unit
          </button>
          <button
            onClick={() => jumpToLevel("lessons")}
            className={cn(
              "py-1 rounded transition-all",
              currentLevelNum === 5
                ? "bg-primary text-primary-foreground font-bold shadow-xs"
                : "text-muted-foreground hover:text-sidebar-foreground"
            )}
            title="Level 5: Lessons"
          >
            L5: Less
          </button>
        </div> */}

        {/* Tree Search Box */}
        <div className="relative">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
          <Input
            placeholder="Filter levels & topics..."
            value={treeSearch}
            onChange={(e) => setTreeSearch(e.target.value)}
            className="h-7 pl-7 text-xs bg-background"
          />
        </div>
      </SidebarHeader>

      {/* Sidebar Content */}
      <SidebarContent className="p-2 space-y-1 overflow-y-auto">
        {isLoading && grades.length === 0 ? (
          <div className="space-y-3 p-2">
            <Skeleton className="h-8 w-full rounded-lg" />
            <Skeleton className="h-6 w-3/4 rounded-md ml-2" />
            <Skeleton className="h-6 w-5/6 rounded-md ml-4" />
            <Skeleton className="h-5 w-2/3 rounded-md ml-6" />
            <Skeleton className="h-8 w-full rounded-lg mt-4" />
            <Skeleton className="h-6 w-3/4 rounded-md ml-2" />
            <Skeleton className="h-5 w-2/3 rounded-md ml-6" />
          </div>
        ) : (
          <>
            {/* Root: All Grades Overview Button */}
            <SidebarGroup className="p-0">
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={!selectedGradeId}
                      onClick={() => jumpToLevel("grades")}
                      className="font-semibold text-xs"
                    >
                      <SparklesIcon className="size-4 text-primary" />
                      <span>All Grades Overview</span>
                    </SidebarMenuButton>
                <SidebarMenuBadge className="text-[10px]">
                  {grades.length} Grades
                </SidebarMenuBadge>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>


        {/* Hierarchical Tree Groups */}
        <SidebarGroup className="p-0">
          {/* <SidebarGroupLabel className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold px-2">
            Academic Hierarchy
          </SidebarGroupLabel> */}
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {grades.map((grade) => {
                const isGradeActive = selectedGradeId === String(grade.id) && !selectedSubjectId;
                const isGradeInPath = selectedGradeId === String(grade.id);
                const isGradeExpanded = isTreeSearching ? true : !!expandedNodes[grade.id];

                // Search match
                if (
                  isTreeSearching &&
                  !grade.name.toLowerCase().includes(q) &&
                  !grade.subjects.some(
                    (s) =>
                      s.name.toLowerCase().includes(q) ||
                      s.modules.some(
                        (m) =>
                          m.name.toLowerCase().includes(q) ||
                          m.units.some((u) => u.name.toLowerCase().includes(q))
                      )
                  )
                ) {
                  return null;
                }

                return (
                  <SidebarMenuItem key={grade.id}>
                    {/* Grade Menu Button */}
                    <SidebarMenuButton
                      render={<div />}
                      isActive={isGradeActive}
                      onClick={() => navigate(grade.id)}
                      className={cn(
                        "text-xs font-semibold group/grade cursor-pointer",
                        isGradeInPath && !isGradeActive && "text-foreground font-bold"
                      )}
                    >
                      <button
                        onClick={(e) => toggleExpand(grade.id, e)}
                        className="p-0.5 rounded hover:bg-muted text-muted-foreground mr-0.5"
                      >
                        {isGradeExpanded ? (
                          <ChevronDownIcon className="size-3.5" />
                        ) : (
                          <ChevronRightIcon className="size-3.5" />
                        )}
                      </button>
                      <GraduationCapIcon className="size-4 text-blue-600 shrink-0" />
                      <span className="truncate">{grade.name}</span>
                    </SidebarMenuButton>

                    <SidebarMenuAction
                      showOnHover
                      title="Add Course"
                      onClick={(e) => {
                        e.stopPropagation();
                        openModal("course", { gradeId: grade.id });
                      }}
                    >
                      <PlusIcon className="size-3" />
                    </SidebarMenuAction>

                    <SidebarMenuBadge className="text-[10px] group-hover/menu-item:hidden">
                      {grade.subjects.length} subjs
                    </SidebarMenuBadge>

                    {/* Subjects Sub Menu */}
                    {isGradeExpanded && (
                      <SidebarMenuSub className="ml-4 pl-2 border-l border-blue-500/20 space-y-0.5 my-0.5">
                        {grade.subjects.map((subj) => {
                          const isSubjActive =
                            selectedSubjectId === String(subj.id) && !selectedModuleId;
                          const isSubjInPath = selectedSubjectId === String(subj.id);
                          const isSubjExpanded = isTreeSearching ? true : !!expandedNodes[subj.id];

                          if (
                            isTreeSearching &&
                            !subj.name.toLowerCase().includes(q) &&
                            !subj.modules.some(
                              (m) =>
                                m.name.toLowerCase().includes(q) ||
                                m.units.some((u) => u.name.toLowerCase().includes(q))
                            )
                          ) {
                            return null;
                          }

                          return (
                            <SidebarMenuSubItem key={subj.id} className="group/subj relative">
                              <SidebarMenuSubButton
                                render={<div />}
                                isActive={isSubjActive}
                                onClick={() => navigate(grade.id, subj.id)}
                                className={cn(
                                  "text-xs justify-between pr-6 cursor-pointer",
                                  isSubjInPath && !isSubjActive && "font-semibold text-foreground"
                                )}
                              >
                                <div className="flex items-center gap-1.5 truncate">
                                  <button
                                    onClick={(e) => toggleExpand(subj.id, e)}
                                    className="p-0.5 rounded hover:bg-muted text-muted-foreground"
                                  >
                                    {isSubjExpanded ? (
                                      <ChevronDownIcon className="size-3" />
                                    ) : (
                                      <ChevronRightIcon className="size-3" />
                                    )}
                                  </button>
                                  <span className="text-indigo-600 shrink-0">
                                    {getSubjectIcon(subj.iconName)}
                                  </span>
                                  <span className="truncate">{subj.name}</span>
                                </div>
                              </SidebarMenuSubButton>

                              {canDirectlyEdit() && (
                                <button
                                  title="Add Module"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openModal("module", {
                                      gradeId: grade.id,
                                      subjectId: subj.id,
                                    });
                                  }}
                                  className="absolute right-1 top-1.5 opacity-0 group-hover/subj:opacity-100 p-0.5 rounded hover:bg-muted text-muted-foreground transition-opacity"
                                >
                                  <PlusIcon className="size-3" />
                                </button>
                              )}

                              {/* Modules Sub Menu */}
                              {isSubjExpanded && (
                                <SidebarMenuSub className="ml-3 pl-2 border-l border-indigo-500/20 space-y-0.5 my-0.5">
                                  {subj.modules.map((mod) => {
                                    const isModActive =
                                      selectedModuleId === String(mod.id) && !selectedUnitId;
                                    const isModInPath = selectedModuleId === String(mod.id);
                                    const isModExpanded = isTreeSearching
                                      ? true
                                      : !!expandedNodes[mod.id];

                                    if (
                                      isTreeSearching &&
                                      !mod.name.toLowerCase().includes(q) &&
                                      !mod.units.some((u) =>
                                        u.name.toLowerCase().includes(q)
                                      )
                                    ) {
                                      return null;
                                    }

                                    return (
                                      <SidebarMenuSubItem
                                        key={mod.id}
                                        className="group/mod relative"
                                      >
                                        <SidebarMenuSubButton
                                          render={<div />}
                                          isActive={isModActive}
                                          onClick={() =>
                                            navigate(grade.id, subj.id, mod.id)
                                          }
                                          className={cn(
                                            "text-xs justify-between pr-6 cursor-pointer",
                                            isModInPath &&
                                              !isModActive &&
                                              "font-semibold text-foreground"
                                          )}
                                        >
                                          <div className="flex items-center gap-1.5 truncate">
                                            <button
                                              onClick={(e) => toggleExpand(mod.id, e)}
                                              className="p-0.5 rounded hover:bg-muted text-muted-foreground"
                                            >
                                              {isModExpanded ? (
                                                <ChevronDownIcon className="size-3" />
                                              ) : (
                                                <ChevronRightIcon className="size-3" />
                                              )}
                                            </button>
                                            <FolderKanbanIcon className="size-3 text-amber-600 shrink-0" />
                                            <span className="truncate">{mod.name}</span>
                                          </div>
                                        </SidebarMenuSubButton>

                                        {canDirectlyEdit() && (
                                          <button
                                            title="Add Unit"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openModal("unit", {
                                                gradeId: grade.id,
                                                subjectId: subj.id,
                                                moduleId: mod.id,
                                              });
                                            }}
                                            className="absolute right-1 top-1.5 opacity-0 group-hover/mod:opacity-100 p-0.5 rounded hover:bg-muted text-muted-foreground transition-opacity"
                                          >
                                            <PlusIcon className="size-3" />
                                          </button>
                                        )}

                                        {/* Units Sub Menu */}
                                        {isModExpanded && (
                                          <SidebarMenuSub className="ml-3 pl-2 border-l border-amber-500/20 space-y-0.5 my-0.5">
                                            {mod.units.map((unit) => {
                                              const isUnitActive =
                                                selectedUnitId === String(unit.id);

                                              if (
                                                isTreeSearching &&
                                                !unit.name.toLowerCase().includes(q)
                                              ) {
                                                return null;
                                              }

                                              return (
                                                <SidebarMenuSubItem
                                                  key={unit.id}
                                                  className="group/unit relative"
                                                >
                                                  <SidebarMenuSubButton
                                                    isActive={isUnitActive}
                                                    onClick={() =>
                                                      navigate(
                                                        grade.id,
                                                        subj.id,
                                                        mod.id,
                                                        unit.id
                                                      )
                                                    }
                                                    className="text-xs justify-between pr-6 cursor-pointer"
                                                  >
                                                    <div className="flex items-center gap-1.5 truncate">
                                                      <BookMarkedIcon className="size-3 text-emerald-600 shrink-0" />
                                                      <span className="truncate">
                                                        {unit.name}
                                                      </span>
                                                    </div>
                                                    <span className="text-[9px] px-1 py-0 rounded bg-muted text-muted-foreground font-mono">
                                                      {unit.lessons.length}L
                                                    </span>
                                                  </SidebarMenuSubButton>

                                                  {canDirectlyEdit() && (
                                                    <button
                                                      title="Add Lesson"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        openModal("lesson", {
                                                          gradeId: grade.id,
                                                          subjectId: subj.id,
                                                          moduleId: mod.id,
                                                          unitId: unit.id,
                                                        });
                                                      }}
                                                      className="absolute right-1 top-1.5 opacity-0 group-hover/unit:opacity-100 p-0.5 rounded hover:bg-muted text-muted-foreground transition-opacity"
                                                    >
                                                      <PlusIcon className="size-3" />
                                                    </button>
                                                  )}
                                                </SidebarMenuSubItem>
                                              );
                                            })}
                                          </SidebarMenuSub>
                                        )}
                                      </SidebarMenuSubItem>
                                    );
                                  })}
                                </SidebarMenuSub>
                              )}
                            </SidebarMenuSubItem>
                          );
                        })}
                      </SidebarMenuSub>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
          </>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
