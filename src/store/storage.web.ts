// Web is only used as a quick design preview; the real app runs on Android (see storage.ts).
export const storage = {
  getItem: async (key: string): Promise<string | null> => window.localStorage.getItem(key),
  setItem: async (key: string, value: string): Promise<void> => window.localStorage.setItem(key, value),
};
