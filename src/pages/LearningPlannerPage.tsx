import { useEffect, useState } from 'react';
import { useWizardStore, usePlanStore } from '@/store/plannerStore';
import { PlannerWizard } from '@/components/planner/PlannerWizard';
import { PlanCard } from '@/components/planner/PlanCard';
import { useSearchParams } from 'react-router-dom';

export default function LearningPlannerPage() {
  const { setStep } = useWizardStore();
  const { plans, fetchPlans } = usePlanStore();
  const [searchParams] = useSearchParams();
  const [showWizard, setShowWizard] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans().finally(() => setLoading(false));
  }, []);

  // If planId in URL, find that plan and show it directly
  useEffect(() => {
    const planId = searchParams.get('planId');
    if (planId && plans.length > 0) {
      const plan = plans.find(p => p.id === planId);
      if (plan) {
        usePlanStore.setState({ currentPlan: plan });
        setStep(4);
        setShowWizard(true);
      }
    }
  }, [searchParams, plans]);

  const handleNewPlan = () => {
    setStep(1);
    setShowWizard(true);
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-32 bg-muted rounded-xl" />
          <div className="h-32 bg-muted rounded-xl" />
        </div>
      </div>
    );
  }

  if (showWizard) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <PlannerWizard />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">我的学习计划</h1>
          <p className="text-sm text-muted-foreground mt-1">AI 驱动的个性化学习规划</p>
        </div>
        <button onClick={handleNewPlan}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium">
          + 新建学习计划
        </button>
      </div>

      {plans.filter(p => p.status !== 'archived').length === 0 ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">📋</div>
          <h2 className="text-xl font-semibold mb-2">还没有学习计划</h2>
          <p className="text-muted-foreground mb-6">让 AI 帮你诊断薄弱点，生成个性化的学习方案</p>
          <button onClick={handleNewPlan}
            className="bg-primary text-primary-foreground px-6 py-3 rounded-xl font-medium">
            创建我的第一个学习计划
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {plans.filter(p => p.status !== 'archived').map(plan => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </div>
      )}
    </div>
  );
}
