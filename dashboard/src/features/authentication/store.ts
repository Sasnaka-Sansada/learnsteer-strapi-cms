import { create } from "zustand";
import { persist } from "zustand/middleware";
import { User, UserRole } from "@/types";
import { loginAction, logoutAction, getAuthSessionAction } from "@/actions/auth";

interface AuthState {
  currentUser: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  checkSession: () => Promise<void>;
  setCurrentUser: (user: User | null) => void;
  login: (credentials: { email: string; password: string }) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  // RBAC Permission helpers
  isSuperAdmin: () => boolean;
  isAdmin: () => boolean;
  isDeveloper: () => boolean;
  isApprover: () => boolean;
  isCreator: () => boolean;
  canManageUsers: () => boolean;
  canDirectlyEdit: () => boolean;
  canApproveContent: () => boolean;
  canCreateCurriculumLevels: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      isAuthenticated: false,
      isLoading: false,

      setCurrentUser: (user) => set({ currentUser: user, isAuthenticated: Boolean(user) }),

      checkSession: async () => {
        set({ isLoading: true });
        try {
          const session = await getAuthSessionAction();
          if (session) {
            const userObj: User = {
              id: session.userId,
              name: session.name,
              email: session.email,
              role: session.role,
              status: "Active",
              department: session.department || "Academic Operations",
              permissions: session.permissions || [],
              avatar: session.avatar,
              simulationCompleted: session.simulationCompleted ?? false,
              createdAt: "",
              lastActive: "—",
            };
            set({ currentUser: userObj, isAuthenticated: true });
          } else {
            set({ currentUser: null, isAuthenticated: false });
          }
        } catch {
          set({ currentUser: null, isAuthenticated: false });
        } finally {
          set({ isLoading: false });
        }
      },

      login: async (credentials) => {
        set({ isLoading: true });
        try {
          const res = await loginAction(credentials);
          if (res.success && res.user) {
            const userObj: User = {
              id: res.user.userId,
              name: res.user.name,
              email: res.user.email,
              role: res.user.role,
              status: "Active",
              department: res.user.department || "Academic Operations",
              permissions: res.user.permissions || [],
              avatar: res.user.avatar,
              simulationCompleted: res.user.simulationCompleted ?? false,
              createdAt: "",
              lastActive: "—",
            };
            set({ currentUser: userObj, isAuthenticated: true });
            return { success: true };
          }
          return { success: false, error: res.error || "Authentication failed." };
        } catch (e: any) {
          return { success: false, error: e?.message || "Login error occurred." };
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        await logoutAction();
        set({ currentUser: null, isAuthenticated: false });
      },

      // RBAC Permission Helpers
      isSuperAdmin: () => {
        return get().currentUser?.role === "Super Administrator";
      },

      isAdmin: () => {
        return get().currentUser?.role === "Administrator";
      },

      isDeveloper: () => {
        return get().currentUser?.role === "Developer";
      },

      isApprover: () => {
        return get().currentUser?.role === "Content Approver";
      },

      isCreator: () => {
        return get().currentUser?.role === "Content Creator";
      },

      canManageUsers: () => {
        const user = get().currentUser;
        return (
          user?.role === "Administrator" ||
          user?.role === "Developer" ||
          (user?.role === "Super Administrator" && !!user?.permissions?.includes("accounts_management"))
        );
      },

      canDirectlyEdit: () => {
        const role = get().currentUser?.role;
        return (
          role === "Super Administrator" ||
          role === "Administrator" ||
          role === "Developer" ||
          role === "Content Approver" ||
          role === "Content Creator"
        );
      },

      canApproveContent: () => {
        const user = get().currentUser;
        return (
          user?.role === "Content Approver" ||
          user?.role === "Administrator" ||
          user?.role === "Developer" ||
          (user?.role === "Super Administrator" && !!user?.permissions?.includes("approve_contents"))
        );
      },

      canCreateCurriculumLevels: () => {
        const user = get().currentUser;
        return (
          user?.role === "Administrator" ||
          user?.role === "Developer" ||
          (user?.role === "Super Administrator" && !!user?.permissions?.includes("curriculum_levels_creation"))
        );
      },
    }),
    {
      name: "learnsteer-auth-storage",
    }
  )
);
