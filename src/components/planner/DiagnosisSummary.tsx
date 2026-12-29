import { useState } from 'react';
import { useDiagnosisStore, useWizardStore, usePlanStore } from '@/store/plannerStore';
import type { DiagnosisReport } from '@/types';

const DIMENSION_LABELS: Record<string, string> = {
  'D1-目标与动机': '🎯 目标与动机',
  'D2-时间与精力': '⏰ 时间与精力',
  'D3-输入与吸收': '📥 输入与吸收',
  'D4-输出与检索': '📤 输出与检索',
  'D5-复盘与迭代': '🔄 复盘与迭代',
  'D6-情绪与自我认知': '💭 情绪与自我认知',
};

const SEVERITY_COLORS: Record<string, string> = {
  '高': 'border-l-red-500 bg-red-50 dark:bg-red-950/20',
  '中': 'border-l-yellow-500 bg-yellow-50 dark:bg-yellow-950/20',
  '低': 'border-l-blue-500 bg-blue-50 dark:bg-blue-950/20',
};

export function DiagnosisSummary() {
  const diagnosisReport = useDiagnosisStore(s => s.diagnosisReport) as DiagnosisReport | null;
  const setStep = useWizardStore(s => s.setStep);
  const { generatePlan, planGenerating } = usePlanStore();
  const [error, setError] = useState('');
  const [showDetail, setShowDetail] = useState(false);

  if (!diagnosisReport) {
    return <div className="text-center py-8 text-muted-foreground">暂无诊断结果</div>;
  }

  const bottlenecks = diagnosisReport.systemBottlenecks || [];
  const coreBottleneck = bottlenecks.find(b => b.severity === '高') || bottlenecks[0];
  const actionableInsights = diagnosisReport.actionableInsights || [];
  const surfaceProblems = diagnosisReport.surfaceProblems || [];
  const rootCauses = diagnosisReport.rootCauses || [];

  const handleGenerate = async () => {
    setError('');
    try {
      await generatePlan();
      setStep(4);
    } catch (err: any) {
      setError(err.message || '计划生成失败');
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      {/* Header */}
      <div className="text-center mb-6">
        <div className="text-4xl mb-2">🩺</div>
        <h2 className="text-xl font-semibold">学习系统诊断完成</h2>
        <p className="text-sm text-muted-foreground mt-1">{diagnosisReport.overallAssessment}</p>
      </div>

      {/* Confidence */}
      <div className="text-center mb-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-muted rounded-full text-xs">
          AI 对诊断结果有 <b>{Math.round((diagnosisReport.confidence || 0.7) * 100)}%</b> 的信心
          {diagnosisReport.estimatedWeeks && <> · 预计 <b>{diagnosisReport.estimatedWeeks}</b> 周改善</>}
        </div>
      </div>

      {/* v2.1: "明天开始" 卡片 — 最简单的1个动作 */}
      {diagnosisReport.tomorrowAction && (
        <div className="bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/20 border-2 border-emerald-300 dark:border-emerald-700 rounded-xl p-4 mb-4">
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mb-1">🌅 明天开始，就做这一件事</p>
          <p className="text-sm font-medium">{diagnosisReport.tomorrowAction}</p>
        </div>
      )}

      {/* v2.1: "如果我是你" 场景 */}
      {diagnosisReport.ifIWereYou && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 mb-4">
          <p className="text-xs text-primary/70 font-medium mb-1">💬 如果我是你</p>
          <p className="text-sm text-muted-foreground italic">"{diagnosisReport.ifIWereYou}"</p>
        </div>
      )}

      {/* Core bottleneck — highlighted */}
      {coreBottleneck && (
        <div className="border-2 border-red-300 dark:border-red-700 rounded-xl p-4 mb-4 bg-red-50 dark:bg-red-950/25">
          <p className="text-xs text-red-600 dark:text-red-400 font-medium mb-1">⚠️ 核心瓶颈</p>
          <p className="text-sm font-medium">{DIMENSION_LABELS[coreBottleneck.dimension] || coreBottleneck.dimension}</p>
          <p className="text-sm mt-1">{coreBottleneck.finding}</p>
        </div>
      )}

      {/* All dimensions */}
      <div className="space-y-2 mb-4">
        {bottlenecks.map((b, i) => (
          <div key={i} className={`border rounded-xl p-3 border-l-4 ${SEVERITY_COLORS[b.severity] || 'border-l-muted'}`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{DIMENSION_LABELS[b.dimension] || b.dimension}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                b.severity === '高' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                b.severity === '中' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
              }`}>{b.severity}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{b.finding}</p>
          </div>
        ))}
      </div>

      {/* v2.1: 可行动洞察 — 每条都有具体动作 */}
      {actionableInsights.length > 0 && (
        <div className="mb-4">
          <button
            type="button"
            onClick={() => setShowDetail(!showDetail)}
            className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 mb-2"
          >
            🔍 深层分析（症状 → 根因 → 行动）{showDetail ? '▾' : '▸'}
          </button>
          {showDetail && (
            <div className="space-y-3">
              {surfaceProblems.length > 0 && (
                <div className="bg-muted/50 rounded-xl p-3">
                  <p className="text-xs font-medium mb-2">📋 你描述的问题</p>
                  {surfaceProblems.map((sp, i) => (
                    <div key={i} className="text-xs text-muted-foreground mb-1">
                      <span className="font-medium">"{sp.symptom}"</span>
                      <span className="mx-1">·</span>
                      <span>{sp.frequency}</span>
                      {sp.context && <><span className="mx-1">·</span><span>{sp.context}</span></>}
                    </div>
                  ))}
                </div>
              )}
              {rootCauses.length > 0 && (
                <div className="bg-muted/50 rounded-xl p-3">
                  <p className="text-xs font-medium mb-2">🔬 根因分析</p>
                  {rootCauses.map((rc, i) => (
                    <div key={i} className="mb-2 last:mb-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium">{DIMENSION_LABELS[rc.dimension] || rc.dimension}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${
                          rc.severity === '高' ? 'bg-red-100 text-red-700' : rc.severity === '中' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                        }`}>{rc.severity}</span>
                      </div>
                      <p className="text-xs mt-0.5">{rc.finding}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">📎 证据：{rc.evidence}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                {actionableInsights.map((ai, i) => (
                  <div key={i} className="bg-primary/5 border border-primary/20 rounded-xl p-3">
                    <p className="text-xs font-medium text-primary mb-1">💡 {ai.insight}</p>
                    <p className="text-xs text-muted-foreground mb-1">🔄 重新定义：{ai.reframe}</p>
                    <p className="text-xs bg-background rounded-lg p-2 border">
                      <span className="font-medium">⚡ 明天就做：</span>{ai.immediateAction}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* v2.1: 常见误区 + 成功信号 */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {diagnosisReport.commonPitfall && (
          <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-xl p-3">
            <p className="text-xs text-orange-600 dark:text-orange-400 font-medium mb-1">⚠️ 常见误区</p>
            <p className="text-xs">{diagnosisReport.commonPitfall}</p>
          </div>
        )}
        {diagnosisReport.successSignal && (
          <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3">
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mb-1">✅ 成功信号</p>
            <p className="text-xs">{diagnosisReport.successSignal}</p>
          </div>
        )}
      </div>

      {/* Strengths & Risks */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3">
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mb-1">💪 你的优势</p>
          {(diagnosisReport.strengths || []).map((s, i) => (
            <p key={i} className="text-xs mt-0.5">• {s}</p>
          ))}
        </div>
        <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-xl p-3">
          <p className="text-xs text-orange-600 dark:text-orange-400 font-medium mb-1">⚠️ 潜在风险</p>
          {(diagnosisReport.riskFactors || []).map((r, i) => (
            <p key={i} className="text-xs mt-0.5">• {r}</p>
          ))}
        </div>
      </div>

      {/* Plan trigger info */}
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 mb-6">
        <h4 className="font-medium text-sm mb-2">📋 接下来，AI 将为你生成一份训练计划：</h4>
        <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
          <li>3 条核心原则（每次学习前提醒自己）</li>
          <li>3 周训练动作（每天 5-20 分钟，嵌入现有学习流程）</li>
          <li>每个动作含触发条件 + 成功标准 + 1分钟兜底版</li>
          <li>每周检查点（验证进步，防走偏）</li>
        </ul>
        <p className="text-xs text-muted-foreground mt-2">预计周期：{diagnosisReport.estimatedWeeks || 3} 周</p>
      </div>

      {error && <p className="text-sm text-destructive mb-4">{error}</p>}

      <div className="flex gap-3">
        <button onClick={handleGenerate} disabled={planGenerating}
          className="flex-1 bg-primary text-primary-foreground py-3 rounded-xl font-medium disabled:opacity-50 transition-colors hover:bg-primary/90">
          {planGenerating ? '正在生成训练计划...' : '✅ 确认，生成训练计划'}
        </button>
        <button onClick={() => setStep(2)} className="px-4 py-3 border rounded-xl text-sm text-muted-foreground hover:bg-muted">
          调整诊断
        </button>
      </div>
    </div>
  );
}
