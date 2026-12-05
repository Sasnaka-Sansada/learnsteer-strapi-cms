import { create } from "zustand";
import { User } from "@/types";
import { getUsersAction } from "@/actions/users";

const STORE_TTL_MS = 60_000;
let usersInFlight: Promise<void> | null = null;

interface UserState {
  users: User[];
  isLoading: boolean;
  lastFetchedAt: number;
  loadUsersFromDb: (force?: boolean) => Promise<void>;
}

export const useUserStore = create<UserState>()((set, get) => ({
  users: [],
  isLoading: false,
  lastFetchedAt: 0,

  loadUsersFromDb: async (force = false) => {
    if (!force && get().users.length > 0 && Date.now() - get().lastFetchedAt < STORE_TTL_MS) return;
    if (usersInFlight) return usersInFlight;
    usersInFlight = (async () => {
      set({ isLoading: get().users.length === 0 });
      try {
        const res = await getUsersAction();
        if (res.success && res.data) {
          set({ users: res.data, lastFetchedAt: Date.now() });
        }
      } catch (e) {
        console.error("Error loading users from DB:", e);
      } finally {
        set({ isLoading: false });
        usersInFlight = null;
      }
    })();
    return usersInFlight;
  },
}));
