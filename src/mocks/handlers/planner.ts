import { http, HttpResponse, delay } from 'msw';
import { mockPlans, mockDiagnosisSessions } from '../data';

let plans = [...mockPlans.map(formatMockPlan)];
let sessions: any[] = [...mockDiagnosisSessions];

function formatMockPlan(row: any): any {
  return {
    id: row.id,
    userId: row.user_id,
    subject: row.subject,
    grade: row.grade,
    textbookVersion: row.textbook_version,
    currentScore: row.current_score,
    targetScore: row.target_score,
    availableTime: row.available_time,
    learningStyle: row.learning_style,
    diagnosisReport: row.diagnosis_report,
    title: row.plan_content?.title || '',
    principles: row.plan_content?.principles || [],
    weeklyPlans: row.plan_content?.weeklyPlans || [],
    checkpoints: row.plan_content?.checkpoints || [],
    progress: row.progress || { completedTasks: [], currentNode: null, stuckNodes: [] },
    progressHistory: row.progress_history || [],
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const plannerHandlers = [
  // Start diagnosis
  http.post('/api/planner/diagnosis/start', async ({ request }) => {
    await delay(800);
    const body = await request.json() as any;
    const sessionId = 'session-' + Date.now();
    const newSession = {
      id: sessionId,
      user_id: 'user-001',
      plan_id: null,
      profile_snapshot: body.profile,
      messages: [{
        role: 'ai',
        content: `了解了！你现在是${body.profile.grade}，${body.profile.subject}目前 ${body.profile.currentScore.score} 分（满分 ${body.profile.currentScore.fullMark}），目标是 ${body.profile.targetScore} 分。我们先来聊聊你的目标感——你说目标数学 ${body.profile.targetScore}，这个分数对你意味着什么？想到它是兴奋还是焦虑？`,
        options: [
          'A. 想到就很兴奋，我觉得努力就能达到',
          'B. 有点焦虑，怕努力了还是考不到',
          'C. 这个目标是家长/老师定的，我自己不太确定',
        ],
        stage: 'D1',
        diagnosisSoFar: { currentDimension: 'D1-目标与动机', findings: [], confirmedDimensions: [] },
      }],
      diagnosis_stage: 'D1',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    sessions.push(newSession);
    return HttpResponse.json({
      sessionId,
      message: newSession.messages[0].content,
      stage: 'D1',
      options: newSession.messages[0].options,
      diagnosisSoFar: newSession.messages[0].diagnosisSoFar,
    });
  }),

  // Continue diagnosis
  http.post('/api/planner/diagnosis/continue', async ({ request }) => {
    await delay(1000);
    const body = await request.json() as any;
    const session = sessions.find(s => s.id === body.sessionId);
    if (!session) return HttpResponse.json({ error: '会话不存在' }, { status: 404 });

    session.messages.push({ role: 'user', content: body.answer });

    const userRounds = session.messages.filter((m: any) => m.role === 'user').length;
    let stage: string, message: string, options: string[], diagnosisSoFar: any;

    if (userRounds === 1) {
      stage = 'D2';
      message = '目标本身是清晰的，这个很好。现在我们来看看时间分配——你每天晚自习大概有多长时间？其中真正高度专注的时间有多少？学不进去的时候你会做什么？';
      options = [
        'A. 大部分时间都很专注，偶尔走神',
        'B. 大概一半时间在专注，另一半不知道怎么就过去了',
        'C. 经常坐下来很久但感觉没学到什么',
      ];
      diagnosisSoFar = {
        currentDimension: 'D2-时间与精力',
        findings: [{ dimension: 'D1-目标与动机', finding: '目标清晰且是自我驱动', severity: '低' }],
        confirmedDimensions: ['D1-目标与动机'],
      };
    } else if (userRounds === 2) {
      stage = 'D2';
      message = '我目前的判断是：你有时间，但专注效率有提升空间——可能一半的时间没有真正用在学习上。这个判断准确吗？';
      options = ['A. 对，就是这样', 'B. 不完全对，我其实专注时间还比较多', 'C. 不确定，我没注意过'];
      diagnosisSoFar = {
        currentDimension: 'D2-时间与精力',
        findings: [
          { dimension: 'D1-目标与动机', finding: '目标清晰且是自我驱动', severity: '低' },
          { dimension: 'D2-时间与精力', finding: '有时间但专注效率待提升', severity: '中' },
        ],
        confirmedDimensions: ['D1-目标与动机'],
      };
    } else if (userRounds === 3) {
      stage = 'D3';
      message = '理解了。那我们来聊聊你平时是怎么听课、看书的——昨天数学课讲了什么？你能立刻用三句话讲出核心吗？还是感觉全懂但说不出来？';
      options = [
        'A. 能讲出核心，而且能用自己的话说',
        'B. 感觉懂但讲不出，要翻笔记才行',
        'C. 记了很多笔记，但没怎么进脑子',
      ];
      diagnosisSoFar = {
        currentDimension: 'D3-输入与吸收',
        findings: [
          { dimension: 'D1-目标与动机', finding: '目标清晰且是自我驱动', severity: '低' },
          { dimension: 'D2-时间与精力', finding: '有时间但专注效率待提升', severity: '中' },
        ],
        confirmedDimensions: ['D1-目标与动机', 'D2-时间与精力'],
      };
    } else if (userRounds === 4) {
      stage = 'D4';
      message = '我目前的判断是：你听课能听懂，但信息的"加工"不够——知识进来后没有经过整理就流走了。这个判断差不多吗？如果是，那我们看看做题时的情况。';
      options = ['A. 判断准确，确实是这样', 'B. 不太对，我觉得我吸收还是挺好的', 'C. 说不太清楚'];
      diagnosisSoFar = {
        currentDimension: 'D4-输出与检索',
        findings: [
          { dimension: 'D1-目标与动机', finding: '目标清晰且是自我驱动', severity: '低' },
          { dimension: 'D2-时间与精力', finding: '有时间但专注效率待提升', severity: '中' },
          { dimension: 'D3-输入与吸收', finding: '被动接收信息，缺乏主动加工习惯', severity: '高' },
        ],
        confirmedDimensions: ['D1-目标与动机', 'D2-时间与精力', 'D3-输入与吸收'],
      };
    } else if (userRounds === 5) {
      stage = 'D5';
      message = '很好，那我们最后看看复盘习惯——你错题本抄完后会回看吗？回看时是看一遍答案，还是盖住答案重做？';
      options = [
        'A. 会重做，而且会分析当时为什么错',
        'B. 会看一遍答案，但很少重做',
        'C. 基本不看，抄完就放那了',
      ];
      diagnosisSoFar = {
        currentDimension: 'D5-复盘与迭代',
        findings: [
          { dimension: 'D1-目标与动机', finding: '目标清晰且是自我驱动', severity: '低' },
          { dimension: 'D2-时间与精力', finding: '有时间但专注效率待提升', severity: '中' },
          { dimension: 'D3-输入与吸收', finding: '被动接收信息，缺乏主动加工习惯', severity: '高' },
          { dimension: 'D4-输出与检索', finding: '独立做题时知识提取不流畅', severity: '高' },
        ],
        confirmedDimensions: ['D1-目标与动机', 'D2-时间与精力', 'D3-输入与吸收', 'D4-输出与检索'],
      };
    } else {
      stage = 'done';
      message = '好的，五个维度我们都聊过了。我对你的学习系统已经有了比较清晰的判断，正在生成诊断报告...';
      options = [];
      diagnosisSoFar = {
        currentDimension: 'done',
        findings: [
          { dimension: 'D1-目标与动机', finding: '目标清晰且是自我驱动', severity: '低' },
          { dimension: 'D2-时间与精力', finding: '有时间但专注效率待提升', severity: '中' },
          { dimension: 'D3-输入与吸收', finding: '被动接收信息，缺乏主动加工习惯', severity: '高' },
          { dimension: 'D4-输出与检索', finding: '独立做题时知识提取不流畅', severity: '高' },
          { dimension: 'D5-复盘与迭代', finding: '错题抄完即完，未形成闭环', severity: '高' },
        ],
        confirmedDimensions: ['D1-目标与动机', 'D2-时间与精力', 'D3-输入与吸收', 'D4-输出与检索', 'D5-复盘与迭代'],
      };
    }

    const aiMsg = { role: 'ai', content: message, options, stage, diagnosisSoFar };
    session.messages.push(aiMsg);
    session.diagnosis_stage = stage;

    return HttpResponse.json({ sessionId: body.sessionId, message, stage, options, diagnosisSoFar });
  }),

  // Summarize diagnosis
  http.post('/api/planner/diagnosis/summarize', async ({ request }) => {
    await delay(1200);
    const body = await request.json() as any;
    return HttpResponse.json({
      sessionId: body.sessionId,
      diagnosis: {
        systemBottlenecks: [
          { dimension: 'D3-输入与吸收', finding: '被动接收信息，未形成主动处理习惯。表现为听课能懂但无法复述，笔记是抄板书而非重新组织。', severity: '高' },
          { dimension: 'D4-输出与检索', finding: '独立做题时知识提取不流畅，缺乏解题启动程序。', severity: '高' },
          { dimension: 'D5-复盘与迭代', finding: '错题抄完即完，未形成分析-纠正-验证的闭环。', severity: '中' },
          { dimension: 'D2-时间与精力', finding: '有可用时间但专注效率不高，存在假努力现象。', severity: '中' },
          { dimension: 'D1-目标与动机', finding: '目标清晰且自我驱动，不需要过多外部激励。', severity: '低' },
        ],
        strengths: ['目标感强，愿意投入时间', '能诚实面对自己的学习状态'],
        riskFactors: ['周末时间分配模糊', '容易在低效任务上消耗大量时间'],
        overallAssessment: '你的学习系统像一个漏斗，输入很多但留存很少。核心问题不是学不会，而是学进去的东西没有经过"加工"就流走了——听课是被动的，做题时知识调不出来，错题也没有形成闭环。好消息是，你的目标和动力都在，只需要给学习系统加几个"加工站"。',
        estimatedWeeks: 3,
        confidence: 0.85,
      },
    });
  }),

  // Generate plan
  http.post('/api/planner/generate-plan', async ({ request }) => {
    await delay(2500);
    const newPlan = { ...mockPlans[0], id: 'plan-' + Date.now() };
    const formatted = formatMockPlan(newPlan);
    plans.unshift(formatted);
    return HttpResponse.json({ plan: formatted }, { status: 201 });
  }),

  // List plans
  http.get('/api/planner/plans', async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const subject = url.searchParams.get('subject');
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    let result = [...plans];
    if (status) result = result.filter(p => p.status === status);
    else result = result.filter(p => p.status !== 'archived');
    if (subject) result = result.filter(p => p.subject === subject);
    const total = result.length;
    const start = (page - 1) * limit;
    return HttpResponse.json({ plans: result.slice(start, start + limit), total, page, limit });
  }),

  // Get plan by ID
  http.get('/api/planner/plans/:id', async ({ params }) => {
    await delay(200);
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    return HttpResponse.json({ plan });
  }),

  // Adjust plan
  http.post('/api/planner/plans/:id/adjust', async ({ request, params }) => {
    await delay(2000);
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    return HttpResponse.json({ plan });
  }),

  // Update progress
  http.patch('/api/planner/plans/:id/progress', async ({ request, params }) => {
    await delay(300);
    const body = await request.json() as any;
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    plan.progress = { completedTasks: body.completedTasks || [], currentNode: body.currentNode || null, stuckNodes: body.stuckNodes || [] };
    return HttpResponse.json({ plan });
  }),

  // Delete plan
  http.delete('/api/planner/plans/:id', async ({ params }) => {
    await delay(300);
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    plan.status = 'archived';
    return HttpResponse.json({ ok: true });
  }),

  // Mark stuck (v2.0: state fluctuation feedback)
  http.post('/api/planner/plans/:id/stuck', async ({ request, params }) => {
    await delay(1000);
    return HttpResponse.json({
      suggestion: {
        message: '感觉到困难是正常的——这说明你正在走出舒适区。训练动作遇到阻碍时，可以先降低难度，从最简单的动作重新开始。',
        adjustments: [
          { action: '降低难度', detail: '将当前任务时长减半，选你觉得最轻松的动作先完成' },
          { action: '换时间', detail: '把这个动作移到你精力最好的时段试试' },
        ],
      },
    });
  }),
];
