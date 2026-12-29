import { Link } from 'react-router-dom';
import type { LearningPlan } from '@/types';

export function PlanCard({ plan }: { plan: LearningPlan }) {
  // v2.0: count daily tasks across all weeks
  const totalTasks = (plan.weeklyPlans || []).reduce((sum, w) => sum + (w.dailyTasks || []).length, 0);
  const completedTasks = (plan.progress?.completedTasks || []).length;
  const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <Link to={`/learning-planner?planId=${plan.id}`} className="block border rounded-xl p-5 hover:bg-muted/30 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold">{plan.title || `${plan.subject}学习系统升级计划`}</h3>
          <p className="text-xs text-muted-foreground mt-1">{plan.grade} · {plan.subject} · {plan.diagnosisReport?.estimatedWeeks || '?'} 周</p>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full ${
          plan.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
          plan.status === 'completed' ? 'bg-blue-100 text-blue-700' :
          'bg-muted text-muted-foreground'
        }`}>
          {plan.status === 'active' ? '进行中' : plan.status === 'completed' ? '已完成' : '草稿'}
        </span>
      </div>
      {/* Progress bar */}
      <div className="w-full bg-muted rounded-full h-2 mb-2">
        <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        {completedTasks} / {totalTasks} 训练动作完成 ({progressPct}%)
      </p>
    </Link>
  );
}
