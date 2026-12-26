'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { WorkspaceDataset, WorkspaceMode } from '@/lib/catalog';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface WorkspaceContextValue {
  activeMode: WorkspaceMode;
  data: WorkspaceDataset | null;
  loading: boolean;
  error: string | null;
  toasts: ToastMessage[];
  refresh: () => Promise<void>;
  mutate: (payload: Record<string, unknown>, successMsg?: string) => Promise<void>;
  switchMode: (mode: WorkspaceMode) => Promise<void>;
  resetDemo: () => Promise<void>;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeMode, setActiveMode] = useState<WorkspaceMode>('demo');
  const [data, setData] = useState<WorkspaceDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/workspace', { cache: 'no-store' });
      if (!res.ok) throw new Error('Unable to load workspace data');
      const json = await res.json();
      setActiveMode(json.activeMode);
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error');
    } finally {
      setLoading(false);
    }
  }, []);

  const mutate = useCallback(
    async (payload: Record<string, unknown>, successMsg?: string) => {
      try {
        setError(null);
        const res = await fetch('/api/workspace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Action failed');
        setActiveMode(json.activeMode);
        setData(json.data);
        if (successMsg) notify(successMsg, 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Action failed';
        setError(msg);
        notify(msg, 'error');
      }
    },
    [notify]
  );

  const switchMode = useCallback(
    async (mode: WorkspaceMode) => {
      await mutate(
        { action: 'switchMode', mode },
        mode === 'real' ? 'Switched to Real Campus Mode' : 'Switched to Demo Mode'
      );
    },
    [mutate]
  );

  const resetDemo = useCallback(async () => {
    await mutate({ action: 'resetDemo' }, 'Demo sample data restored');
  }, [mutate]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <WorkspaceContext.Provider
      value={{ activeMode, data, loading, error, toasts, refresh, mutate, switchMode, resetDemo, notify }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
