import { useEffect } from 'react';
import { useWizardStore, useDiagnosisStore, usePlanStore } from '@/store/plannerStore';
import { ProfileForm } from './ProfileForm';
import { DiagnosisChat } from './DiagnosisChat';
import { DiagnosisSummary } from './DiagnosisSummary';
import { PlanView } from './PlanView';

const STEPS = ['基本信息', '学习系统诊断', '确认诊断', '训练计划'];

export function PlannerWizard() {
  const step = useWizardStore(s => s.step);
  const setStep = useWizardStore(s => s.setStep);
  const { diagnosisReport } = useDiagnosisStore();
  const { currentPlan } = usePlanStore();

  // Recover plan on page load (after refresh)
  useEffect(() => {
    const lastPlanId = localStorage.getItem('planner_lastPlanId');
    if (lastPlanId && !currentPlan) {
      fetch(`/api/planner/plans/${lastPlanId}`, { credentials: 'include' })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data?.plan) {
            usePlanStore.setState({ currentPlan: data.plan });
            setStep(4);
          }
        })
        .catch(() => {});
    }
  }, []);

  // If we have a plan, show it directly
  if (step === 4 && currentPlan) {
    return <PlanView plan={currentPlan} />;
  }

  return (
    <div>
      {/* Progress bar */}
      <div className="flex gap-2 mb-8">
        {STEPS.map((label, i) => {
          const stepNum = (i + 1) as 1 | 2 | 3 | 4;
          const isActive = step === stepNum;
          const isDone = step > stepNum;
          return (
            <div key={i} className="flex-1">
              <div className={`text-center py-2 rounded-lg text-xs font-medium transition-colors ${
                isActive ? 'bg-primary text-primary-foreground' :
                isDone ? 'bg-emerald-500 text-white' :
                'bg-muted text-muted-foreground'
              }`}>
                {isDone ? '✓' : `①`} {label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Step content */}
      <div className="mt-6">
        {step === 1 && <ProfileForm />}
        {step === 2 && <DiagnosisChat />}
        {step === 3 && diagnosisReport && <DiagnosisSummary />}
        {step === 4 && !currentPlan && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">计划尚未生成，请先完成诊断。</p>
            <button onClick={() => useWizardStore.getState().setStep(2)} className="mt-4 text-primary underline">返回诊断</button>
          </div>
        )}
      </div>
    </div>
  );
}
