"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { PlusCircleIcon, SparklesIcon, BookOpenIcon } from "lucide-react";
import { useContentStore } from "@/features/content/store";
import { useAuthStore } from "@/features/authentication/store";
import { useUserStore } from "@/features/users/store";
import { CreateContentSchema } from "@/lib/validations";
import { ContentCategory, ContentType, TargetDifficulty, User } from "@/types";

export function CreateContentDialog({
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? setControlledOpen! : setInternalOpen;

  const { addContent } = useContentStore();
  const { currentUser } = useAuthStore();
  const { users } = useUserStore();

  const approvers = users.filter(
    (u) => u.role === "Content Approver" || u.role === "Super Administrator"
  );

  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<ContentCategory>(
    "Artificial Intelligence & ML"
  );
  const [type, setType] = React.useState<ContentType>("Interactive Course");
  const [targetLevel, setTargetLevel] =
    React.useState<TargetDifficulty>("Intermediate");
  const [targetMinutes, setTargetMinutes] = React.useState(30);
  const [summary, setSummary] = React.useState("");
  const [bodyPreview, setBodyPreview] = React.useState("");
  const [reviewer, setReviewer] = React.useState(
    approvers[0]?.name || "Dr. Sarah Jenkins"
  );
  const [tagsString, setTagsString] = React.useState("AI, Deep Learning, Tutorial");
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const tags = tagsString
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const validation = CreateContentSchema.safeParse({
      title,
      category,
      type,
      targetLevel,
      targetMinutes,
      summary,
      bodyPreview,
      reviewer,
      tags,
    });

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        if (issue.path[0]) {
          fieldErrors[issue.path[0].toString()] = issue.message;
        }
      });
      setErrors(fieldErrors);
      toast.error("Please fill in all required fields properly");
      return;
    }

    const authorUser: User = currentUser || {
      id: "author",
      name: "Content Author",
      email: "author@learnsteer.lk",
      role: "Content Creator",
      createdAt: "",
      status: "Active",
      lastActive: "—",
    };

    addContent(validation.data, authorUser);
    toast.success(`Draft "${title}" created successfully!`);
    setOpen(false);

    // Reset form
    setTitle("");
    setSummary("");
    setBodyPreview("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? (
        <DialogTrigger render={trigger as React.ReactElement} />
      ) : (
        <DialogTrigger render={<Button size="sm" />}>
          <PlusCircleIcon className="size-4 mr-2" />
          Create Resource
        </DialogTrigger>
      )}
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <BookOpenIcon className="size-5" />
            <DialogTitle>New Educational Resource</DialogTitle>
          </div>
          <DialogDescription>
            Prepare high-quality learning content for LearnSteer 2.0. This resource will be saved as a draft.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="title">Resource Title *</Label>
            <Input
              id="title"
              placeholder="e.g. Distributed Consensus: Raft Protocol Implementation"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={errors.title ? "border-destructive" : ""}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="category">Category *</Label>
              <Select
                value={category}
                onValueChange={(val) => {
                  if (val) setCategory(val as ContentCategory);
                }}
              >
                <SelectTrigger id="category" className="w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Artificial Intelligence & ML">
                    Artificial Intelligence & ML
                  </SelectItem>
                  <SelectItem value="Full-Stack Web Development">
                    Full-Stack Web Development
                  </SelectItem>
                  <SelectItem value="Data Structures & Algorithms">
                    Data Structures & Algorithms
                  </SelectItem>
                  <SelectItem value="Cloud Architecture & DevOps">
                    Cloud Architecture & DevOps
                  </SelectItem>
                  <SelectItem value="Cybersecurity & Systems">
                    Cybersecurity & Systems
                  </SelectItem>
                  <SelectItem value="Mobile App Development">
                    Mobile App Development
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="type">Content Format *</Label>
              <Select
                value={type}
                onValueChange={(val) => {
                  if (val) setType(val as ContentType);
                }}
              >
                <SelectTrigger id="type" className="w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Interactive Course">
                    Interactive Course
                  </SelectItem>
                  <SelectItem value="Technical Guide">
                    Technical Guide
                  </SelectItem>
                  <SelectItem value="Coding Lab">Coding Lab</SelectItem>
                  <SelectItem value="Video Lesson">Video Lesson</SelectItem>
                  <SelectItem value="Assessment Quiz">
                    Assessment Quiz
                  </SelectItem>
                  <SelectItem value="Narrative Chapter">
                    Narrative Chapter
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="level">Difficulty Level *</Label>
              <Select
                value={targetLevel}
                onValueChange={(val) => {
                  if (val) setTargetLevel(val as TargetDifficulty);
                }}
              >
                <SelectTrigger id="level" className="w-full">
                  <SelectValue placeholder="Select difficulty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Beginner">Beginner</SelectItem>
                  <SelectItem value="Intermediate">Intermediate</SelectItem>
                  <SelectItem value="Advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="minutes">Estimated Minutes *</Label>
              <Input
                id="minutes"
                type="number"
                min="1"
                value={targetMinutes}
                onChange={(e) => setTargetMinutes(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reviewer">Designated Approver *</Label>
              <Select
                value={reviewer}
                onValueChange={(val) => {
                  if (val) setReviewer(val);
                }}
              >
                <SelectTrigger id="reviewer" className="w-full">
                  <SelectValue placeholder="Select reviewer" />
                </SelectTrigger>
                <SelectContent>
                  {approvers.map((appr) => (
                    <SelectItem key={appr.id} value={appr.name}>
                      {appr.name} ({appr.role.split(" ")[0]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="summary">Learning Summary & Abstract *</Label>
            <Textarea
              id="summary"
              rows={2}
              placeholder="Brief overview of the concept and learning outcomes..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className={errors.summary ? "border-destructive" : ""}
            />
            {errors.summary && (
              <p className="text-xs text-destructive">{errors.summary}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bodyPreview">Content Introduction / Body Preview *</Label>
            <Textarea
              id="bodyPreview"
              rows={4}
              placeholder="Write the initial introductory sections or outline for the content module..."
              value={bodyPreview}
              onChange={(e) => setBodyPreview(e.target.value)}
              className={errors.bodyPreview ? "border-destructive" : ""}
            />
            {errors.bodyPreview && (
              <p className="text-xs text-destructive">{errors.bodyPreview}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tags">Tags (comma-separated)</Label>
            <Input
              id="tags"
              placeholder="e.g. Next.js, React, Frontend, Performance"
              value={tagsString}
              onChange={(e) => setTagsString(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              <SparklesIcon className="size-4 mr-1.5" />
              Save Draft
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
