import { useState } from 'react';
import { useWizardStore, useDiagnosisStore } from '@/store/plannerStore';
import type { PlannerProfile, LearningHistory, SubjectSpecificInfo, PsychState, GoalRefinement } from '@/types';

const STAGES: Record<string, string[]> = {
  '小学': ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'],
  '初中': ['初一', '初二', '初三'],
  '高中': ['高一', '高二', '高三'],
  '大学': ['大一', '大二', '大三', '大四'],
  '专业/成人': ['自学', '在职提升', '考证备考'],
};

const SUBJECTS_BY_STAGE: Record<string, string[]> = {
  '小学': [
    '语文', '数学', '英语', '科学', '道德与法治',
    '信息技术', '美术', '音乐', '体育', '书法', '劳动', '综合实践',
  ],
  '初中': [
    '语文', '数学', '英语', '物理', '化学', '生物',
    '历史', '地理', '道德与法治', '信息技术', '体育',
    '音乐', '美术', '心理健康',
  ],
  '高中': [
    '语文', '数学', '英语', '物理', '化学', '生物',
    '历史', '地理', '思想政治', '信息技术', '通用技术',
    '体育', '音乐', '美术', '心理',
  ],
  '大学': [
    '高等数学', '线性代数', '概率论', '大学物理', '大学英语',
    '计算机科学', '数据结构', '操作系统', '计算机网络', '数据库',
    '软件工程', '人工智能', '机械工程', '电子信息', '土木工程',
    '医学综合', '法学', '经济学', '管理学', '会计学',
    '文学', '历史学', '哲学', '理学', '农学', '艺术学',
  ],
  '专业/成人': [
    '编程开发', '设计创作', '语言学习', '职业技能', '兴趣爱好', '考试考证',
    '数据分析', '项目管理', '市场营销', '财务管理', '人力资源',
  ],
};

const TEXTBOOK_VERSIONS = ['人教版', '北师大版', '苏教版', '沪教版', '浙教版', '鲁教版', '湘教版', '不指定', '不确定'];
const LEARNING_STYLES = ['视觉型', '听觉型', '读写型', '动觉型'];
const SCORE_TRENDS = ['上升', '持平', '下降'] as const;
const CALC_ERROR_FREQS = ['很少', '偶尔', '经常'] as const;
const READING_SPEEDS = ['快', '中等', '慢'] as const;
const ESSAY_RATES = ['高(>80%)', '中(60-80%)', '低(<60%)'] as const;
const SUBJECT_EMOTIONS = ['喜欢', '一般', '厌恶', '恐惧'] as const;
const DEADLINES = ['1个月后', '期中考试', '期末考试', '高考/中考', '不限'] as const;
const PRIORITIES = ['必须达到', '尽力而为', '探索性'] as const;
const DISTRACTION_OPTIONS = [
  { value: '手机', label: '📱 手机/社交媒体' },
  { value: '家人', label: '👨‍👩‍👧 家人打扰' },
  { value: '噪音', label: '🔊 环境噪音' },
  { value: '疲劳', label: '😴 疲劳/犯困' },
  { value: '无', label: '✅ 无明显干扰' },
];
const OTHER_GOAL_OPTIONS = [
  { value: '减少焦虑', label: '😌 减少考试焦虑' },
  { value: '建立习惯', label: '📋 建立学习习惯' },
  { value: '找到兴趣', label: '💡 找到学科兴趣' },
  { value: '提升效率', label: '⚡ 提升学习效率' },
];

const TIME_OPTIONS = [
  { value: 'weekday_morning', label: '🌅 平日上午' },
  { value: 'weekday_evening', label: '🌙 平日晚上' },
  { value: 'weekend', label: '📅 周末' },
];

/** 判断是否需要显示理科特定字段 */
function isScienceSubject(subject: string): boolean {
  return ['数学', '物理', '化学', '生物', '高等数学', '线性代数', '概率论', '大学物理'].includes(subject);
}

/** 判断是否需要显示文科特定字段 */
function isLiberalSubject(subject: string): boolean {
  return ['语文', '英语', '历史', '地理', '思想政治', '道德与法治', '文学', '历史学', '哲学'].includes(subject);
}

export function ProfileForm() {
  const setStep = useWizardStore(s => s.setStep);
  const { submitProfile, diagnosisLoading } = useDiagnosisStore();

  // ===== 必填字段 =====
  const [stage, setStage] = useState('');
  const [grade, setGrade] = useState('');
  const [subject, setSubject] = useState('');
  const [score, setScore] = useState('');
  const [fullMark, setFullMark] = useState('150');
  const [targetScore, setTargetScore] = useState('');
  const [textbookVersion, setTextbookVersion] = useState('');

  // ===== 可选信息展开状态 =====
  const [showOptional, setShowOptional] = useState(false);
  const [showLearningHistory, setShowLearningHistory] = useState(false);
  const [showSubjectSpecific, setShowSubjectSpecific] = useState(false);
  const [showPsychState, setShowPsychState] = useState(false);
  const [showGoalRefinement, setShowGoalRefinement] = useState(false);

  // ===== 学习历史与背景 =====
  const [lastExamDate, setLastExamDate] = useState('');
  const [scoreTrend, setScoreTrend] = useState('');
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState('');
  const [materials, setMaterials] = useState('');

  // ===== 原有可选字段 =====
  const [availableTime, setAvailableTime] = useState<string[]>([]);
  const [learningStyle, setLearningStyle] = useState('');

  // ===== 学科特定信息 =====
  const [weakChapters, setWeakChapters] = useState('');
  const [calcErrorFreq, setCalcErrorFreq] = useState('');
  const [readingSpeed, setReadingSpeed] = useState('');
  const [essayRate, setEssayRate] = useState('');

  // ===== 心理状态 =====
  const [distractions, setDistractions] = useState<string[]>([]);
  const [subjectEmotion, setSubjectEmotion] = useState('');
  const [examAnxiety, setExamAnxiety] = useState<number | null>(null);
  const [hasStudyPartner, setHasStudyPartner] = useState<boolean | null>(null);

  // ===== 目标细化 =====
  const [targetDeadline, setTargetDeadline] = useState('');
  const [targetPriority, setTargetPriority] = useState('');
  const [otherGoals, setOtherGoals] = useState<string[]>([]);

  const [error, setError] = useState('');

  const toggleMulti = (setter: React.Dispatch<React.SetStateAction<string[]>>) => (val: string) => {
    setter(prev => prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]);
  };

  const buildProfile = (): PlannerProfile => {
    const profile: PlannerProfile = {
      grade,
      subject,
      currentScore: { score: Number(score), fullMark: Number(fullMark) },
      targetScore: Number(targetScore),
      textbookVersion: textbookVersion || '不指定',
      availableTime: availableTime.length > 0 ? availableTime : undefined,
      learningStyle: learningStyle || undefined,
    };

    // 学习历史与背景
    if (lastExamDate || scoreTrend || dailyStudyMinutes || materials) {
      const lh: LearningHistory = {};
      if (lastExamDate) lh.lastExamDate = lastExamDate;
      if (scoreTrend) lh.scoreTrend = scoreTrend as LearningHistory['scoreTrend'];
      if (dailyStudyMinutes) lh.dailyStudyMinutes = Number(dailyStudyMinutes);
      if (materials) lh.materials = materials.split(',').map(s => s.trim()).filter(Boolean);
      if (Object.keys(lh).length > 0) profile.learningHistory = lh;
    }

    // 学科特定信息
    if (weakChapters || calcErrorFreq || readingSpeed || essayRate) {
      const ss: SubjectSpecificInfo = {};
      if (weakChapters) ss.weakChapters = weakChapters.split(',').map(s => s.trim()).filter(Boolean);
      if (calcErrorFreq) ss.calculationErrorFreq = calcErrorFreq as SubjectSpecificInfo['calculationErrorFreq'];
      if (readingSpeed) ss.readingSpeed = readingSpeed as SubjectSpecificInfo['readingSpeed'];
      if (essayRate) ss.essayScoreRate = essayRate as SubjectSpecificInfo['essayScoreRate'];
      if (Object.keys(ss).length > 0) profile.subjectSpecific = ss;
    }

    // 心理状态
    if (distractions.length > 0 || subjectEmotion || examAnxiety !== null || hasStudyPartner !== null) {
      const ps: PsychState = {};
      if (distractions.length > 0) ps.distractions = distractions;
      if (subjectEmotion) ps.subjectEmotion = subjectEmotion as PsychState['subjectEmotion'];
      if (examAnxiety !== null) ps.examAnxiety = examAnxiety;
      if (hasStudyPartner !== null) ps.hasStudyPartner = hasStudyPartner;
      if (Object.keys(ps).length > 0) profile.psychState = ps;
    }

    // 目标细化
    if (targetDeadline || targetPriority || otherGoals.length > 0) {
      const gr: GoalRefinement = {};
      if (targetDeadline) gr.targetDeadline = targetDeadline as GoalRefinement['targetDeadline'];
      if (targetPriority) gr.targetPriority = targetPriority as GoalRefinement['targetPriority'];
      if (otherGoals.length > 0) gr.otherGoals = otherGoals;
      if (Object.keys(gr).length > 0) profile.goalRefinement = gr;
    }

    return profile;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!stage || !grade || !subject) {
      setError('请填写学段、年级和学科');
      return;
    }
    if (!score || !fullMark || !targetScore) {
      setError('请填写分数信息');
      return;
    }

    try {
      await submitProfile(buildProfile());
      setStep(2);
    } catch (err: any) {
      setError(err.message || '提交失败');
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <h2 className="text-xl font-semibold mb-2">基本信息</h2>
      <p className="text-sm text-muted-foreground mb-6">💡 预计占用 1-3 分钟，信息越完整，AI 诊断越精准</p>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ====== 学段 + 年级 ====== */}
        <div>
          <label htmlFor="planner-stage" className="block text-sm font-medium mb-2">学段 · 年级 <span className="text-destructive">*</span></label>
          <div className="flex gap-2">
            <select id="planner-stage" value={stage} onChange={e => { setStage(e.target.value); setGrade(''); setSubject(''); }} className="flex-1 border rounded-lg px-3 py-2 text-sm">
              <option value="">选择学段</option>
              {Object.keys(STAGES).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select id="planner-grade" aria-label="年级" value={grade} onChange={e => setGrade(e.target.value)} className="flex-1 border rounded-lg px-3 py-2 text-sm" disabled={!stage}>
              <option value="">选择年级</option>
              {(STAGES[stage] || []).map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>

        {/* ====== 学科 — 根据学段动态显示 ====== */}
        <div>
          <label className="block text-sm font-medium mb-2">学科 <span className="text-destructive">*</span></label>
          <div className="flex gap-2 flex-wrap">
            {(SUBJECTS_BY_STAGE[stage] || []).map(s => (
              <button key={s} type="button" onClick={() => setSubject(s)}
                className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${subject === s ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted'}`}>
                {s}
              </button>
            ))}
          </div>
          {stage && (
            <p className="text-xs text-muted-foreground mt-1.5">
              {stage === '小学' && '💡 小学阶段建议优先关注语文、数学、英语三门主科'}
              {stage === '初中' && '💡 初中阶段新增物理、化学等理科学科，文科可重点关注历史、地理'}
              {stage === '高中' && '💡 高中阶段学科深度显著增加，可根据选科方向重点突破'}
              {stage === '大学' && '💡 大学阶段可按专业方向选择，也支持跨学科学习规划'}
              {stage === '专业/成人' && '💡 成人学习更注重实用性和效率，AI 会调整训练策略'}
            </p>
          )}
        </div>

        {/* ====== 分数 ====== */}
        <div>
          <label htmlFor="planner-score" className="block text-sm font-medium mb-2">成绩情况 <span className="text-destructive">*</span></label>
          <div className="flex gap-2 items-center text-sm flex-wrap">
            <input id="planner-score" type="number" value={score} onChange={e => setScore(e.target.value)} className="w-20 border rounded-lg px-3 py-2 text-center" placeholder="85" />
            <span className="text-muted-foreground">分 / 满分</span>
            <input id="planner-fullmark" aria-label="满分" type="number" value={fullMark} onChange={e => setFullMark(e.target.value)} className="w-20 border rounded-lg px-3 py-2 text-center" placeholder="150" />
            <span className="text-muted-foreground">→ 目标</span>
            <input id="planner-target" aria-label="目标分数" type="number" value={targetScore} onChange={e => setTargetScore(e.target.value)} className="w-20 border rounded-lg px-3 py-2 text-center" placeholder="115" />
          </div>
        </div>

        {/* ====== 教材版本 ====== */}
        <div>
          <label htmlFor="planner-textbook" className="block text-sm font-medium mb-2">教材版本 <span className="text-xs text-muted-foreground">(可选)</span></label>
          <select id="planner-textbook" value={textbookVersion} onChange={e => setTextbookVersion(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">不指定</option>
            {TEXTBOOK_VERSIONS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>

        {/* ====== 学习历史与背景 (P0 新增) ====== */}
        <CollapsibleSection title="📋 学习历史与背景" expanded={showLearningHistory} onToggle={() => setShowLearningHistory(!showLearningHistory)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">最近一次考试/测验时间</label>
                <input type="date" value={lastExamDate} onChange={e => setLastExamDate(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">成绩趋势</label>
                <select value={scoreTrend} onChange={e => setScoreTrend(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
                  <option value="">不指定</option>
                  {SCORE_TRENDS.map(t => <option key={t} value={t}>{t === '上升' ? '📈 ' : t === '持平' ? '📊 ' : '📉 '}{t}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">每天实际可投入学习的净时间（分钟）</label>
              <input type="number" value={dailyStudyMinutes} onChange={e => setDailyStudyMinutes(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如：120 分钟" min={0} max={600} />
              <p className="text-xs text-muted-foreground mt-0.5">指真正高效学习的时间，不含刷手机、发呆等</p>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">当前使用的教辅/资料</label>
              <input type="text" value={materials} onChange={e => setMaterials(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如：五年高考三年模拟、教材帮、网课（逗号分隔）" />
            </div>
          </div>
        </CollapsibleSection>

        {/* ====== 学科特定信息 (P0 新增) ====== */}
        {subject && (isScienceSubject(subject) || isLiberalSubject(subject)) && (
          <CollapsibleSection title={`🔬 ${subject}学科专项信息`} expanded={showSubjectSpecific} onToggle={() => setShowSubjectSpecific(!showSubjectSpecific)}>
            <div className="space-y-3">
              {isScienceSubject(subject) && (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">薄弱章节/知识点</label>
                    <input type="text" value={weakChapters} onChange={e => setWeakChapters(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如：二次函数、力学分析（逗号分隔）" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">计算错误频率</label>
                    <div className="flex gap-2">
                      {CALC_ERROR_FREQS.map(f => (
                        <button key={f} type="button" onClick={() => setCalcErrorFreq(f)}
                          className={`px-3 py-1.5 rounded-lg text-xs border ${calcErrorFreq === f ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                          {f}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">区分"不会做"和"算错了"，训练策略完全不同</p>
                  </div>
                </>
              )}
              {isLiberalSubject(subject) && (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">阅读理解速度</label>
                    <div className="flex gap-2">
                      {READING_SPEEDS.map(s => (
                        <button key={s} type="button" onClick={() => setReadingSpeed(s)}
                          className={`px-3 py-1.5 rounded-lg text-xs border ${readingSpeed === s ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">作文/主观题得分率</label>
                    <div className="flex gap-2">
                      {ESSAY_RATES.map(r => (
                        <button key={r} type="button" onClick={() => setEssayRate(r)}
                          className={`px-3 py-1.5 rounded-lg text-xs border ${essayRate === r ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              {isScienceSubject(subject) && (
                <div>
                  <label className="block text-xs font-medium mb-1">薄弱章节/知识点</label>
                  <input type="text" value={weakChapters} onChange={e => setWeakChapters(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="如：二次函数、力学分析（逗号分隔）" />
                </div>
              )}
            </div>
          </CollapsibleSection>
        )}

        {/* ====== 心理状态与学习环境 (P0 新增) ====== */}
        <CollapsibleSection title="🧠 心理状态与学习环境" expanded={showPsychState} onToggle={() => setShowPsychState(!showPsychState)}>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">学习时的主要干扰源（多选）</label>
              <div className="flex gap-2 flex-wrap">
                {DISTRACTION_OPTIONS.map(d => (
                  <button key={d.value} type="button" onClick={() => toggleMulti(setDistractions)(d.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${distractions.includes(d.value) ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">对{subject || '当前学科'}的情绪</label>
              <div className="flex gap-2">
                {SUBJECT_EMOTIONS.map(e => (
                  <button key={e} type="button" onClick={() => setSubjectEmotion(e)}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${subjectEmotion === e ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                    {e === '喜欢' ? '😊 ' : e === '一般' ? '😐 ' : e === '厌恶' ? '😒 ' : '😨 '}{e}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">影响动机诊断和计划启动策略</p>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">考试焦虑程度</label>
              <div className="flex items-center gap-3">
                <input type="range" min={1} max={5} value={examAnxiety ?? 3} onChange={e => setExamAnxiety(Number(e.target.value))}
                  className="flex-1" />
                <span className="text-sm font-medium w-16 text-right">
                  {examAnxiety === null ? '未设置' : examAnxiety === 1 ? '😌 很轻松' : examAnxiety === 2 ? '🙂 略紧张' : examAnxiety === 3 ? '😐 一般' : examAnxiety === 4 ? '😟 较焦虑' : '😰 非常焦虑'}
                </span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">是否有固定学习伙伴/讨论对象？</label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setHasStudyPartner(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs border ${hasStudyPartner === true ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>✅ 有</button>
                <button type="button" onClick={() => setHasStudyPartner(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs border ${hasStudyPartner === false ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>❌ 没有</button>
              </div>
            </div>
          </div>
        </CollapsibleSection>

        {/* ====== 目标细化 (P0 新增) ====== */}
        <CollapsibleSection title="🎯 目标细化" expanded={showGoalRefinement} onToggle={() => setShowGoalRefinement(!showGoalRefinement)}>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">目标时间期限</label>
              <div className="flex gap-2 flex-wrap">
                {DEADLINES.map(d => (
                  <button key={d} type="button" onClick={() => setTargetDeadline(d)}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${targetDeadline === d ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">目标优先级</label>
              <div className="flex gap-2 flex-wrap">
                {PRIORITIES.map(p => (
                  <button key={p} type="button" onClick={() => setTargetPriority(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${targetPriority === p ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                    {p === '必须达到' ? '🔥 ' : p === '尽力而为' ? '💪 ' : '🔍 '}{p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">除分数外的其他目标（多选）</label>
              <div className="flex gap-2 flex-wrap">
                {OTHER_GOAL_OPTIONS.map(g => (
                  <button key={g.value} type="button" onClick={() => toggleMulti(setOtherGoals)(g.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${otherGoals.includes(g.value) ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CollapsibleSection>

        {/* ====== 原有可选信息（可用时间 + 学习风格） ====== */}
        <CollapsibleSection title="⚙️ 其他可选信息" expanded={showOptional} onToggle={() => setShowOptional(!showOptional)}>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">可用学习时间</label>
              <div className="flex gap-2 flex-wrap">
                {TIME_OPTIONS.map(t => (
                  <button key={t.value} type="button" onClick={() => toggleMulti(setAvailableTime)(t.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${availableTime.includes(t.value) ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">学习风格</label>
              <div className="flex gap-2 flex-wrap">
                {LEARNING_STYLES.map(s => (
                  <button key={s} type="button" onClick={() => setLearningStyle(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${learningStyle === s ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CollapsibleSection>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <button type="submit" disabled={diagnosisLoading}
          className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-medium disabled:opacity-50 transition-colors hover:bg-primary/90">
          {diagnosisLoading ? '正在启动诊断...' : '让 AI 为你诊断 →'}
        </button>
      </form>
    </div>
  );
}

/** 可折叠区域组件 */
function CollapsibleSection({
  title, children, expanded, onToggle,
}: { title: string; children: React.ReactNode; expanded: boolean; onToggle: () => void }) {
  return (
    <div className="border border-dashed rounded-lg p-4">
      <button type="button" onClick={onToggle} className="text-sm text-muted-foreground w-full text-left flex items-center justify-between">
        <span>{title}</span>
        <span className="text-xs">{expanded ? '▾ 收起' : '▸ 展开'}</span>
      </button>
      {expanded && <div className="mt-4">{children}</div>}
    </div>
  );
}
