"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCurriculumStore } from "@/features/curriculum/store";
import { useAuthStore } from "@/features/authentication/store";
import {
  GraduationCapIcon,
  FolderKanbanIcon,
  BookMarkedIcon,
  FileTextIcon,
  AwardIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { LessonContentType, ExamType } from "@/types/curriculum";
import { ContentStatus, TargetDifficulty, User } from "@/types";

// =========================================================
// 1. CREATE COURSE / SUBJECT MODAL
// =========================================================
function CreateCourseModal() {
  const { activeModal, modalContext, closeModal, grades, addCourse } = useCurriculumStore();
  const { currentUser } = useAuthStore();

  const [selectedGradeId, setSelectedGradeId] = React.useState<string>(
    modalContext.gradeId ? String(modalContext.gradeId) : (grades.length > 0 ? String(grades[0].id) : "grade-12")
  );
  const [courseName, setCourseName] = React.useState("");
  const [courseCode, setCourseCode] = React.useState("");
  const [courseLead, setCourseLead] = React.useState(currentUser?.name || "Dr. Sarah Jenkins");
  const [courseDesc, setCourseDesc] = React.useState("");
  const [courseColor, setCourseColor] = React.useState("blue");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim() || !courseCode.trim() || !courseDesc.trim()) {
      toast.error("Please fill in all required course fields");
      return;
    }

    addCourse({
      gradeId: selectedGradeId,
      name: courseName,
      code: courseCode,
      leadEducator: courseLead,
      description: courseDesc,
      colorScheme: courseColor,
      iconName: "BookOpen",
    });

    toast.success(`Course "${courseName}" created successfully!`);
    closeModal();
  };

  return (
    <Dialog open={activeModal === "course"} onOpenChange={(open) => !open && closeModal()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
                <GraduationCapIcon className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Create Academic Subject / Course
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Define a high-level course belonging to a grade tier
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Grade Level *</Label>
              <Select value={selectedGradeId} onValueChange={(val) => val && setSelectedGradeId(val)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Grade" />
                </SelectTrigger>
                <SelectContent>
                  {grades.map((g) => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name} ({g.level})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Subject Code *</Label>
              <Input
                placeholder="e.g. PHY-12 or CHEM-11"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Subject / Course Name *</Label>
            <Input
              placeholder="e.g. Advanced Physics or Pure Mathematics"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Lead Educator</Label>
              <Input
                placeholder="e.g. Dr. Sarah Jenkins"
                value={courseLead}
                onChange={(e) => setCourseLead(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Theme Color Palette</Label>
              <Select value={courseColor} onValueChange={(val) => val && setCourseColor(val)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Color" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blue">Blue (Science & Physics)</SelectItem>
                  <SelectItem value="emerald">Emerald (Chemistry & Biology)</SelectItem>
                  <SelectItem value="amber">Amber (Mathematics)</SelectItem>
                  <SelectItem value="purple">Purple (Computer Science)</SelectItem>
                  <SelectItem value="rose">Rose (Arts & Humanities)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Course Description *</Label>
            <Textarea
              placeholder="Provide a syllabus summary, learning goals, and examination scope..."
              value={courseDesc}
              onChange={(e) => setCourseDesc(e.target.value)}
              rows={3}
              className="resize-none text-xs"
              required
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
              Create Subject
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// =========================================================
// 2. CREATE MODULE MODAL
// =========================================================
function CreateModuleModal() {
  const { activeModal, modalContext, closeModal, grades, addModule } = useCurriculumStore();

  const initialGradeId = modalContext.gradeId ? String(modalContext.gradeId) : (grades.length > 0 ? String(grades[0].id) : "grade-12");
  const [selectedGradeId, setSelectedGradeId] = React.useState<string>(initialGradeId);

  const currentGrade = grades.find((g) => String(g.id) === selectedGradeId);
  const currentSubjectList = currentGrade?.subjects || [];

  const initialSubjId = modalContext.subjectId
    ? String(modalContext.subjectId)
    : currentSubjectList.length > 0
    ? String(currentSubjectList[0].id)
    : "";
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>(initialSubjId);

  const [moduleName, setModuleName] = React.useState("");
  const [moduleCode, setModuleCode] = React.useState("");
  const [moduleHours, setModuleHours] = React.useState(36);
  const [moduleDesc, setModuleDesc] = React.useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) {
      toast.error("Please select a subject first");
      return;
    }
    if (!moduleName.trim() || !moduleDesc.trim()) {
      toast.error("Please fill in module title and description");
      return;
    }

    const currentSubj = currentSubjectList.find((s) => s.id === selectedSubjectId);
    const modCount = (currentSubj?.modules.length || 0) + 1;
    const generatedCode = moduleCode.trim() || `MOD-0${modCount}`;

    addModule({
      gradeId: selectedGradeId,
      subjectId: selectedSubjectId,
      name: moduleName,
      code: generatedCode,
      order: modCount,
      estimatedHours: moduleHours,
      description: moduleDesc,
    });

    toast.success(`Module "${moduleName}" added to ${currentSubj?.name}!`);
    closeModal();
  };

  return (
    <Dialog open={activeModal === "module"} onOpenChange={(open) => !open && closeModal()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <FolderKanbanIcon className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Create Curriculum Module
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Define a core thematic section within a subject (e.g. Mechanics)
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Grade Level</Label>
              <Select
                value={selectedGradeId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedGradeId(val);
                    const g = grades.find((item) => item.id === val);
                    if (g && g.subjects.length > 0) {
                      setSelectedSubjectId(String(g.subjects[0].id));
                    }
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Grade" />
                </SelectTrigger>
                <SelectContent>
                  {grades.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Parent Subject / Course *</Label>
              <Select
                value={selectedSubjectId}
                onValueChange={(val) => val && setSelectedSubjectId(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Course" />
                </SelectTrigger>
                <SelectContent>
                  {currentSubjectList.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Module Title *</Label>
              <Input
                placeholder="e.g. Mechanics or Waves & Oscillations"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Module Code (Optional)</Label>
              <Input
                placeholder="e.g. MECH-01"
                value={moduleCode}
                onChange={(e) => setModuleCode(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Estimated Study Hours</Label>
              <Input
                type="number"
                min={1}
                value={moduleHours}
                onChange={(e) => setModuleHours(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Module Overview & Scope *</Label>
              <Textarea
                placeholder="Describe the scientific theories and mathematical models covered in this module..."
                value={moduleDesc}
                onChange={(e) => setModuleDesc(e.target.value)}
                rows={3}
                required
              />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" className="font-semibold bg-amber-600 hover:bg-amber-700 text-white">
              Create Module
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// =========================================================
// 3. CREATE UNIT MODAL
// =========================================================
function CreateUnitModal() {
  const { activeModal, modalContext, closeModal, grades, addUnit } = useCurriculumStore();

  const initialGradeId = modalContext.gradeId ? String(modalContext.gradeId) : (grades.length > 0 ? String(grades[0].id) : "grade-12");
  const [selectedGradeId, setSelectedGradeId] = React.useState<string>(initialGradeId);

  const currentGrade = grades.find((g) => String(g.id) === selectedGradeId);
  const currentSubjectList = currentGrade?.subjects || [];

  const initialSubjId = modalContext.subjectId
    ? String(modalContext.subjectId)
    : currentSubjectList.length > 0
    ? String(currentSubjectList[0].id)
    : "";
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>(initialSubjId);

  const currentSubj = currentSubjectList.find((s) => String(s.id) === selectedSubjectId);
  const currentModuleList = currentSubj?.modules || [];

  const initialModId = modalContext.moduleId
    ? String(modalContext.moduleId)
    : currentModuleList.length > 0
    ? String(currentModuleList[0].id)
    : "";
  const [selectedModuleId, setSelectedModuleId] = React.useState<string>(initialModId);

  const [unitName, setUnitName] = React.useState("");
  const [unitCode, setUnitCode] = React.useState("");
  const [unitDifficulty, setUnitDifficulty] = React.useState<TargetDifficulty>("Intermediate");
  const [unitSummary, setUnitSummary] = React.useState("");
  const [unitCompetencies, setUnitCompetencies] = React.useState<string[]>([
    "Understand fundamental concepts and physical representations",
  ]);
  const [newCompetency, setNewCompetency] = React.useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModuleId) {
      toast.error("Please select a parent module first");
      return;
    }
    if (!unitName.trim() || !unitSummary.trim()) {
      toast.error("Please fill in unit title and summary");
      return;
    }

    const currentMod = currentModuleList.find((m) => String(m.id) === selectedModuleId);
    const unitCount = (currentMod?.units.length || 0) + 1;
    const generatedCode = unitCode.trim() || `UNIT-0${unitCount}`;

    addUnit({
      gradeId: selectedGradeId,
      subjectId: selectedSubjectId,
      moduleId: selectedModuleId,
      name: unitName,
      code: generatedCode,
      order: unitCount,
      difficulty: unitDifficulty,
      summary: unitSummary,
      learningCompetencies: unitCompetencies.filter((c) => c.trim().length > 0),
    });

    toast.success(`Unit "${unitName}" created successfully!`);
    closeModal();
  };

  return (
    <Dialog open={activeModal === "unit"} onOpenChange={(open) => !open && closeModal()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <BookMarkedIcon className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Create Topic Unit
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Define a focused unit containing lessons and quizzes (e.g. Kinematics)
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Grade Level</Label>
              <Select
                value={selectedGradeId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedGradeId(val);
                    const g = grades.find((item) => String(item.id) === val);
                    if (g && g.subjects.length > 0) {
                      setSelectedSubjectId(String(g.subjects[0].id));
                      if (g.subjects[0].modules.length > 0) {
                        setSelectedModuleId(String(g.subjects[0].modules[0].id));
                      }
                    }
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Grade" />
                </SelectTrigger>
                <SelectContent>
                  {grades.map((g) => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Parent Subject</Label>
              <Select
                value={selectedSubjectId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedSubjectId(val);
                    const s = currentSubjectList.find((sub) => String(sub.id) === val);
                    if (s && s.modules.length > 0) {
                      setSelectedModuleId(String(s.modules[0].id));
                    }
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Subject" />
                </SelectTrigger>
                <SelectContent>
                  {currentSubjectList.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Parent Module *</Label>
              <Select
                value={selectedModuleId}
                onValueChange={(val) => val && setSelectedModuleId(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Module" />
                </SelectTrigger>
                <SelectContent>
                  {currentModuleList.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Unit Title *</Label>
              <Input
                placeholder="e.g. Kinematics or Dynamics"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Unit Code (Optional)</Label>
              <Input
                placeholder="e.g. KIN-01"
                value={unitCode}
                onChange={(e) => setUnitCode(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Difficulty</Label>
              <Select
                value={unitDifficulty}
                onValueChange={(val) => val && setUnitDifficulty(val as TargetDifficulty)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Difficulty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Beginner">Beginner</SelectItem>
                  <SelectItem value="Intermediate">Intermediate</SelectItem>
                  <SelectItem value="Advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Unit Summary & Goals *</Label>
              <Textarea
                placeholder="Summary of mathematical and theoretical competencies covered in this unit..."
                value={unitSummary}
                onChange={(e) => setUnitSummary(e.target.value)}
                rows={2}
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Learning Competencies</Label>
              <div className="space-y-2">
                {unitCompetencies.map((comp, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      value={comp}
                      onChange={(e) => {
                        const updated = [...unitCompetencies];
                        updated[idx] = e.target.value;
                        setUnitCompetencies(updated);
                      }}
                      className="text-xs"
                    />
                    {unitCompetencies.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 size-8 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          setUnitCompetencies(unitCompetencies.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Add another learning competency..."
                    value={newCompetency}
                    onChange={(e) => setNewCompetency(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newCompetency.trim()) {
                        e.preventDefault();
                        setUnitCompetencies([...unitCompetencies, newCompetency.trim()]);
                        setNewCompetency("");
                      }
                    }}
                    className="text-xs"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1 shrink-0"
                    onClick={() => {
                      if (newCompetency.trim()) {
                        setUnitCompetencies([...unitCompetencies, newCompetency.trim()]);
                        setNewCompetency("");
                      }
                    }}
                  >
                    <PlusIcon className="size-3.5" />
                    Add
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" className="font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">
              Create Unit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// =========================================================
// 4. CREATE LESSON MODAL
// =========================================================
function CreateLessonModal() {
  const { activeModal, modalContext, closeModal, grades, addLesson } = useCurriculumStore();
  const { currentUser } = useAuthStore();

  const initialGradeId = modalContext.gradeId ? String(modalContext.gradeId) : (grades.length > 0 ? String(grades[0].id) : "grade-12");
  const [selectedGradeId, setSelectedGradeId] = React.useState<string>(initialGradeId);

  const currentGrade = grades.find((g) => String(g.id) === selectedGradeId);
  const currentSubjectList = currentGrade?.subjects || [];

  const initialSubjId = modalContext.subjectId
    ? String(modalContext.subjectId)
    : currentSubjectList.length > 0
    ? String(currentSubjectList[0].id)
    : "";
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>(initialSubjId);

  const currentSubj = currentSubjectList.find((s) => String(s.id) === selectedSubjectId);
  const currentModuleList = currentSubj?.modules || [];

  const initialModId = modalContext.moduleId
    ? String(modalContext.moduleId)
    : currentModuleList.length > 0
    ? String(currentModuleList[0].id)
    : "";
  const [selectedModuleId, setSelectedModuleId] = React.useState<string>(initialModId);

  const currentMod = currentModuleList.find((m) => String(m.id) === selectedModuleId);
  const currentUnitList = currentMod?.units || [];

  const initialUnitId = modalContext.unitId
    ? String(modalContext.unitId)
    : currentUnitList.length > 0
    ? String(currentUnitList[0].id)
    : "";
  const [selectedUnitId, setSelectedUnitId] = React.useState<string>(initialUnitId);

  const [lessonTitle, setLessonTitle] = React.useState("");
  const [lessonType, setLessonType] = React.useState<LessonContentType>("Interactive Course");
  const [lessonMinutes, setLessonMinutes] = React.useState(45);
  const [lessonDifficulty, setLessonDifficulty] = React.useState<TargetDifficulty>("Intermediate");
  const [lessonStatus, setLessonStatus] = React.useState<ContentStatus>("Draft");
  const [lessonReviewer, setLessonReviewer] = React.useState("Alex Morgan");
  const [lessonSummary, setLessonSummary] = React.useState("");
  const [lessonTakeaways, setLessonTakeaways] = React.useState<string[]>([
    "Core theoretical derivations and conceptual relationships",
  ]);
  const [newTakeaway, setNewTakeaway] = React.useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnitId) {
      toast.error("Please select a parent Unit first");
      return;
    }
    if (!lessonTitle.trim() || !lessonSummary.trim()) {
      toast.error("Please fill in lesson title and summary");
      return;
    }

    const authorUser: User = currentUser || {
      id: "instructor",
      name: "Instructor",
      email: "instructor@learnsteer.lk",
      role: "Content Creator",
      createdAt: "",
      status: "Active",
      lastActive: "—",
    };

    addLesson(
      {
        gradeId: selectedGradeId,
        subjectId: selectedSubjectId,
        moduleId: selectedModuleId,
        unitId: selectedUnitId,
        title: lessonTitle,
        type: lessonType,
        instructor: authorUser.name || "Instructor",
        videoUrl: "https://www.youtube.com",
        targetMinutes: lessonMinutes,
        targetDifficulty: lessonDifficulty,
        status: lessonStatus,
        reviewer: lessonReviewer,
        summary: lessonSummary,
        keyTakeaways: lessonTakeaways.filter((t) => t.trim().length > 0),
        tags: [currentSubj?.name || "General", currentMod?.name || "Module"],
      },
      authorUser
    );

    toast.success(`Lesson "${lessonTitle}" added to curriculum!`);
    closeModal();
  };

  return (
    <Dialog open={activeModal === "lesson"} onOpenChange={(open) => !open && closeModal()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <FileTextIcon className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Create Educational Lesson
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Author interactive content, video notes, or technical derivations
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Grade Level</Label>
              <Select
                value={selectedGradeId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedGradeId(val);
                    const g = grades.find((item) => item.id === val);
                    if (g && g.subjects.length > 0) {
                      setSelectedSubjectId(String(g.subjects[0].id));
                      if (g.subjects[0].modules.length > 0) {
                        setSelectedModuleId(String(g.subjects[0].modules[0].id));
                        if (g.subjects[0].modules[0].units.length > 0) {
                          setSelectedUnitId(String(g.subjects[0].modules[0].units[0].id));
                        }
                      }
                    }
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Grade" />
                </SelectTrigger>
                <SelectContent>
                  {grades.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Subject / Course</Label>
              <Select
                value={selectedSubjectId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedSubjectId(val);
                    const s = currentSubjectList.find((sub) => sub.id === val);
                    if (s && s.modules.length > 0) {
                      setSelectedModuleId(String(s.modules[0].id));
                      if (s.modules[0].units.length > 0) {
                        setSelectedUnitId(String(s.modules[0].units[0].id));
                      }
                    }
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Subject" />
                </SelectTrigger>
                <SelectContent>
                  {currentSubjectList.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Module</Label>
              <Select
                value={selectedModuleId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedModuleId(val);
                    const m = currentModuleList.find((mod) => mod.id === val);
                    if (m && m.units.length > 0) {
                      setSelectedUnitId(String(m.units[0].id));
                    }
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Module" />
                </SelectTrigger>
                <SelectContent>
                  {currentModuleList.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Unit *</Label>
              <Select
                value={selectedUnitId}
                onValueChange={(val) => val && setSelectedUnitId(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Unit" />
                </SelectTrigger>
                <SelectContent>
                  {currentUnitList.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Lesson Title *</Label>
              <Input
                placeholder="e.g. Distance & Displacement, Velocity, Acceleration"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Content Format</Label>
              <Select
                value={lessonType}
                onValueChange={(val) => val && setLessonType(val as LessonContentType)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Interactive Course">Interactive Course</SelectItem>
                  <SelectItem value="Technical Guide">Technical Guide</SelectItem>
                  <SelectItem value="Video Lesson">Video Lesson</SelectItem>
                  <SelectItem value="Coding Lab">Coding Lab</SelectItem>
                  <SelectItem value="Assessment Quiz">Assessment Quiz</SelectItem>
                  <SelectItem value="Narrative Chapter">Narrative Chapter</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Duration (Minutes)</Label>
              <Input
                type="number"
                min={5}
                value={lessonMinutes}
                onChange={(e) => setLessonMinutes(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Difficulty Level</Label>
              <Select
                value={lessonDifficulty}
                onValueChange={(val) => val && setLessonDifficulty(val as TargetDifficulty)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Difficulty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Beginner">Beginner</SelectItem>
                  <SelectItem value="Intermediate">Intermediate</SelectItem>
                  <SelectItem value="Advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Assigned Peer Reviewer</Label>
              <Select
                value={lessonReviewer}
                onValueChange={(val) => val && setLessonReviewer(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Reviewer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Alex Morgan">Alex Morgan (Super Admin)</SelectItem>
                  <SelectItem value="Dr. Sarah Jenkins">Dr. Sarah Jenkins (Approver)</SelectItem>
                  <SelectItem value="Marcus Vance">Marcus Vance (Approver)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Lesson Summary / Overview *</Label>
              <Textarea
                placeholder="Provide an engaging summary explaining what the student will learn..."
                value={lessonSummary}
                onChange={(e) => setLessonSummary(e.target.value)}
                rows={2}
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Key Learning Takeaways</Label>
              <div className="space-y-2">
                {lessonTakeaways.map((takeaway, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      value={takeaway}
                      onChange={(e) => {
                        const updated = [...lessonTakeaways];
                        updated[idx] = e.target.value;
                        setLessonTakeaways(updated);
                      }}
                      className="text-xs"
                    />
                    {lessonTakeaways.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 size-8 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          setLessonTakeaways(lessonTakeaways.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Add key takeaway point..."
                    value={newTakeaway}
                    onChange={(e) => setNewTakeaway(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newTakeaway.trim()) {
                        e.preventDefault();
                        setLessonTakeaways([...lessonTakeaways, newTakeaway.trim()]);
                        setNewTakeaway("");
                      }
                    }}
                    className="text-xs"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1 shrink-0"
                    onClick={() => {
                      if (newTakeaway.trim()) {
                        setLessonTakeaways([...lessonTakeaways, newTakeaway.trim()]);
                        setNewTakeaway("");
                      }
                    }}
                  >
                    <PlusIcon className="size-3.5" />
                    Add
                  </Button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Initial Workflow Status</Label>
              <Select
                value={lessonStatus}
                onValueChange={(val) => val && setLessonStatus(val as ContentStatus)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Draft">Draft (Private to author)</SelectItem>
                  <SelectItem value="Pending Review">Submit for Approval Queue</SelectItem>
                  <SelectItem value="Published">Publish Directly (Admin)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" className="font-semibold bg-blue-600 hover:bg-blue-700 text-white">
              Create Lesson
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// =========================================================
// 5. CREATE EXAM / ASSESSMENT MODAL
// =========================================================
function CreateExamModal() {
  const { activeModal, modalContext, closeModal, grades, addExam } = useCurriculumStore();
  const { currentUser } = useAuthStore();

  const initialGradeId = modalContext.gradeId ? String(modalContext.gradeId) : (grades.length > 0 ? String(grades[0].id) : "grade-12");
  const [selectedGradeId] = React.useState<string>(initialGradeId);

  const currentGrade = grades.find((g) => String(g.id) === selectedGradeId);
  const currentSubjectList = currentGrade?.subjects || [];

  const initialSubjId = modalContext.subjectId
    ? String(modalContext.subjectId)
    : currentSubjectList.length > 0
    ? String(currentSubjectList[0].id)
    : "";
  const [selectedSubjectId] = React.useState<string>(initialSubjId);

  const currentSubj = currentSubjectList.find((s) => String(s.id) === selectedSubjectId);
  const currentModuleList = currentSubj?.modules || [];

  const initialModId = modalContext.moduleId
    ? String(modalContext.moduleId)
    : currentModuleList.length > 0
    ? String(currentModuleList[0].id)
    : "";
  const [selectedModuleId, setSelectedModuleId] = React.useState<string>(initialModId);

  const currentMod = currentModuleList.find((m) => String(m.id) === selectedModuleId);
  const currentUnitList = currentMod?.units || [];

  const initialUnitId = modalContext.unitId
    ? String(modalContext.unitId)
    : currentUnitList.length > 0
    ? String(currentUnitList[0].id)
    : "";
  const [selectedUnitId, setSelectedUnitId] = React.useState<string>(initialUnitId);

  const [examTitle, setExamTitle] = React.useState("");
  const [examType, setExamType] = React.useState<ExamType>("Quiz");
  const [examDuration, setExamDuration] = React.useState(45);
  const [examMarks, setExamMarks] = React.useState(100);
  const [examPassing, setExamPassing] = React.useState(60);
  const [examQuestions, setExamQuestions] = React.useState(20);
  const [examReviewer, setExamReviewer] = React.useState("Alex Morgan");
  const [examSummary, setExamSummary] = React.useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnitId) {
      toast.error("Please select a target unit first");
      return;
    }
    if (!examTitle.trim() || !examSummary.trim()) {
      toast.error("Please fill in exam title and description");
      return;
    }

    const authorUser: User = currentUser || {
      id: "examiner",
      name: "Examiner",
      email: "examiner@learnsteer.lk",
      role: "Content Creator",
      createdAt: "",
      status: "Active",
      lastActive: "—",
    };

    addExam(
      {
        gradeId: selectedGradeId,
        subjectId: selectedSubjectId,
        moduleId: selectedModuleId,
        unitId: selectedUnitId,
        title: examTitle,
        type: examType,
        durationMinutes: examDuration,
        totalMarks: examMarks,
        passingPercentage: examPassing,
        questionsCount: examQuestions,
        reviewer: examReviewer,
        summary: examSummary,
        status: "Draft",
      },
      authorUser
    );

    toast.success(`Exam "${examTitle}" created successfully!`);
    closeModal();
  };

  return (
    <Dialog open={activeModal === "exam"} onOpenChange={(open) => !open && closeModal()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
                <AwardIcon className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Create Exam / Assessment Paper
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Configure quizzes, term exams, or timed papers with passing rubrics
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Parent Module</Label>
              <Select
                value={selectedModuleId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedModuleId(val);
                    const m = currentModuleList.find((mod) => String(mod.id) === val);
                    if (m && m.units.length > 0) {
                      setSelectedUnitId(String(m.units[0].id));
                    }
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Module" />
                </SelectTrigger>
                <SelectContent>
                  {currentModuleList.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Target Unit *</Label>
              <Select
                value={selectedUnitId}
                onValueChange={(val) => val && setSelectedUnitId(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Unit" />
                </SelectTrigger>
                <SelectContent>
                  {currentUnitList.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Exam / Assessment Title *</Label>
              <Input
                placeholder="e.g. Kinematics Mastery Quiz or Dynamics Mid-Term"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Assessment Type</Label>
              <Select
                value={examType}
                onValueChange={(val) => val && setExamType(val as ExamType)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Quiz">Quick Quiz</SelectItem>
                  <SelectItem value="Unit Test">Unit Mastery Test</SelectItem>
                  <SelectItem value="Mid-Term Exam">Mid-Term Exam</SelectItem>
                  <SelectItem value="Final Exam">Final Term Examination</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Duration (Minutes)</Label>
              <Input
                type="number"
                min={5}
                value={examDuration}
                onChange={(e) => setExamDuration(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Total Marks</Label>
              <Input
                type="number"
                min={10}
                value={examMarks}
                onChange={(e) => setExamMarks(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Passing Threshold (%)</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={examPassing}
                onChange={(e) => setExamPassing(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Number of Questions</Label>
              <Input
                type="number"
                min={1}
                value={examQuestions}
                onChange={(e) => setExamQuestions(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Assigned Reviewer</Label>
              <Select
                value={examReviewer}
                onValueChange={(val) => val && setExamReviewer(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Reviewer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Alex Morgan">Alex Morgan</SelectItem>
                  <SelectItem value="Dr. Sarah Jenkins">Dr. Sarah Jenkins</SelectItem>
                  <SelectItem value="Marcus Vance">Marcus Vance</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Syllabus / Exam Instructions *</Label>
              <Textarea
                placeholder="Provide test instructions, topics included, and calculator guidelines..."
                value={examSummary}
                onChange={(e) => setExamSummary(e.target.value)}
                rows={2}
                required
              />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" className="font-semibold bg-rose-600 hover:bg-rose-700 text-white">
              Create Assessment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Master wrapper
export function CreationDialogs() {
  const { activeModal } = useCurriculumStore();

  if (!activeModal) return null;

  return (
    <>
      {activeModal === "course" && <CreateCourseModal />}
      {activeModal === "module" && <CreateModuleModal />}
      {activeModal === "unit" && <CreateUnitModal />}
      {activeModal === "lesson" && <CreateLessonModal />}
      {activeModal === "exam" && <CreateExamModal />}
    </>
  );
}
