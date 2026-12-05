import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { CodeProject } from '@/code/types';
import { storage } from './storage';

const STORAGE_KEY = 'imaginook.code.v1';
const SAVE_DELAY_MS = 400;

type CodeStore = {
  projects: CodeProject[];
  createProject: (project: CodeProject) => void;
  updateProject: (id: string, fn: (project: CodeProject) => CodeProject) => void;
  deleteProject: (id: string) => void;
};

const CodeStoreContext = createContext<CodeStore | null>(null);

export function CodeStoreProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<CodeProject[] | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    storage
      .getItem(STORAGE_KEY)
      .then((raw) => setProjects(raw ? (JSON.parse(raw) as CodeProject[]) : []))
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => {
    if (!projects) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      storage.setItem(STORAGE_KEY, JSON.stringify(projects)).catch(() => {});
    }, SAVE_DELAY_MS);
  }, [projects]);

  const createProject = useCallback((project: CodeProject) => setProjects((p) => (p ? [project, ...p] : p)), []);

  const updateProject = useCallback(
    (id: string, fn: (project: CodeProject) => CodeProject) =>
      setProjects((p) => (p ? p.map((project) => (project.id === id ? { ...fn(project), updatedAt: Date.now() } : project)) : p)),
    [],
  );

  const deleteProject = useCallback((id: string) => setProjects((p) => (p ? p.filter((project) => project.id !== id) : p)), []);

  const value = useMemo<CodeStore | null>(
    () => (projects ? { projects, createProject, updateProject, deleteProject } : null),
    [projects, createProject, updateProject, deleteProject],
  );

  if (!value) return null;
  return <CodeStoreContext.Provider value={value}>{children}</CodeStoreContext.Provider>;
}

export function useCodeStore(): CodeStore {
  const store = useContext(CodeStoreContext);
  if (!store) throw new Error('useCodeStore must be used inside CodeStoreProvider');
  return store;
}
