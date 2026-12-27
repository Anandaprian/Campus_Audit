'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CampusWorkspace } from '@/lib/catalog';

interface WorkspaceContextValue {
  mode: 'REAL' | 'DEMO';
  workspace: CampusWorkspace | null;
  loading: boolean;
  toast: string;
  showToast: (msg: string) => void;
  clearToast: () => void;
  switchMode: (target: 'REAL' | 'DEMO') => Promise<void>;
  updateWorkspace: (updater: (prev: CampusWorkspace) => CampusWorkspace) => Promise<void>;
  resetDemo: () => Promise<void>;
  resetReal: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<'REAL' | 'DEMO'>('REAL');
  const [workspace, setWorkspace] = useState<CampusWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const clearToast = useCallback(() => setToast(''), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchMode = useCallback(async (target: 'REAL' | 'DEMO') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workspace?mode=${target}`, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setWorkspace(json.workspace);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMode(mode);
  }, [mode, fetchMode]);

  const switchMode = useCallback(
    async (target: 'REAL' | 'DEMO') => {
      setMode(target);
      showToast(
        target === 'DEMO'
          ? 'Switched to Demo Mode (sample practice data). Your real campus data is safe.'
          : 'Switched back to Real Campus Mode.'
      );
    },
    [showToast]
  );

  const updateWorkspace = useCallback(
    async (updater: (prev: CampusWorkspace) => CampusWorkspace) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        const next = updater(structuredClone(prev));
        if (!next || !next.college) return prev;
        fetch('/api/workspace', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, workspace: next }),
        }).catch(() => {});
        return next;
      });
    },
    [mode]
  );

  const resetDemo = useCallback(async () => {
    const res = await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset-demo' }),
    });
    if (res.ok) {
      const json = await res.json();
      if (mode === 'DEMO') setWorkspace(json.workspace);
      showToast('Demo Mode reset back to clean sample data.');
    }
  }, [mode, showToast]);

  const resetReal = useCallback(async () => {
    const res = await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset-real' }),
    });
    if (res.ok) {
      const json = await res.json();
      if (mode === 'REAL') setWorkspace(json.workspace);
      showToast('Real Campus Mode reset to empty (all buildings, bills, logs, and tasks cleared).');
    }
  }, [mode, showToast]);

  return (
    <WorkspaceContext.Provider
      value={{ mode, workspace, loading, toast, showToast, clearToast, switchMode, updateWorkspace, resetDemo, resetReal }}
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
