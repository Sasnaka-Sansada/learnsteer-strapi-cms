import { create } from "zustand";
import { EducationalContent, ContentStatus, ContentCategory, User } from "@/types";
import { CreateContentInput } from "@/lib/validations";
import { useEmailStore } from "@/features/emails/store";
import {
  getContentItemsAction,
  approveContentAction,
  requestContentRevisionAction,
  publishContentAction,
} from "@/actions/content";

const STORE_TTL_MS = 60_000;
let contentInFlight: Promise<void> | null = null;

interface ContentState {
  contents: EducationalContent[];
  searchQuery: string;
  selectedCategory: string;
  selectedStatus: string;
  isLoading: boolean;
  loadContentFromDb: (force?: boolean) => Promise<void>;
  lastFetchedAt: number;
  addContent: (input: CreateContentInput, author: User) => EducationalContent;
  updateContent: (id: number, updates: Partial<EducationalContent>) => void;
  deleteContent: (id: number) => void;
  submitForReview: (id: number) => void;
  approveContent: (id: number, reviewerName: string) => void;
  requestRevision: (id: number, notes: string, reviewerName: string) => void;
  publishContent: (id: number) => void;
  setSearchQuery: (query: string) => void;
  setSelectedCategory: (category: string) => void;
  setSelectedStatus: (status: string) => void;
}

export const useContentStore = create<ContentState>()(
  (set, get) => ({
      contents: [],
      searchQuery: "",
      selectedCategory: "All",
      selectedStatus: "All",
      isLoading: false,

      lastFetchedAt: 0,

      loadContentFromDb: async (force = false) => {
        if (!force && get().contents.length > 0 && Date.now() - get().lastFetchedAt < STORE_TTL_MS) return;
        if (contentInFlight) return contentInFlight;
        contentInFlight = (async () => {
          set({ isLoading: get().contents.length === 0 });
          try {
            const res = await getContentItemsAction();
            if (res.success && res.data) {
              set({ contents: res.data, lastFetchedAt: Date.now() });
            }
          } catch (e) {
            console.error("Error loading content from DB:", e);
          } finally {
            set({ isLoading: false });
            contentInFlight = null;
          }
        })();
        return contentInFlight;
      },

      addContent: (input: CreateContentInput, author: User) => {
        const today = new Date().toISOString().split("T")[0];
        const newId = Math.max(...get().contents.map((c) => c.id), 0) + 1;
        const initialStatus = (input.status || "Draft") as ContentStatus;

        const newResource: EducationalContent = {
          id: newId,
          title: input.title,
          category: input.category as ContentCategory,
          type: input.type,
          status: initialStatus,
          author: author.name,
          authorEmail: author.email,
          reviewer: input.reviewer,
          reviewerEmail: `${input.reviewer.toLowerCase().replace(/[^a-z0-9]/g, ".")}@learnsteer.edu`,
          targetLevel: input.targetLevel,
          version: "v1.0",
          targetMinutes: input.targetMinutes,
          summary: input.summary,
          bodyPreview: input.bodyPreview || input.summary,
          bodyHtml: input.bodyHtml,
          headerMedia: input.headerMedia,
          tags: input.tags,
          createdAt: today,
          updatedAt: today,
          viewsCount: 0,
        };

        set((state) => ({
          contents: [newResource, ...state.contents],
        }));

        if (initialStatus === "Pending Review") {
          useEmailStore.getState().logEmail({
            recipient:
              newResource.reviewerEmail ||
              `${newResource.reviewer.toLowerCase().replace(/\s+/g, ".")}@learnsteer.edu`,
            recipientRole: "Content Approver",
            subject: `[Review Requested] New Lesson "${newResource.title}"`,
            eventType: "Content Submitted for Review",
            metadata: {
              contentId: String(newResource.id),
              title: newResource.title,
              submittedBy: newResource.author,
              category: newResource.category,
            },
          });
        }

        return newResource;
      },

      updateContent: (id, updates) => {
        const today = new Date().toISOString().split("T")[0];
        set((state) => ({
          contents: state.contents.map((item) =>
            item.id === id ? { ...item, ...updates, updatedAt: today } : item
          ),
        }));
      },

      deleteContent: (id) => {
        set((state) => ({
          contents: state.contents.filter((item) => item.id !== id),
        }));
      },

      submitForReview: (id) => {
        const content = get().contents.find((c) => c.id === id);
        if (!content) return;

        const today = new Date().toISOString().split("T")[0];
        set((state) => ({
          contents: state.contents.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "Pending Review" as ContentStatus,
                  updatedAt: today,
                }
              : item
          ),
        }));

        useEmailStore.getState().logEmail({
          recipient:
            content.reviewerEmail ||
            `${content.reviewer.toLowerCase().replace(/\s+/g, ".")}@learnsteer.edu`,
          recipientRole: "Content Approver",
          subject: `[Review Requested] "${content.title}"`,
          eventType: "Content Submitted for Review",
          metadata: {
            contentId: String(content.id),
            title: content.title,
            submittedBy: content.author,
          },
        });
      },

      approveContent: (id, reviewerName) => {
        const content = get().contents.find((c) => c.id === id);
        if (!content) return;

        const today = new Date().toISOString().split("T")[0];
        set((state) => ({
          contents: state.contents.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "Published" as ContentStatus,
                  reviewer: reviewerName,
                  publishedAt: today,
                  updatedAt: today,
                }
              : item
          ),
        }));

        approveContentAction(id, reviewerName);

        useEmailStore.getState().logEmail({
          recipient: content.authorEmail,
          recipientRole: "Content Creator",
          subject: `[Content Approved & Published] "${content.title}" is now live on LearnSteer 2.0`,
          eventType: "Content Published",
          metadata: {
            contentId: String(content.id),
            title: content.title,
            approvedBy: reviewerName,
          },
        });
      },

      requestRevision: (id, notes, reviewerName) => {
        const content = get().contents.find((c) => c.id === id);
        if (!content) return;

        const today = new Date().toISOString().split("T")[0];
        set((state) => ({
          contents: state.contents.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "Needs Revision" as ContentStatus,
                  reviewNotes: notes,
                  reviewer: reviewerName,
                  updatedAt: today,
                }
              : item
          ),
        }));

        requestContentRevisionAction(id, notes, reviewerName);

        useEmailStore.getState().logEmail({
          recipient: content.authorEmail,
          recipientRole: "Content Creator",
          subject: `[Revisions Requested] Feedback on "${content.title}"`,
          eventType: "Content Revision Requested",
          metadata: {
            contentId: String(content.id),
            title: content.title,
            notes,
            reviewer: reviewerName,
          },
        });
      },

      publishContent: (id) => {
        const content = get().contents.find((c) => c.id === id);
        if (!content) return;

        const today = new Date().toISOString().split("T")[0];
        set((state) => ({
          contents: state.contents.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "Published" as ContentStatus,
                  publishedAt: today,
                  updatedAt: today,
                }
              : item
          ),
        }));

        publishContentAction(id);

        useEmailStore.getState().logEmail({
          recipient: content.authorEmail,
          recipientRole: "Content Creator",
          subject: `[Live on LearnSteer 2.0] "${content.title}" is now published`,
          eventType: "Content Published",
          metadata: {
            contentId: String(content.id),
            title: content.title,
            platform: "LearnSteer 2.0 Platform",
          },
        });
      },

      setSearchQuery: (query) => set({ searchQuery: query }),
      setSelectedCategory: (category) => set({ selectedCategory: category }),
      setSelectedStatus: (status) => set({ selectedStatus: status }),
    })
);
