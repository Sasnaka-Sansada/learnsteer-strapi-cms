import { create } from "zustand";
import { User } from "@/types";
import { getUsersAction } from "@/actions/users";

interface UserState {
  users: User[];
  isLoading: boolean;
  loadUsersFromDb: () => Promise<void>;
}

export const useUserStore = create<UserState>()((set) => ({
  users: [],
  isLoading: false,

  loadUsersFromDb: async () => {
    set({ isLoading: true });
    try {
      const res = await getUsersAction();
      if (res.success && res.data) {
        set({ users: res.data });
      }
    } catch (e) {
      console.error("Error loading users from DB:", e);
    } finally {
      set({ isLoading: false });
    }
  },
}));
