import { useState } from 'react';
import type { LearningPlan } from '@/types';
import { usePlanStore } from '@/store/plannerStore';
import { WeeklyPlanTab } from './WeeklyPlanTab';

const TABS = [
  { key: 'weekly', label: '📅 周训练计划' },
  { key: 'principles', label: '💡 核心原则' },
];

export function PlanView({ plan }: { plan: LearningPlan }) {
  const { adjustPlan, planGenerating } = usePlanStore();
  const [tab, setTab] = useState('weekly');
  const [showAdjust, setShowAdjust] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [preserveProgress, setPreserveProgress] = useState(true);

  const handleAdjust = async () => {
    if (!feedback.trim()) return;
    try {
      await adjustPlan(feedback, preserveProgress);
      setShowAdjust(false);
      setFeedback('');
    } catch {}
  };

  const currentScore = plan.currentScore ? Math.round((plan.currentScore.score / plan.currentScore.fullMark) * 100) : '?';
  const targetScore = plan.targetScore && plan.currentScore ? Math.round((plan.targetScore / plan.currentScore.fullMark) * 100) : '?';

  // Daily reminder: pick the first principle
  const dailyPrinciple = plan.principles?.[0] || '';

  return (
    <div className="max-w-2xl mx-auto">
      {/* Plan header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs text-muted-foreground">{plan.grade} · {plan.subject} · 预计 {plan.diagnosisReport?.estimatedWeeks || '?'} 周</p>
          <h2 className="text-2xl font-bold mt-1">{plan.title || `${plan.subject}学习系统升级计划`}</h2>
          <div className="flex gap-2 mt-2">
            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">当前 {currentScore}%</span>
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">目标 {targetScore}%</span>
          </div>
        </div>
        <button onClick={() => setShowAdjust(true)} className="text-xs border px-3 py-1.5 rounded-lg hover:bg-muted">
          🔄 调整计划
        </button>
      </div>

      {/* Daily principle banner */}
      {dailyPrinciple && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 mb-4 text-center">
          <p className="text-xs text-muted-foreground mb-0.5">💡 今日提醒</p>
          <p className="text-sm font-medium text-primary">{dailyPrinciple}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b mb-6">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'weekly' && <WeeklyPlanTab plan={plan} />}
      {tab === 'principles' && <PrinciplesTab principles={plan.principles || []} />}

      {/* Adjust modal */}
      {showAdjust && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAdjust(false)}>
          <div className="bg-background rounded-xl p-6 max-w-sm mx-4 w-full" onClick={e => e.stopPropagation()}>
            <h3 className="font-semibold mb-2">调整训练计划</h3>
            <p className="text-sm text-muted-foreground mb-3">描述你遇到的情况，AI 会调整训练动作</p>
            <textarea value={feedback} onChange={e => setFeedback(e.target.value)}
              className="w-full border rounded-lg p-3 text-sm min-h-[80px]" placeholder="比如：周一的任务太忙做不到，能不能换到周末..." />
            <label className="flex items-center gap-2 mt-2 text-sm">
              <input type="checkbox" checked={preserveProgress} onChange={e => setPreserveProgress(e.target.checked)} />
              保留已完成的训练动作
            </label>
            {!preserveProgress && <p className="text-xs text-destructive mt-1">调整计划将重置进度，是否继续？</p>}
            <div className="flex gap-2 mt-3">
              <button onClick={() => setShowAdjust(false)} className="flex-1 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={handleAdjust} disabled={planGenerating || !feedback.trim()}
                className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-sm disabled:opacity-50">
                {planGenerating ? '调整中...' : '提交调整'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PrinciplesTab({ principles }: { principles: string[] }) {
  if (principles.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">暂无核心原则</p>;
  }
  return (
    <div className="space-y-3">
      {principles.map((p, i) => (
        <div key={i} className="bg-gradient-to-r from-primary/5 to-transparent border rounded-xl p-5 flex gap-4 items-start">
          <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">
            {i + 1}
          </div>
          <div className="flex-1">
            <p className="font-medium">{p}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {i === 0 ? '每次学习开始前读一遍' : i === 1 ? '做题前看一眼' : '复盘时提醒自己'}
            </p>
          </div>
        </div>
      ))}
      <p className="text-xs text-center text-muted-foreground mt-4">
        这三条原则是你学习系统的"操作系统"。每次学习前看一眼，让它成为你的肌肉记忆。
      </p>
    </div>
  );
}
