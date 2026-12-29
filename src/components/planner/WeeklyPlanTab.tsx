import { useState } from 'react';
import type { LearningPlan, DailyAction } from '@/types';
import { usePlanStore } from '@/store/plannerStore';

export function WeeklyPlanTab({ plan }: { plan: LearningPlan }) {
  const { updateProgress } = usePlanStore();
  const progress = plan.progress;
  const completedTasks = progress?.completedTasks || [];
  const [expandedTask, setExpandedTask] = useState<string | null>(null);

  const handleToggle = (weekIdx: number, taskIdx: number) => {
    const taskKey = `w${weekIdx + 1}-t${taskIdx + 1}`;
    const updated = completedTasks.includes(taskKey)
      ? completedTasks.filter(t => t !== taskKey)
      : [...completedTasks, taskKey];
    updateProgress(updated, progress?.currentNode || undefined, progress?.stuckNodes || []);
  };

  const toggleExpand = (taskKey: string) => {
    setExpandedTask(prev => prev === taskKey ? null : taskKey);
  };

  return (
    <div className="space-y-6">
      {(plan.weeklyPlans || []).map((week, wi) => {
        const weekCheckpoints = (plan.checkpoints || []).filter(c => c.week === week.week);

        return (
          <div key={week.week} className="border rounded-xl p-4">
            <h3 className="font-semibold mb-3">
              第 {week.week} 周 · <span className="text-primary">{week.theme}</span>
            </h3>

            {/* Daily tasks */}
            <div className="space-y-2 mb-4">
              {(week.dailyTasks || []).map((task, ti) => {
                const taskKey = `w${week.week}-t${ti + 1}`;
                const isCompleted = completedTasks.includes(taskKey);
                const isExpanded = expandedTask === taskKey;

                return (
                  <div key={ti}>
                    <div
                      className={`flex items-start gap-3 rounded-lg p-3 transition-colors cursor-pointer ${
                        isCompleted ? 'bg-emerald-50 dark:bg-emerald-950/20' : 'bg-muted/30 hover:bg-muted/50'
                      }`}
                      onClick={() => toggleExpand(taskKey)}
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); handleToggle(wi, ti); }}
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5 border-2 transition-colors ${
                          isCompleted
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-muted-foreground/30 hover:border-primary'
                        }`}
                      >
                        {isCompleted ? '✓' : ''}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium bg-muted px-2 py-0.5 rounded min-w-[36px] text-center">{task.day}</span>
                          <span className={`text-sm flex-1 ${isCompleted ? 'line-through text-muted-foreground' : ''}`}>
                            {task.action}
                          </span>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <span className="text-xs text-muted-foreground whitespace-nowrap">{task.duration} 分钟</span>
                            <span className="text-xs text-muted-foreground">{isExpanded ? '▾' : '▸'}</span>
                          </div>
                        </div>
                        {task.purpose && (
                          <p className="text-xs text-muted-foreground mt-1 ml-12">🎯 {task.purpose}</p>
                        )}
                      </div>
                    </div>

                    {/* v2.1: Expanded micro-habit details */}
                    {isExpanded && <TaskDetail task={task} />}
                  </div>
                );
              })}
            </div>

            {/* Week checkpoints */}
            {weekCheckpoints.length > 0 && (
              <div className="border-t pt-3">
                {weekCheckpoints.map((cp, ci) => (
                  <div key={ci} className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">✅</span>
                    <span className="text-muted-foreground">第{cp.week}周检查点：{cp.criteria}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {(!plan.weeklyPlans || plan.weeklyPlans.length === 0) && (
        <p className="text-sm text-muted-foreground text-center py-8">暂无训练计划</p>
      )}
    </div>
  );
}

/** v2.1: 展开后的微习惯详情 */
function TaskDetail({ task }: { task: DailyAction }) {
  const hasDetails = task.trigger || task.successCriteria || task.commonFailure || task.minimalVersion || task.environmentHint;

  if (!hasDetails) return null;

  return (
    <div className="ml-12 mt-2 p-3 bg-background border rounded-lg space-y-2">
      {task.trigger && (
        <div className="flex gap-2 text-xs">
          <span className="text-muted-foreground flex-shrink-0">🔔 触发：</span>
          <span>{task.trigger}</span>
        </div>
      )}
      {task.successCriteria && (
        <div className="flex gap-2 text-xs">
          <span className="text-muted-foreground flex-shrink-0">✅ 完成标准：</span>
          <span>{task.successCriteria}</span>
        </div>
      )}
      {task.minimalVersion && (
        <div className="flex gap-2 text-xs bg-primary/5 rounded-lg p-2">
          <span className="text-primary flex-shrink-0">⚡ 1分钟版：</span>
          <span className="text-primary/80">{task.minimalVersion}</span>
        </div>
      )}
      {task.commonFailure && (
        <div className="flex gap-2 text-xs">
          <span className="text-muted-foreground flex-shrink-0">⚠️ 常见失败：</span>
          <span className="text-orange-700 dark:text-orange-400">{task.commonFailure}</span>
        </div>
      )}
      {task.environmentHint && (
        <div className="flex gap-2 text-xs">
          <span className="text-muted-foreground flex-shrink-0">💡 环境提示：</span>
          <span>{task.environmentHint}</span>
        </div>
      )}
    </div>
  );
}
