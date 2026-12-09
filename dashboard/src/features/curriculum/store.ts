import { create } from "zustand";
import {
  GradeLevel,
  CourseSubject,
  CurriculumModule,
  CurriculumUnit,
  CurriculumLesson,
  CurriculumExam,
  HierarchyViewMode,
  CurriculumEntityType,
} from "@/types/curriculum";
import { ContentStatus, User } from "@/types";
import {
  CourseFormInput,
  ModuleFormInput,
  UnitFormInput,
  LessonFormInput,
  ExamFormInput,
} from "@/lib/validations/curriculum";
import { useEmailStore } from "@/features/emails/store";
import {
  getCurriculumHierarchyAction,
  createSubjectAction,
  updateSubjectAction,
  createUnitAction,
  updateUnitAction,
  createLessonAction,
  createExamAction,
  updateLessonAction,
  deleteEntityAction,
  publishLessonAction,
  approveLessonAction,
} from "@/actions/curriculum";

const STORE_TTL_MS = 60_000;
let hierarchyInFlight: Promise<void> | null = null;

export type ModalType = "course" | "module" | "unit" | "lesson" | "exam" | null;

export interface ModalContext {
  gradeId?: string | number;
  subjectId?: string | number;
  moduleId?: string | number;
  unitId?: string | number;
}

interface CurriculumState {
  grades: GradeLevel[];
  activeDetailItem: (CurriculumLesson | CurriculumExam) | null;
  viewMode: HierarchyViewMode;
  searchQuery: string;
  selectedStatus: string;
  selectedDifficulty: string;
  activeModal: ModalType;
  modalContext: ModalContext;
  isLoading: boolean;
  loadError: string | null;

  // View & Filter Actions
  setViewMode: (mode: HierarchyViewMode) => void;
  setSearchQuery: (query: string) => void;
  setSelectedStatus: (status: string) => void;
  setSelectedDifficulty: (diff: string) => void;

  // Detail Drawer
  openDetail: (item: (CurriculumLesson | CurriculumExam) | null) => void;
  closeDetail: () => void;

  // Modal Actions
  openModal: (type: ModalType, context?: ModalContext) => void;
  closeModal: () => void;

  // Server-Side Hydration
  setGrades: (grades: GradeLevel[]) => void;
  loadHierarchyFromDb: (force?: boolean) => Promise<void>;
  lastFetchedAt: number;

  // CRUD & Workflow Actions
  addCourse: (input: CourseFormInput) => CourseSubject;
  addModule: (input: ModuleFormInput) => CurriculumModule;
  addUnit: (input: UnitFormInput) => CurriculumUnit;
  addLesson: (
    input: LessonFormInput & {
      noteSections?: Array<{
        id?: number;
        title: string;
        sectionType?: "html" | "text" | "tip" | "phase" | "image";
        content: string;
        imageUrl?: string | null;
      }>;
    },
    author: User
  ) => CurriculumLesson;
  addExam: (input: ExamFormInput, author: User) => CurriculumExam;
  updateLesson: (
    lessonId: string | number,
    updates: Partial<CurriculumLesson> & {
      noteSections?: Array<{
        id?: number;
        title: string;
        sectionType?: "html" | "text" | "tip" | "phase" | "image";
        content: string;
        imageUrl?: string | null;
      }>;
    }
  ) => void;
  findLessonById: (lessonId: string | number) => {
    lesson: CurriculumLesson;
    gradeId: string | number;
    subjectId: string | number;
    moduleId: string | number;
    unitId: string | number;
  } | null;
  deleteLesson: (lessonId: string | number) => void;
  submitLessonForReview: (lessonId: string | number) => void;
  approveLesson: (lessonId: string | number, reviewerName: string) => void;
  publishLesson: (lessonId: string | number) => void;
  deleteEntity: (type: CurriculumEntityType, id: string | number) => void;
  updateEntity: (
    type: CurriculumEntityType,
    id: string | number,
    updates: { name?: string; title?: string; description?: string; summary?: string }
  ) => void;

  // Helpers
  getCurriculumStats: () => {
    totalGrades: number;
    totalCourses: number;
    totalModules: number;
    totalUnits: number;
    totalLessons: number;
    totalExams: number;
    publishedLessons: number;
    pendingReviews: number;
  };
}

export const useCurriculumStore = create<CurriculumState>()(
  (set, get) => ({
      grades: [],
      activeDetailItem: null,
      viewMode: "drill-down",
      searchQuery: "",
      selectedStatus: "All",
      selectedDifficulty: "All",
      activeModal: null,
      modalContext: {},
      isLoading: false,
      loadError: null,

      setGrades: (grades) => set({ grades }),

      lastFetchedAt: 0,

      loadHierarchyFromDb: async (force = false) => {
        // Serve from memory if fresh (avoids refetching on every tab switch)
        if (!force && get().grades.length > 0 && Date.now() - get().lastFetchedAt < STORE_TTL_MS) return;
        if (hierarchyInFlight) return hierarchyInFlight;
        hierarchyInFlight = (async () => {
        set({ isLoading: get().grades.length === 0, loadError: null });
        try {
          const res = await getCurriculumHierarchyAction();
          if (res.success && res.data) {
            set({ grades: res.data, lastFetchedAt: Date.now() });
          } else {
            set({ loadError: res.error || "Failed to load curriculum." });
          }
        } catch (e) {
          console.error("Error loading hierarchy from DB:", e);
          set({ loadError: e instanceof Error ? e.message : "Failed to load curriculum." });
        } finally {
          set({ isLoading: false });
          hierarchyInFlight = null;
        }
        })();
        return hierarchyInFlight;
      },

  openDetail: (item) => {
    set({ activeDetailItem: item });
  },

  closeDetail: () => {
    set({ activeDetailItem: null });
  },


  setViewMode: (mode) => set({ viewMode: mode }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSelectedStatus: (status) => set({ selectedStatus: status }),
  setSelectedDifficulty: (diff) => set({ selectedDifficulty: diff }),

  openModal: (type, context = {}) => {
    set({
      activeModal: type,
      modalContext: {
        gradeId: context.gradeId || undefined,
        subjectId: context.subjectId || undefined,
        moduleId: context.moduleId || undefined,
        unitId: context.unitId || undefined,
      },
    });
  },

  closeModal: () => {
    set({ activeModal: null, modalContext: {} });
  },

  addCourse: (input) => {
    const today = new Date().toISOString().split("T")[0];
    const newCourseId = `subj-${Date.now()}`;
    const leadEmail = input.leadEducator
      ? `${input.leadEducator.toLowerCase().replace(/[^a-z0-9]/g, ".")}@learnsteer.edu`
      : "educator@learnsteer.edu";

    const newCourse: CourseSubject = {
      id: newCourseId,
      gradeId: input.gradeId,
      name: input.name,
      code: input.code.toUpperCase(),
      stream: "Bio Science",
      medium: "Sinhala",
      iconName: input.iconName || "BookOpen",
      leadEducator: input.leadEducator,
      leadEducatorEmail: leadEmail,
      description: input.description,
      colorScheme: input.colorScheme || "indigo",
      modules: [],
      createdAt: today,
      updatedAt: today,
    };

    set((state) => ({
      grades: state.grades.map((grade) =>
        grade.id === input.gradeId
          ? { ...grade, subjects: [...grade.subjects, newCourse] }
          : grade
      ),
    }));

    // Trigger Server Action to persist in PostgreSQL database
    createSubjectAction(input).then((res) => {
      if (res.success && res.data) {
        // Sync generated DB ID with state
        set((state) => ({
          grades: state.grades.map((grade) =>
            grade.id === input.gradeId
              ? {
                  ...grade,
                  subjects: grade.subjects.map((s) =>
                    s.id === newCourseId ? { ...s, id: res.data.id } : s
                  ),
                }
              : grade
          ),
        }));
      }
    });

    return newCourse;
  },

  addModule: (input) => {
    const today = new Date().toISOString().split("T")[0];
    const newModuleId = `mod-${Date.now()}`;
    const newModule: CurriculumModule = {
      id: newModuleId,
      subjectId: input.subjectId,
      gradeId: input.gradeId,
      order: input.order || 1,
      name: input.name,
      code: input.code,
      description: input.description,
      estimatedHours: input.estimatedHours || 20,
      units: [],
      createdAt: today,
      updatedAt: today,
    };

    set((state) => ({
      grades: state.grades.map((grade) =>
        grade.id === input.gradeId
          ? {
              ...grade,
              subjects: grade.subjects.map((sub) =>
                sub.id === input.subjectId
                  ? { ...sub, modules: [...sub.modules, newModule] }
                  : sub
              ),
            }
          : grade
      ),
    }));

    return newModule;
  },

  addUnit: (input) => {
    const today = new Date().toISOString().split("T")[0];
    const newUnitId = `unit-${Date.now()}`;
    const newUnit: CurriculumUnit = {
      id: newUnitId,
      moduleId: input.moduleId,
      subjectId: input.subjectId,
      gradeId: input.gradeId,
      order: input.order || 1,
      unitNumber: input.order || 1,
      name: input.name,
      code: input.code,
      summary: input.summary,
      difficulty: input.difficulty,
      learningCompetencies: input.learningCompetencies || [],
      lessons: [],
      exams: [],
      createdAt: today,
      updatedAt: today,
    };

    set((state) => ({
      grades: state.grades.map((grade) =>
        grade.id === input.gradeId
          ? {
              ...grade,
              subjects: grade.subjects.map((sub) =>
                sub.id === input.subjectId
                  ? {
                      ...sub,
                      modules: sub.modules.map((mod) =>
                        mod.id === input.moduleId
                          ? { ...mod, units: [...mod.units, newUnit] }
                          : mod
                      ),
                    }
                  : sub
              ),
            }
          : grade
      ),
    }));

    // Trigger Server Action to persist in PostgreSQL database
    createUnitAction({
      ...input,
      subjectId: input.subjectId,
      order: input.order,
    }).then((res) => {
      if (res.success && res.data) {
        set((state) => ({
          grades: state.grades.map((grade) =>
            grade.id === input.gradeId
              ? {
                  ...grade,
                  subjects: grade.subjects.map((sub) =>
                    sub.id === input.subjectId
                      ? {
                          ...sub,
                          modules: sub.modules.map((mod) =>
                            mod.id === input.moduleId
                              ? {
                                  ...mod,
                                  units: mod.units.map((u) =>
                                    u.id === newUnitId ? { ...u, id: res.data.id } : u
                                  ),
                                }
                              : mod
                          ),
                        }
                      : sub
                  ),
                }
              : grade
          ),
        }));
      }
    });

    return newUnit;
  },

  addLesson: (input, author) => {
    const today = new Date().toISOString().split("T")[0];
    const newLessonId = `les-${Date.now()}`;
    const initialStatus = (input.status || "Draft") as ContentStatus;

    const newLesson: CurriculumLesson = {
      id: newLessonId,
      unitId: input.unitId,
      moduleId: input.moduleId,
      subjectId: input.subjectId || "",
      gradeId: input.gradeId,
      order: 1,
      lessonNumber: 1,
      title: input.title,
      type: input.type,
      instructor: author.name,
      videoUrl: input.videoUrl || "https://www.youtube.com",
      durationMin: input.targetMinutes || 45,
      isVisible: true,
      isLocked: false,
      status: initialStatus,
      targetMinutes: input.targetMinutes || 45,
      targetDifficulty: input.targetDifficulty || "Intermediate",
      author: author.name,
      authorEmail: author.email,
      reviewer: input.reviewer,
      reviewerEmail: `${(input.reviewer || "reviewer").toLowerCase().replace(/[^a-z0-9]/g, ".")}@learnsteer.edu`,
      summary: input.summary,
      bodyHtml: input.bodyHtml || `<p>${input.summary}</p>`,
      keyTakeaways: input.keyTakeaways || [],
      resources: [],
      tags: input.tags || [],
      createdAt: today,
      updatedAt: today,
      viewsCount: 0,
    };

    set((state) => ({
      grades: state.grades.map((grade) =>
        grade.id === input.gradeId
          ? {
              ...grade,
              subjects: grade.subjects.map((sub) =>
                sub.id === input.subjectId
                  ? {
                      ...sub,
                      modules: sub.modules.map((mod) =>
                        mod.id === input.moduleId
                          ? {
                              ...mod,
                              units: mod.units.map((unit) =>
                                unit.id === input.unitId
                                  ? {
                                      ...unit,
                                      lessons: [newLesson, ...unit.lessons],
                                    }
                                  : unit
                              ),
                            }
                          : mod
                      ),
                    }
                  : sub
              ),
            }
          : grade
      ),
      activeDetailItem: newLesson,
    }));

    // Trigger Server Action to persist in PostgreSQL database
    createLessonAction({
      ...input,
      unitId: input.unitId,
      authorName: author.name,
      authorEmail: author.email,
    }).then((res) => {
      if (res.success && res.data) {
        set((state) => ({
          grades: state.grades.map((grade) =>
            grade.id === input.gradeId
              ? {
                  ...grade,
                  subjects: grade.subjects.map((sub) =>
                    sub.id === input.subjectId
                      ? {
                          ...sub,
                          modules: sub.modules.map((mod) =>
                            mod.id === input.moduleId
                              ? {
                                  ...mod,
                                  units: mod.units.map((unit) =>
                                    unit.id === input.unitId
                                      ? {
                                          ...unit,
                                          lessons: unit.lessons.map((l) =>
                                            l.id === newLessonId ? { ...l, id: res.data.id } : l
                                          ),
                                        }
                                      : unit
                                  ),
                                }
                              : mod
                          ),
                        }
                      : sub
                  ),
                }
              : grade
          ),
          activeDetailItem:
            state.activeDetailItem && state.activeDetailItem.id === newLessonId
              ? { ...state.activeDetailItem, id: res.data.id }
              : state.activeDetailItem,
        }));
      }
    });

    // Trigger review notification if submitted
    if (initialStatus === "Pending Review") {
      useEmailStore.getState().logEmail({
        recipient: newLesson.reviewerEmail || "approver@learnsteer.edu",
        recipientRole: "Content Approver",
        subject: `[Curriculum Review Requested] "${newLesson.title}"`,
        eventType: "Content Submitted for Review",
        metadata: {
          lessonId: String(newLesson.id),
          title: newLesson.title,
          submittedBy: String(newLesson.author || author.name),
          gradeId: String(newLesson.gradeId || ""),
        },
      });
    }

    return newLesson;
  },

  addExam: (input, author) => {
    const today = new Date().toISOString().split("T")[0];
    const newExamId = `exam-${Date.now()}`;
    const initialStatus = (input.status || "Draft") as ContentStatus;

    const newExam: CurriculumExam = {
      id: newExamId,
      unitId: input.unitId,
      moduleId: input.moduleId,
      subjectId: input.subjectId || "",
      gradeId: input.gradeId,
      title: input.title,
      type: input.type,
      durationMinutes: input.durationMinutes || 60,
      totalMarks: input.totalMarks || 100,
      passingPercentage: input.passingPercentage || 60,
      questionsCount: input.questionsCount || 20,
      status: initialStatus,
      author: author.name,
      reviewer: input.reviewer,
      summary: input.summary,
      createdAt: today,
      updatedAt: today,
    };

    set((state) => ({
      grades: state.grades.map((grade) =>
        grade.id === input.gradeId
          ? {
              ...grade,
              subjects: grade.subjects.map((sub) =>
                sub.id === input.subjectId
                  ? {
                      ...sub,
                      modules: sub.modules.map((mod) =>
                        mod.id === input.moduleId
                          ? {
                              ...mod,
                              units: mod.units.map((unit) =>
                                unit.id === input.unitId
                                  ? {
                                      ...unit,
                                      exams: [newExam, ...unit.exams],
                                    }
                                  : unit
                              ),
                            }
                          : mod
                      ),
                    }
                  : sub
              ),
            }
          : grade
      ),
      activeDetailItem: newExam,
    }));

    // Trigger Server Action to persist in PostgreSQL database
    createExamAction({
      ...input,
      unitId: input.unitId,
      subjectId: input.subjectId,
    });

    return newExam;
  },

  updateLesson: (lessonId, updates) => {
    const today = new Date().toISOString().split("T")[0];
    set((state) => ({
      grades: state.grades.map((grade) => ({
        ...grade,
        subjects: grade.subjects.map((sub) => ({
          ...sub,
          modules: sub.modules.map((mod) => ({
            ...mod,
            units: mod.units.map((unit) => ({
              ...unit,
              lessons: unit.lessons.map((les) =>
                les.id === lessonId ? { ...les, ...updates, updatedAt: today } : les
              ),
            })),
          })),
        })),
      })),
      activeDetailItem:
        state.activeDetailItem && state.activeDetailItem.id === lessonId
          ? ({ ...state.activeDetailItem, ...updates, updatedAt: today } as CurriculumLesson)
          : state.activeDetailItem,
    }));

    // Trigger Server Action
    updateLessonAction(lessonId, {
      title: updates.title,
      instructor: updates.instructor,
      authorEmail: updates.authorEmail,
      videoUrl: updates.videoUrl,
      durationMin: updates.durationMin ?? updates.targetMinutes,
      lessonType: updates.type,
      type: updates.type,
      isVisible: updates.isVisible,
      isLocked: updates.isLocked,
      summary: updates.summary,
      bodyHtml: updates.bodyHtml,
      noteSections: updates.noteSections,
      targetDifficulty: updates.targetDifficulty,
      reviewer: updates.reviewer,
      reviewerEmail: updates.reviewerEmail,
      reviewNotes: updates.reviewNotes,
      tags: updates.tags,
      status: updates.status,
    });
  },

  findLessonById: (lessonId) => {
    const { grades } = get();
    for (const grade of grades) {
      for (const subject of grade.subjects) {
        for (const mod of subject.modules) {
          for (const unit of mod.units) {
            const lesson = unit.lessons.find((l) => l.id === lessonId || String(l.id) === String(lessonId));
            if (lesson) {
              return {
                lesson,
                gradeId: grade.id,
                subjectId: subject.id,
                moduleId: mod.id,
                unitId: unit.id,
              };
            }
          }
        }
      }
    }
    return null;
  },

  deleteLesson: (lessonId) => {
    set((state) => ({
      grades: state.grades.map((grade) => ({
        ...grade,
        subjects: grade.subjects.map((sub) => ({
          ...sub,
          modules: sub.modules.map((mod) => ({
            ...mod,
            units: mod.units.map((unit) => ({
              ...unit,
              lessons: unit.lessons.filter((les) => les.id !== lessonId),
            })),
          })),
        })),
      })),
      activeDetailItem:
        state.activeDetailItem?.id === lessonId ? null : state.activeDetailItem,
    }));

    // Trigger Server Action
    deleteEntityAction("lesson", lessonId);
  },

  submitLessonForReview: (lessonId) => {
    const today = new Date().toISOString().split("T")[0];
    set((state) => ({
      grades: state.grades.map((grade) => ({
        ...grade,
        subjects: grade.subjects.map((sub) => ({
          ...sub,
          modules: sub.modules.map((mod) => ({
            ...mod,
            units: mod.units.map((unit) => ({
              ...unit,
              lessons: unit.lessons.map((les) =>
                les.id === lessonId
                  ? { ...les, status: "Pending Review" as ContentStatus, updatedAt: today }
                  : les
              ),
            })),
          })),
        })),
      })),
      activeDetailItem:
        state.activeDetailItem && state.activeDetailItem.id === lessonId
          ? ({
              ...state.activeDetailItem,
              status: "Pending Review",
              updatedAt: today,
            } as CurriculumLesson)
          : state.activeDetailItem,
    }));
  },

  approveLesson: (lessonId, reviewerName) => {
    const today = new Date().toISOString().split("T")[0];
    set((state) => ({
      grades: state.grades.map((grade) => ({
        ...grade,
        subjects: grade.subjects.map((sub) => ({
          ...sub,
          modules: sub.modules.map((mod) => ({
            ...mod,
            units: mod.units.map((unit) => ({
              ...unit,
              lessons: unit.lessons.map((les) =>
                les.id === lessonId
                  ? {
                      ...les,
                      status: "Published" as ContentStatus,
                      isVisible: true,
                      reviewer: reviewerName,
                      updatedAt: today,
                    }
                  : les
              ),
            })),
          })),
        })),
      })),
      activeDetailItem:
        state.activeDetailItem && state.activeDetailItem.id === lessonId
          ? ({
              ...state.activeDetailItem,
              status: "Published",
              isVisible: true,
              reviewer: reviewerName,
              updatedAt: today,
            } as CurriculumLesson)
          : state.activeDetailItem,
    }));

    // Trigger Server Action
    approveLessonAction(lessonId, reviewerName);
  },

  publishLesson: (lessonId) => {
    const today = new Date().toISOString().split("T")[0];
    set((state) => ({
      grades: state.grades.map((grade) => ({
        ...grade,
        subjects: grade.subjects.map((sub) => ({
          ...sub,
          modules: sub.modules.map((mod) => ({
            ...mod,
            units: mod.units.map((unit) => ({
              ...unit,
              lessons: unit.lessons.map((les) =>
                les.id === lessonId
                  ? { ...les, status: "Published" as ContentStatus, isVisible: true, updatedAt: today }
                  : les
              ),
            })),
          })),
        })),
      })),
      activeDetailItem:
        state.activeDetailItem && state.activeDetailItem.id === lessonId
          ? ({
              ...state.activeDetailItem,
              status: "Published",
              isVisible: true,
              updatedAt: today,
            } as CurriculumLesson)
          : state.activeDetailItem,
    }));

    // Trigger Server Action
    publishLessonAction(lessonId);
  },

  deleteEntity: (type, id) => {
    if (type === "grade") {
      set((state) => ({
        grades: state.grades.filter((g) => g.id !== id),
      }));
    } else if (type === "course" || type === "subject") {
      set((state) => ({
        grades: state.grades.map((g) => ({
          ...g,
          subjects: g.subjects.filter((s) => s.id !== id),
        })),
      }));
      deleteEntityAction("subject", id);
    } else if (type === "module") {
      set((state) => ({
        grades: state.grades.map((g) => ({
          ...g,
          subjects: g.subjects.map((s) => ({
            ...s,
            modules: s.modules.filter((m) => m.id !== id),
          })),
        })),
      }));
    } else if (type === "unit") {
      set((state) => ({
        grades: state.grades.map((g) => ({
          ...g,
          subjects: g.subjects.map((s) => ({
            ...s,
            modules: s.modules.map((m) => ({
              ...m,
              units: m.units.filter((u) => u.id !== id),
            })),
          })),
        })),
      }));
      deleteEntityAction("unit", id);
    } else if (type === "lesson") {
      get().deleteLesson(id);
    } else if (type === "exam") {
      set((state) => ({
        grades: state.grades.map((g) => ({
          ...g,
          subjects: g.subjects.map((s) => ({
            ...s,
            modules: s.modules.map((m) => ({
              ...m,
              units: m.units.map((u) => ({
                ...u,
                exams: u.exams.filter((e) => e.id !== id),
              })),
            })),
          })),
        })),
        activeDetailItem: state.activeDetailItem?.id === id ? null : state.activeDetailItem,
      }));
      deleteEntityAction("exam", id);
    }
  },

  updateEntity: (type, id, updates) => {
    const today = new Date().toISOString().split("T")[0];
    if (type === "course" || type === "subject") {
      void updateSubjectAction(id, { name: updates.name });
    } else if (type === "unit") {
      void updateUnitAction(id, {
        name: updates.name,
        description: updates.description ?? updates.summary,
      });
    }
    set((state) => ({
      grades: state.grades.map((g) => {
        if (type === "grade" && g.id === id) {
          return { ...g, name: updates.name || g.name, description: updates.description || g.description, updatedAt: today };
        }
        return {
          ...g,
          subjects: g.subjects.map((s) => {
            if ((type === "course" || type === "subject") && s.id === id) {
              return { ...s, name: updates.name || s.name, description: updates.description || s.description, updatedAt: today };
            }
            return {
              ...s,
              modules: s.modules.map((m) => {
                if (type === "module" && m.id === id) {
                  return { ...m, name: updates.name || m.name, description: updates.description || m.description, updatedAt: today };
                }
                return {
                  ...m,
                  units: m.units.map((u) => {
                    if (type === "unit" && u.id === id) {
                      return { ...u, name: updates.name || u.name, summary: updates.summary || u.summary, updatedAt: today };
                    }
                    return {
                      ...u,
                      lessons: u.lessons.map((les) => {
                        if (type === "lesson" && les.id === id) {
                          return { ...les, title: updates.title || les.title, summary: updates.summary || les.summary, updatedAt: today };
                        }
                        return les;
                      }),
                      exams: u.exams.map((ex) => {
                        if (type === "exam" && ex.id === id) {
                          return { ...ex, title: updates.title || ex.title, summary: updates.summary || ex.summary, updatedAt: today };
                        }
                        return ex;
                      }),
                    };
                  }),
                };
              }),
            };
          }),
        };
      }),
      activeDetailItem:
        state.activeDetailItem && state.activeDetailItem.id === id
          ? ({
              ...state.activeDetailItem,
              title: updates.title || (state.activeDetailItem as any).title,
              name: updates.name || (state.activeDetailItem as any).name,
              summary: updates.summary || (state.activeDetailItem as any).summary,
              description: updates.description || (state.activeDetailItem as any).description,
              updatedAt: today,
            } as any)
          : state.activeDetailItem,
    }));

    if (type === "lesson") {
      updateLessonAction(id, {
        title: updates.title,
        summary: updates.summary,
      });
    }
  },

  getCurriculumStats: () => {
    const { grades } = get();
    let totalCourses = 0;
    let totalModules = 0;
    let totalUnits = 0;
    let totalLessons = 0;
    let totalExams = 0;
    let publishedLessons = 0;
    let pendingReviews = 0;

    grades.forEach((g) => {
      totalCourses += g.subjects.length;
      g.subjects.forEach((s) => {
        totalModules += s.modules.length;
        s.modules.forEach((m) => {
          totalUnits += m.units.length;
          m.units.forEach((u) => {
            totalLessons += u.lessons.length;
            totalExams += u.exams.length;
            u.lessons.forEach((l) => {
              if (l.status === "Published") publishedLessons++;
              if (l.status === "Pending Review") pendingReviews++;
            });
          });
        });
      });
    });

    return {
      totalGrades: grades.length,
      totalCourses,
      totalModules,
      totalUnits,
      totalLessons,
      totalExams,
      publishedLessons,
      pendingReviews,
    };
  },
}),
);
