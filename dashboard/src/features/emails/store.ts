import { create } from "zustand";
import { EmailLog, EmailEventType, UserRole } from "@/types";
import { clearEmailLogsAction, getEmailLogsAction } from "@/actions/emails";

/**
 * Email log. Emails are sent (and logged) by Strapi when the action happens:
 * invites, review requests, approvals, change requests. `logEmail` is kept for
 * the existing callers; it only refreshes the list from the server shortly
 * after, since the real entry is written server-side.
 */
interface EmailState {
  logs: EmailLog[];
  isLoading: boolean;
  loadLogs: () => Promise<void>;
  logEmail: (entry: {
    recipient: string;
    recipientRole: UserRole;
    subject: string;
    eventType: EmailEventType;
    metadata?: Record<string, string>;
  }) => void;
  clearLogs: () => Promise<{ success: boolean; error?: string }>;
}

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

export const useEmailStore = create<EmailState>()((set, get) => ({
  logs: [],
  isLoading: false,

  loadLogs: async () => {
    set({ isLoading: true });
    try {
      const res = await getEmailLogsAction();
      if (res.success) set({ logs: res.data });
    } finally {
      set({ isLoading: false });
    }
  },

  logEmail: () => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      get().loadLogs();
    }, 2000);
  },

  clearLogs: async () => {
    const res = await clearEmailLogsAction();
    if (res.success) set({ logs: [] });
    return res;
  },
}));
