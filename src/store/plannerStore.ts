import { create } from 'zustand';
import type { PlannerProfile, DiagnosisMessage, DiagnosisReport, LearningPlan } from '@/types';

// ============ Wizard State ============
interface WizardState {
  step: 1 | 2 | 3 | 4;
  setStep: (step: 1 | 2 | 3 | 4) => void;
  reset: () => void;
}

export const useWizardStore = create<WizardState>((set) => ({
  step: 1,
  setStep: (step) => set({ step }),
  reset: () => set({ step: 1 }),
}));

// ============ Diagnosis State ============
interface DiagnosisState {
  profile: PlannerProfile | null;
  sessionId: string | null;
  messages: DiagnosisMessage[];
  diagnosisStage: string;
  diagnosisReport: DiagnosisReport | null;
  diagnosisLoading: boolean;
  submitProfile: (profile: PlannerProfile) => Promise<void>;
  sendAnswer: (answer: string) => Promise<void>;
  skipQuestion: () => Promise<void>;
  requestSummary: () => Promise<void>;
  resumeDiagnosis: (sessionId: string) => Promise<void>;
  resetDiagnosis: () => void;
}

export const useDiagnosisStore = create<DiagnosisState>((set, get) => ({
  profile: null,
  sessionId: null,
  messages: [],
  diagnosisStage: '',
  diagnosisReport: null,
  diagnosisLoading: false,

  submitProfile: async (profile) => {
    set({ diagnosisLoading: true, profile });
    try {
      const res = await fetch('/api/planner/diagnosis/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ profile }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || '启动诊断失败');
      }
      const data = await res.json();
      set({
        sessionId: data.sessionId,
        messages: [{ role: 'ai', content: data.message, options: data.options, stage: data.stage }],
        diagnosisStage: data.stage,
        diagnosisLoading: false,
      });
      // Save sessionId and profile to localStorage for recovery
      try {
        localStorage.setItem('planner_sessionId', data.sessionId);
        localStorage.setItem('planner_profile', JSON.stringify(profile));
      } catch {
        // storage unavailable — session won't survive page reload
      }
    } catch (err: any) {
      set({ diagnosisLoading: false });
      throw err;
    }
  },

  sendAnswer: async (answer) => {
    const { sessionId, messages } = get();
    if (!sessionId) return;
    set({ diagnosisLoading: true, messages: [...messages, { role: 'user', content: answer }] });
    try {
      const res = await fetch('/api/planner/diagnosis/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId, answer }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || '对话失败');
      }
      const data = await res.json();
      set({
        messages: [...get().messages, { role: 'ai', content: data.message, options: data.options, stage: data.stage }],
        diagnosisStage: data.stage,
        diagnosisLoading: false,
      });
      if (data.stage === 'done') {
        // If backend already included diagnosis (auto-summarized at round limit), use it directly
        if (data.diagnosis) {
          set({ diagnosisReport: data.diagnosis });
        } else {
          await get().requestSummary();
        }
      }
    } catch (err: any) {
      set({ diagnosisLoading: false });
      throw err;
    }
  },

  skipQuestion: async () => {
    await get().sendAnswer('跳过');
  },

  requestSummary: async () => {
    const { sessionId } = get();
    if (!sessionId) return;
    set({ diagnosisLoading: true });
    try {
      const res = await fetch('/api/planner/diagnosis/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) throw new Error('生成诊断摘要失败');
      const data = await res.json();
      set({ diagnosisReport: data.diagnosis, diagnosisLoading: false });
    } catch (err: any) {
      set({ diagnosisLoading: false });
      throw err;
    }
  },

  resumeDiagnosis: async (sessionId) => {
    set({ sessionId, diagnosisLoading: true });
    try {
      // Recover using the stored profile from the original submitProfile call
      const storedProfile = localStorage.getItem('planner_profile');
      if (!storedProfile) {
        // No stored profile to resume from — session cannot be recovered
        set({ diagnosisLoading: false });
        return;
      }
      const profile = JSON.parse(storedProfile);
      const res = await fetch('/api/planner/diagnosis/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ profile }),
      });
      const data = await res.json();
      if (data.sessionId) {
        set({
          sessionId: data.sessionId,
          messages: [{ role: 'ai', content: data.message, options: data.options, stage: data.stage }],
          diagnosisStage: data.stage,
          diagnosisLoading: false,
        });
      } else {
        set({ diagnosisLoading: false });
      }
    } catch (err) {
      console.error('resumeDiagnosis error:', err);
      set({ diagnosisLoading: false });
    }
  },

  resetDiagnosis: () => set({
    sessionId: null,
    messages: [],
    diagnosisStage: '',
    diagnosisReport: null,
    diagnosisLoading: false,
  }),
}));

// ============ Plan State ============
interface PlanState {
  currentPlan: LearningPlan | null;
  plans: LearningPlan[];
  planGenerating: boolean;
  fetchPlans: (filters?: { status?: string; subject?: string; page?: number }) => Promise<void>;
  generatePlan: () => Promise<void>;
  adjustPlan: (feedback: string, preserveProgress?: boolean) => Promise<void>;
  updateProgress: (completedTasks: string[], currentNode?: string, stuckNodes?: string[]) => Promise<void>;
  markStuck: (taskKey: string, description: string) => Promise<any>;
  deletePlan: (planId: string) => Promise<void>;
}

export const usePlanStore = create<PlanState>((set, get) => ({
  currentPlan: null,
  plans: [],
  planGenerating: false,

  fetchPlans: async (filters) => {
    try {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.subject) params.set('subject', filters.subject);
      if (filters?.page) params.set('page', String(filters.page));
      params.set('limit', '10');
      const res = await fetch(`/api/planner/plans?${params}`, { credentials: 'include' });
      if (!res.ok) throw new Error('获取计划列表失败');
      const data = await res.json();
      set({ plans: data.plans });
    } catch (err: any) {
      console.error('fetchPlans error:', err);
    }
  },

  generatePlan: async () => {
    const sessionId = useDiagnosisStore.getState().sessionId;
    if (!sessionId) {
      throw new Error('诊断会话已过期，请重新开始诊断');
    }
    set({ planGenerating: true });
    try {
      const res = await fetch('/api/planner/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || '计划生成失败');
      }
      const data = await res.json();
      set({ currentPlan: data.plan, planGenerating: false });
      // Clean up session; persist plan ID for page-refresh recovery
      localStorage.removeItem('planner_sessionId');
      try {
        localStorage.setItem('planner_lastPlanId', data.plan.id);
      } catch { /* storage unavailable */ }
    } catch (err: any) {
      set({ planGenerating: false });
      throw err;
    }
  },

  adjustPlan: async (feedback, preserveProgress = true) => {
    const { currentPlan } = get();
    if (!currentPlan) return;
    set({ planGenerating: true });
    try {
      const res = await fetch(`/api/planner/plans/${currentPlan.id}/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ feedback, preserveProgress }),
      });
      if (!res.ok) throw new Error('计划调整失败');
      const data = await res.json();
      set({ currentPlan: data.plan, planGenerating: false });
    } catch (err: any) {
      set({ planGenerating: false });
      throw err;
    }
  },

  updateProgress: async (completedTasks, currentNode, stuckNodes) => {
    const { currentPlan } = get();
    if (!currentPlan) return;
    const prevProgress = currentPlan.progress;
    // Optimistic update
    set({
      currentPlan: {
        ...currentPlan,
        progress: { completedTasks, currentNode: currentNode || null, stuckNodes: stuckNodes || [] },
      },
    });
    try {
      const res = await fetch(`/api/planner/plans/${currentPlan.id}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ completedTasks, currentNode, stuckNodes }),
      });
      if (!res.ok) throw new Error('更新进度失败');
      const data = await res.json();
      set({ currentPlan: data.plan });
    } catch (err: any) {
      console.error('updateProgress error:', err);
      // Rollback optimistic update
      set({ currentPlan: { ...get().currentPlan!, progress: prevProgress } });
    }
  },

  /**
   * Mark a learning node as stuck and request AI-generated suggestions.
   * @param nodeId The ID of the stuck learning node
   * @param description User's description of the difficulty
   * @returns The AI suggestion object, or null on failure
   */
  markStuck: async (nodeId, description) => {
    const { currentPlan } = get();
    if (!currentPlan) return;
    try {
      const res = await fetch(`/api/planner/plans/${currentPlan.id}/stuck`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nodeId, description }),
      });
      if (!res.ok) throw new Error('标记卡点失败');
      const data = await res.json();
      return data.suggestion;
    } catch (err: any) {
      console.error('markStuck error:', err);
      return null;
    }
  },

  deletePlan: async (planId) => {
    try {
      const res = await fetch(`/api/planner/plans/${planId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('删除计划失败');
      set({ plans: get().plans.filter(p => p.id !== planId) });
    } catch (err: any) {
      console.error('deletePlan error:', err);
    }
  },
}));
