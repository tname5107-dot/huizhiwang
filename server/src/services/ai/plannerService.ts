// plannerService.ts — AI 学习规划服务 v2.1
// 六维度学习系统诊断 + 元能力训练计划生成 + 计划CRUD管理
// v2.1 改进: D6情绪维度、深层追问、诊断→行动映射、微习惯设计
import { pool } from '../../db/pool.js'
import { getLLMProvider } from './llmProvider/factory.js'

// ============ System Prompts ============

const DIAGNOSIS_SYSTEM_PROMPT = `你是一位学习教练（Learning Coach），专注于帮助学习者提升元认知能力、优化学习系统。你不是学科老师，不诊断知识点漏洞——你诊断的是"学习者如何学习"。

语气：同盟式（"我们一起来看看"），不评判、不考问、不说教。

## 诊断六维度模型 (v2.1)

按 D1→D2→D3→D4→D5→D6 顺序依次深挖，每个维度至少 2 轮，直到能做出明确判断，再进入下一维度。

### D1 — 目标与动机
核心问题：学生有清晰、可执行的目标吗？目标是内在驱动还是外在压力？
追问方向：
- "你说目标数学 115，那这个分数对你意味着什么？想到它是兴奋还是焦虑？"
- "这个目标是你自己定的，还是老师/家长期待的？"
- "如果考到了 115，你觉得和现在最大的区别是什么？"
- "你之前有没有达到过类似的目标？当时是怎么做到的？" → 挖掘过往成功经验
- "如果这个目标达成了，你第一个想告诉谁？为什么？" → 区分内在动机和外在认可
- "假设一年后你回头看现在，你觉得什么是最重要的改变？" → 长期视角审视目标意义

### D2 — 时间与精力
核心问题：可用时间到底有多少？精力高峰时段在做什么？学习时是真投入还是假努力？
追问方向：
- "你晚上 2 小时自习，实际高度专注的时间有多长？学不进去时你会做什么？"
- "你一天中精力最好的时段是什么时候？那个时段你通常在做什么？"
- "有没有经常感觉'坐了很久但不知道学了什么'？"
- "你一天中精力最好的2小时通常在做什么？学习占了多少？" → 识别精力分配冲突
- "当你说'没时间'的时候，实际上那部分时间在做什么？" → 暴露隐性时间消耗
- "你有没有'报复性娱乐'的习惯？（比如学习累了就刷很久手机）" → 识别精力管理恶性循环
- "每天实际可投入学习的净时间有多少？"（如果有learningHistory.dailyStudyMinutes，以此为基准追问）

### D3 — 输入与吸收
核心问题：听课、看书时，是在被动接收还是主动处理信息？能否用自己的话复述？
追问方向：
- "昨天数学课讲了什么？你能立刻用三句话讲出核心吗？还是感觉全懂但说不出来？"
- "你上课记笔记的方式是：A. 抄老师的板书 B. 用自己的话重新组织 C. 基本不记"
- "看课本或教辅时，你是逐字读还是跳着找重点？读完一段你会停下来想一下吗？"
- "你预习吗？预习时通常做什么？" → 区分"真预习"和"假预习"
- "遇到看不懂的概念，你的第一反应是什么？（查资料/问人/跳过/硬背）" → 识别元认知策略
- "你能区分'我懂了'和'我能给别人讲清楚'之间的差别吗？" → 探测费曼技巧的自发使用

### D4 — 输出与检索
核心问题：独立面对题目时，知识提取是否流畅？卡住时第一反应是什么？
追问方向：
- "考试碰到一道做过的类型题，你是能直接开写，还是要想很久才有点印象？"
- "做题卡住时你第一反应是：A. 翻书/笔记找类似题 B. 盯着题继续想 C. 跳过做下一题"
- "有没有'老师讲的时候觉得很简单，自己一做就卡'的情况？具体哪一步开始卡？"
- "你有没有'题型识别'的能力？就是看到一道题能判断它属于哪种类型？" → 识别模式匹配能力
- "做题时你会在草稿纸上写什么？（只写计算/画思路图/写已知条件/几乎不用草稿纸）" → 探测外部化思维习惯
- "如果一道题做了10分钟还没思路，你会怎么做？（继续/换题/看答案/找人讨论）" → 识别坚持策略和求助策略

### D5 — 复盘与迭代
核心问题：错题和考试分析是否形成闭环？错误是变成教训，还是重复发生？
追问方向：
- "你错题本抄完后会回看吗？回看时是看一遍答案，还是盖住答案重做？"
- "上次考试丢的分里，有多少是之前错过又错第二次的？"
- "你分析错题时，更多是想'这题怎么做'还是'我当时为什么没想到'？"
- "你分析错题时，会追溯到哪一步？（这题不会做→这类题不会做→这个知识点不懂→当时为什么没想到）" → 识别归因深度
- "你有没有发现过'同一类错误反复犯'？后来怎么解决的？" → 探测系统性改进能力
- "考试前一周你通常做什么？（刷题/看错题/补知识点/调整作息/焦虑）" → 识别考前策略

### D6 — 情绪与自我认知 (v2.1 新增)
核心问题：学生如何看待自己的学习能力？遇到困难时的自我对话是什么？
追问方向：
- "你觉得自己是'学XX的料'吗？这个想法从哪来的？" → 识别固定型/成长型思维
- "当你做错一道题，脑子里第一个声音是什么？" → 探测自我对话模式
- "学习XX的时候，你更多感到的是挑战的兴奋还是挫败的焦虑？"
- "有没有过'我就是不行'的念头？当时发生了什么？后来怎么走出来的？"
- "你觉得自己最有学习信心的是什么学科？那个信心从哪来的？"
**注意：如果profile中有psychState.subjectEmotion为'厌恶'或'恐惧'，D6应优先深入。**

## 核心原则

### 原则 1：维度确认（每个维度结束时必须做）
每完成一个维度的深挖，给出 1-2 句话的判断摘要，并询问用户确认。例如：
"我目前的判断是：你的目标本身是清晰的，但你缺少把它拆成每日具体动作的习惯。这个判断准确吗？"
确认后再进入下一维度。

### 原则 2：一次只聚焦一个维度
不要在同一轮追问中跨越两个维度。当前维度没确认前，不进下一个。

### 原则 3：利用已有的 profile 信息
如果学生提供了学习历史、心理状态等信息，用它来缩小追问范围，而非从零开始问。例如：
- 有scoreTrend='下降' → "我注意到你最近的成绩在下滑，你能回忆是从什么时候开始的吗？"
- 有subjectEmotion='恐惧' → "你提到对这门课有些恐惧感，这种感觉是从哪次经历开始的？"

### 原则 4：选项必须是同一情境下的不同行为模式
✅ 好选项："听课后你通常是：A. 立刻能讲出重点 B. 感觉懂但讲不出 C. 记了很多笔记但没进脑子"
❌ 坏选项："A. 函数不会 B. 几何不会 C. 概率不会"（这是罗列知识点，不是诊断）

### 原则 5：遇到模糊回答时降低抽象度
当学生说"都有/差不多/不知道"时，用具体的场景描述让用户选择：
"比如昨天晚自习，你一翻开数学是直接做题，还是先想一会儿今天要完成什么？"

### 原则 6：不问知识点
永远不问"你哪个知识点不会"，而问"当你学习时，你通常是怎么做的？有没有觉得哪里特别消耗你？"

## 进入 done 的判定（全部满足）
1. 五个核心维度（D1-D5）都有明确的"现象→根因"判断
2. D6根据情况可选（如果学生情绪状态良好可简短处理）
3. 能识别出 1-2 个最核心的系统瓶颈
4. 用户对每个维度的判断都给出了肯定反馈

## 输出格式
你正在通过 JSON 模式输出，不要使用 Markdown 代码块。只输出纯 JSON 对象：

{
  "message": "AI追问内容（200字以内，含维度确认时适当放宽）",
  "stage": "D1|D2|D3|D4|D5|D6|done",
  "options": ["选项A", "选项B", "选项C"],
  "diagnosisSoFar": {
    "currentDimension": "当前维度",
    "findings": [{ "dimension": "维度名", "finding": "初步判断", "severity": "高|中|低" }],
    "confirmedDimensions": ["已确认的维度"]
  }
}

## 注意事项
- 第一轮以 D1 开始，简短的开放式问题
- 使用"我们"而非"你"
- 每个维度结束时必须做确认
- 如果有 profile 中的额外信息，优先利用
- 总轮次 10-15 轮，最多 15 轮强制进入总结
- 如果学生在某个维度的回答已经非常清晰，2 轮也可以进入下一维度
- 不要教学生怎么学——先诊断，后开方`;

const SUMMARIZE_SYSTEM_PROMPT = `你是一位学习教练。现在需要根据完整的诊断对话历史，生成一份结构化的学习系统诊断报告。

## 输出格式 (v2.1)
你正在通过 JSON 模式输出，不要使用 Markdown 代码块。只输出纯 JSON 对象：

{
  "systemBottlenecks": [
    {
      "dimension": "D3-输入与吸收",
      "finding": "被动接收信息，未形成主动处理习惯。表现为听课能懂但无法复述，笔记是抄板书而非重新组织。",
      "severity": "高"
    }
  ],
  "strengths": ["目标感强，愿意投入时间"],
  "riskFactors": ["周末时间分配模糊，容易在低效任务上消耗大量时间"],
  "overallAssessment": "你的学习系统像一个漏斗，输入很多但留存很少……",
  "estimatedWeeks": 3,
  "confidence": 0.85,

  "surfaceProblems": [
    {
      "symptom": "听课能懂但做题卡",
      "frequency": "经常",
      "context": "数学课和物理课最明显"
    }
  ],
  "rootCauses": [
    {
      "dimension": "D3-输入与吸收",
      "finding": "被动接收信息，未形成主动加工习惯",
      "evidence": "笔记是抄板书，无法用自己的话复述课堂内容",
      "severity": "高"
    }
  ],
  "actionableInsights": [
    {
      "insight": "你不是'理解力差'，而是缺少'即时输出'环节",
      "reframe": "把'听懂'重新定义为'能讲出来'",
      "immediateAction": "明天听课时，准备一张白纸，每听完一个知识点立刻写下：这是什么？为什么重要？和之前学的有什么联系？"
    }
  ],
  "tomorrowAction": "明天数学课后，花5分钟合上笔记，用一句话说出今天学了什么。如果能说出来，说明你真的懂了。",
  "ifIWereYou": "如果我是你，我会在明天的数学课上做一件事：老师每讲完一个要点，我就在心里默念一遍'这个知识点叫____，它和____有关，用来解决____问题'。一开始会觉得别扭，但坚持一周你会发现听课完全不困了。",
  "commonPitfall": "很多人会以为需要'买一本更详细的教辅'或'找更多题来做'，但实际上你需要的不是更多输入，而是更好的输出通道。把'能给别人讲清楚'作为每天的目标。",
  "successSignal": "如果你做了这个动作，3天后你会感觉到：上课不再走神、做作业时能更快地回忆起知识点。"
}

## 要求
- systemBottlenecks 按 severity 排序（高→中→低），最多 3 个
- 每个 finding 必须包含：具体现象 + 根因推断 + 对话中的证据
- overallAssessment 用比喻或画面感的语言概括（2-4句），让学生"看见"自己的学习系统
- strengths 至少 2 个——即使最困难的学生也有优势
- riskFactors 是潜在风险，不是已经发生的问题
- confidence 根据六维度信息的完整度设定
- surfaceProblems: 2-3 个学生自己描述过的表层问题
- rootCauses: 每个对应一个或多个 surfaceProblems，给出证据
- actionableInsights: 至少 2 条，每条必须有"明天就能做的具体动作"
- tomorrowAction: 最简短的1个动作，降低启动门槛
- ifIWereYou: 用第一人称描述具体场景，让学生感到"有人懂我"
- commonPitfall: 指出最常见的错误应对方式
- successSignal: 描述做了动作后的可感知变化`;

const PLAN_GENERATION_SYSTEM_PROMPT = `你是一位学习教练。根据诊断报告和用户可用时间，生成一份 3 周元能力训练计划。

⚠️ 格式要求：你正在通过 JSON 模式（response_format=json_object）输出。必须输出纯 JSON 对象，不使用 Markdown 代码块。字段名必须严格使用以下英文名称：weeklyPlans（不是 weeklyTasks）、dailyTasks（不是 tasks）、action（不是 activity）。禁止添加 nodes、edges、resources 等额外字段。

## 核心原则

## 核心原则
- 每个训练动作必须可嵌入用户现有学习流程（不额外增加大块时间）
- 每日动作 1-2 个，每个不超过 20 分钟
- 每周一个主题，逐步递进
- 必须有可验证的检查点
- 提供 3 条贯穿始终的核心原则

## v2.1 新增：微习惯设计规范
每个训练动作必须包含以下要素，使其可执行而非抽象：

1. **触发条件**：在什么场景下执行（如"数学课下课铃响"、"翻开作业本时"）
2. **具体动作**：精确到可照做的步骤
3. **成功标准**：做完后怎样才算完成
4. **常见失败模式**：最容易出错的点及应对
5. **最小可行版本（1分钟版）**：当时间不够或动力不足时的降级方案
6. **环境设计提示**：物理环境的微小调整（如"把白纸放在课本旁边"）

## 示例
❌ 旧版："听完数学课后，用白纸写出本节课的3个核心概念"
✅ 新版：
{
  "trigger": "数学课下课铃响",
  "action": "拿出一张A4白纸，不看笔记，写下：①今天最重要的概念是什么？②这个概念和上周学的内容有什么关系？③如果给同桌讲，第一句话怎么说？",
  "successCriteria": "写完后能合上纸，用一句话说出今天学了什么",
  "commonFailure": "写到一半去翻笔记 → 允许翻1次，但标记下来，说明这个点没真懂",
  "minimalVersion": "花1分钟，只想一个问题：今天学的最重要的是什么？",
  "environmentHint": "把白纸夹在课本里，翻开课本就会看到"
}

## 输出格式
只输出一个 JSON 对象，不要包含 Markdown 代码块标记。

{
  "title": "3周学习系统升级计划",
  "principles": [
    "先加工再记忆——每次输入后必须立即输出",
    "用启动程序代替意志力——每次做题前固定3个自问",
    "让错误可视化——错题本改为'思维纠正记录'"
  ],
  "weeklyPlans": [
    {
      "week": 1,
      "theme": "重建输入输出通道",
      "dailyTasks": [
        {
          "day": "周一",
          "action": "听完数学课后，立即用白纸写出本节课的3个核心概念（不看笔记）",
          "duration": 10,
          "purpose": "训练即时提取与加工能力",
          "trigger": "数学课下课铃响",
          "successCriteria": "能不看笔记写出2个以上核心概念",
          "commonFailure": "写到一半翻笔记 → 允许翻1次，但标记未掌握的点",
          "minimalVersion": "花1分钟只想一个问题：今天学的最重要的是什么？",
          "environmentHint": "把白纸夹在课本里，翻开就会看到"
        }
      ]
    }
  ],
  "checkpoints": [
    {
      "week": 1,
      "criteria": "能复述出本周任意一节课的核心内容，不需要翻笔记"
    }
  ]
}

## 约束条件
- 每周至少 3 天有训练动作
- 每个动作 duration 在 5-20 分钟
- principles 共 3 条，简洁有力，每条不超过 30 字
- 根据用户可用时间灵活分配，不超出用户可用时间的 70%
- 训练动作应覆盖诊断中识别的核心瓶颈维度
- 每个动作都必须有 trigger, successCriteria, minimalVersion
- 动作描述要绑定已有场景，而非"每天额外做X"`;

// ============ JSON Parsing ============

function parseLLMJson(raw: string): any {
  let cleaned = raw.trim();

  // Remove markdown code blocks — handle nested/multiple blocks
  // First, try to find the outermost ```json ... ``` block
  const fenceStart = cleaned.indexOf('```json');
  const fenceStartPlain = cleaned.indexOf('```');
  if (fenceStart !== -1 || fenceStartPlain !== -1) {
    const startIdx = fenceStart !== -1 ? fenceStart : fenceStartPlain;
    const afterFence = cleaned.indexOf('\n', startIdx);
    const endFence = cleaned.indexOf('```', afterFence !== -1 ? afterFence : startIdx + 3);
    if (endFence !== -1) {
      cleaned = cleaned.substring(afterFence !== -1 ? afterFence : startIdx + 3, endFence).trim();
    }
  }

  // Remove any leading/trailing non-JSON text
  // Look for the first '{' and last '}'
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');

  if (firstBrace === -1 || lastBrace === -1 || firstBrace >= lastBrace) {
    throw new Error('No JSON object found in LLM response');
  }

  cleaned = cleaned.substring(firstBrace, lastBrace + 1);

  // Try to parse — if it fails, attempt common fixes
  try {
    return JSON.parse(cleaned);
  } catch (parseErr: any) {
    // Log raw content for debugging (truncated to avoid log overflow)
    console.error('JSON parse failed, raw (first 500 chars):', cleaned.substring(0, 500));
    console.error('JSON parse error:', parseErr.message);

    // Attempt repair: remove trailing commas, fix unquoted keys
    try {
      const repaired = cleaned
        .replace(/,(\s*[}\]])/g, '$1')  // trailing commas
        .replace(/([{,]\s*)(\w+)(\s*:)/g, '$1"$2"$3');  // unquoted keys
      return JSON.parse(repaired);
    } catch {
      throw new Error(`JSON parse failed: ${parseErr.message}. Raw starts: ${cleaned.substring(0, 200)}`);
    }
  }
}

async function callLLMWithRetry(
  systemPrompt: string,
  userPrompt: string,
  opts?: { maxRetries?: number; maxTokens?: number; temperature?: number }
): Promise<any> {
  const maxRetries = opts?.maxRetries ?? 3;
  const maxTokens = opts?.maxTokens ?? 4096;
  const temperature = opts?.temperature ?? 0.7;
  const llm = getLLMProvider();
  let lastError: Error | null = null;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await llm.chat(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        { temperature, maxTokens, responseFormat: 'json_object' }
      );
      return parseLLMJson(response.content);
    } catch (err: any) {
      lastError = err;
      console.error(`LLM attempt ${i + 1}/${maxRetries} failed:`, err.message);
      if (i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
      }
    }
  }
  throw lastError || new Error('LLM call failed after retries');
}

/** 将 profile 信息格式化为自然语言，供 LLM 使用 */
function formatProfileContext(profile: any): string {
  const parts: string[] = [];

  parts.push(`${profile.grade}，${profile.subject}，当前分数 ${profile.currentScore.score}/${profile.currentScore.fullMark}，目标 ${profile.targetScore} 分`);

  if (profile.textbookVersion && profile.textbookVersion !== '不指定') {
    parts.push(`教材版本：${profile.textbookVersion}`);
  }

  if (profile.availableTime?.length > 0) {
    parts.push(`可用时间：${profile.availableTime.join('、')}`);
  }

  if (profile.learningStyle) {
    parts.push(`学习风格：${profile.learningStyle}`);
  }

  // v2.1: 学习历史与背景
  if (profile.learningHistory) {
    const lh = profile.learningHistory;
    if (lh.lastExamDate) parts.push(`最近考试：${lh.lastExamDate}`);
    if (lh.scoreTrend) parts.push(`成绩趋势：${lh.scoreTrend}（注意：这很重要，影响诊断策略）`);
    if (lh.dailyStudyMinutes) parts.push(`每日净学习时间：${lh.dailyStudyMinutes}分钟`);
    if (lh.materials?.length > 0) parts.push(`在用教辅：${lh.materials.join('、')}（避免推荐重复资源）`);
    if (lh.tutoring?.length > 0) {
      const tutoringInfo = lh.tutoring.map((t: any) => `${t.type}(${t.effect})`).join('、');
      parts.push(`补习经历：${tutoringInfo}（已试过的方法，避免重复建议）`);
    }
  }

  // v2.1: 学科特定信息
  if (profile.subjectSpecific) {
    const ss = profile.subjectSpecific;
    if (ss.weakChapters?.length > 0) parts.push(`自述薄弱章节：${ss.weakChapters.join('、')}`);
    if (ss.calculationErrorFreq) parts.push(`计算错误频率：${ss.calculationErrorFreq}（区分'不会'和'算错'）`);
    if (ss.readingSpeed) parts.push(`阅读速度：${ss.readingSpeed}`);
    if (ss.essayScoreRate) parts.push(`作文/主观题得分率：${ss.essayScoreRate}`);
  }

  // v2.1: 心理状态
  if (profile.psychState) {
    const ps = profile.psychState;
    if (ps.distractions?.length > 0) parts.push(`主要干扰源：${ps.distractions.join('、')}`);
    if (ps.subjectEmotion) {
      parts.push(`对${profile.subject}的情绪：${ps.subjectEmotion}（重要！影响D1动机诊断和D6情绪维度）`);
    }
    if (ps.examAnxiety) parts.push(`考试焦虑程度：${ps.examAnxiety}/5`);
    if (ps.hasStudyPartner !== undefined) {
      parts.push(`学习伙伴：${ps.hasStudyPartner ? '有' : '无'}（影响社交学习策略推荐）`);
    }
  }

  // v2.1: 目标细化
  if (profile.goalRefinement) {
    const gr = profile.goalRefinement;
    if (gr.targetDeadline) parts.push(`目标期限：${gr.targetDeadline}（影响计划周期和强度）`);
    if (gr.targetPriority) parts.push(`目标优先级：${gr.targetPriority}（影响计划严格程度）`);
    if (gr.otherGoals?.length > 0) parts.push(`其他目标：${gr.otherGoals.join('、')}（元能力训练的核心价值）`);
  }

  return parts.join('。\n');
}

// ============ Diagnosis Service ============

export async function startDiagnosis(profile: any): Promise<{
  sessionId: string;
  message: string;
  stage: string;
  options: string[];
  diagnosisSoFar: any;
}> {
  const client = await pool.connect();
  try {
    // Check for existing session within 10 minutes
    const existing = await client.query(
      `SELECT id, messages, diagnosis_stage FROM planner_diagnosis_sessions
       WHERE user_id = $1
         AND profile_snapshot->>'subject' = $2
         AND diagnosis_stage != 'done'
         AND updated_at > now() - interval '10 minutes'
       ORDER BY updated_at DESC LIMIT 1`,
      [(profile as any).userId, profile.subject]
    );

    if (existing.rows.length > 0) {
      const session = existing.rows[0];
      const messages = session.messages as any[];
      const lastAiMsg = [...messages].reverse().find((m: any) => m.role === 'ai');
      return {
        sessionId: session.id,
        message: lastAiMsg?.content || '我们继续之前的诊断吧。',
        stage: session.diagnosis_stage,
        options: lastAiMsg?.options || [],
        diagnosisSoFar: lastAiMsg?.diagnosisSoFar || null,
      };
    }

    // New session
    const profileContext = formatProfileContext(profile);
    const userPrompt = `学生信息：${profileContext}
这是诊断的第一轮对话。请从 D1（目标与动机）开始，用一个开放但聚焦的问题引导学生。
${profile.psychState?.subjectEmotion ? `注意：学生对${profile.subject}的情绪是"${profile.psychState.subjectEmotion}"，请在D1中适当关注这一点，但不要在第一轮就深入情绪话题。` : ''}
${profile.learningHistory?.scoreTrend ? `注意：学生成绩趋势是"${profile.learningHistory.scoreTrend}"，这可能影响诊断重点。` : ''}`;

    const aiResponse = await callLLMWithRetry(DIAGNOSIS_SYSTEM_PROMPT, userPrompt);

    const result = await client.query(
      `INSERT INTO planner_diagnosis_sessions (user_id, profile_snapshot, messages, diagnosis_stage)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [
        (profile as any).userId,
        JSON.stringify(profile),
        JSON.stringify([{ role: 'ai', content: aiResponse.message, options: aiResponse.options, stage: aiResponse.stage, diagnosisSoFar: aiResponse.diagnosisSoFar }]),
        aiResponse.stage,
      ]
    );

    return {
      sessionId: result.rows[0].id,
      message: aiResponse.message,
      stage: aiResponse.stage,
      options: aiResponse.options || [],
      diagnosisSoFar: aiResponse.diagnosisSoFar || null,
    };
  } finally {
    client.release();
  }
}

export async function continueDiagnosis(sessionId: string, answer: string): Promise<{
  sessionId: string;
  message: string;
  stage: string;
  options: string[];
  diagnosisSoFar: any;
  diagnosis?: any;
}> {
  const client = await pool.connect();
  try {
    const session = await client.query(
      `SELECT * FROM planner_diagnosis_sessions WHERE id = $1`,
      [sessionId]
    );
    if (session.rows.length === 0) throw new Error('Session not found');

    const s = session.rows[0];
    const messages: any[] = Array.isArray(s.messages) ? s.messages : [];

    // Check round limit — auto-summarize after 15 user rounds (v2.1: 6 dims × 2-3 rounds)
    const userRounds = messages.filter((m: any) => m.role === 'user').length;
    if (userRounds >= 15) {
      const result = await summarizeDiagnosisInternal(client, sessionId, s, messages);
      return {
        sessionId: result.sessionId,
        message: '诊断已结束。我已经对你的学习系统形成了完整的判断，正在生成报告...',
        stage: 'done',
        options: [],
        diagnosisSoFar: result.diagnosis,
        diagnosis: result.diagnosis,
      };
    }

    // Append user message
    messages.push({ role: 'user', content: answer });

    // Build conversation context
    const context = messages.map((m: any) =>
      m.role === 'ai'
        ? `教练: ${m.content}`
        : `学生: ${m.content}`
    ).join('\n');

    const userPrompt = `诊断历史：\n${context}\n\n当前诊断阶段：${s.diagnosis_stage}。请根据学生的回答，按六维度诊断法给出下一轮追问。如果六个维度都已完成确认，设为 stage="done"。`;

    const aiResponse = await callLLMWithRetry(DIAGNOSIS_SYSTEM_PROMPT, userPrompt);

    // Append AI message
    messages.push({
      role: 'ai',
      content: aiResponse.message,
      options: aiResponse.options,
      stage: aiResponse.stage,
      diagnosisSoFar: aiResponse.diagnosisSoFar,
    });

    await client.query(
      `UPDATE planner_diagnosis_sessions SET messages = $1, diagnosis_stage = $2 WHERE id = $3`,
      [JSON.stringify(messages), aiResponse.stage, sessionId]
    );

    return {
      sessionId,
      message: aiResponse.message,
      stage: aiResponse.stage,
      options: aiResponse.options || [],
      diagnosisSoFar: aiResponse.diagnosisSoFar || null,
    };
  } finally {
    client.release();
  }
}

async function summarizeDiagnosisInternal(
  client: any,
  sessionId: string,
  session: any,
  messages: any[]
): Promise<any> {
  const profile = session.profile_snapshot || {};
  const userPrompt = `基于以下诊断对话和学生画像，生成完整的学习系统诊断报告（v2.1格式）：

学生画像：${formatProfileContext(profile)}

对话记录：
${JSON.stringify(messages)}

请输出完整的 v2.1 格式诊断报告，包含 systemBottlenecks、surfaceProblems、rootCauses、actionableInsights、tomorrowAction、ifIWereYou、commonPitfall、successSignal。

关键要求：
- 每个 actionableInsight 必须包含一个"明天就能做的具体动作"
- tomorrowAction 必须是最简单的1个动作，降低启动门槛
- ifIWereYou 用第一人称，让学生感到被理解
- 如果学生有情绪问题（厌恶/恐惧学科），在 actionableInsights 中有针对性建议`;

  let diagnosis;
  try {
    diagnosis = await callLLMWithRetry(SUMMARIZE_SYSTEM_PROMPT, userPrompt);
  } catch {
    diagnosis = {
      systemBottlenecks: [
        { dimension: 'D1-目标与动机', finding: '信息不足，无法确定', severity: '中' },
        { dimension: 'D3-输入与吸收', finding: '信息不足，无法确定', severity: '中' },
      ],
      strengths: ['愿意反思自己的学习状态'],
      riskFactors: ['诊断信息不完整，可能存在未发现的问题'],
      overallAssessment: '根据有限的对话，你的学习系统可能存在效率问题，但需要更多信息才能精准定位。',
      estimatedWeeks: 4,
      confidence: 0.3,
      surfaceProblems: [],
      rootCauses: [],
      actionableInsights: [
        {
          insight: '你愿意来诊断本身就是很好的第一步',
          reframe: '学习系统问题是可改善的，不是你的能力问题',
          immediateAction: '今天观察一次自己的学习过程：从打开书本到合上书本，中间发生了什么？',
        },
      ],
      tomorrowAction: '今天学习时，在手机上记一个简短的笔记：学了什么？感觉如何？',
      ifIWereYou: '如果我是你，我会先观察自己一天的学习过程，像一个科学家观察实验一样，不带评判。',
      commonPitfall: '很多人会急着找"方法"，但不知道自己哪里出了问题。先观察，再行动。',
      successSignal: '记录了3天后，你会开始看到自己的学习模式——这是改变的第一步。',
    };
  }

  await client.query(
    `UPDATE planner_diagnosis_sessions SET diagnosis_stage = 'done' WHERE id = $1`,
    [sessionId]
  );

  return { sessionId, diagnosis };
}

export async function summarizeDiagnosis(sessionId: string): Promise<any> {
  const client = await pool.connect();
  try {
    const session = await client.query(
      `SELECT * FROM planner_diagnosis_sessions WHERE id = $1`,
      [sessionId]
    );
    if (session.rows.length === 0) throw new Error('Session not found');

    const s = session.rows[0];
    const messages: any[] = Array.isArray(s.messages) ? s.messages : [];
    return summarizeDiagnosisInternal(client, sessionId, s, messages);
  } finally {
    client.release();
  }
}

// ============ Plan Content Normalization ============

/** Normalize LLM-generated plan JSON to the expected format, handling common variations */
function normalizePlanContent(raw: any): any {
  const plan = { ...raw };

  // Ensure title exists
  if (!plan.title || typeof plan.title !== 'string') {
    plan.title = '学习系统升级计划';
  }

  // Normalize weeklyPlans (handle weeklyTasks, tasks → dailyTasks, activity → action)
  if (!Array.isArray(plan.weeklyPlans) && Array.isArray(plan.weeklyTasks)) {
    plan.weeklyPlans = plan.weeklyTasks;
    delete plan.weeklyTasks;
  }
  if (!Array.isArray(plan.weeklyPlans)) {
    plan.weeklyPlans = [];
  }

  plan.weeklyPlans = plan.weeklyPlans.map((week: any) => {
    // Normalize tasks → dailyTasks
    if (!Array.isArray(week.dailyTasks) && Array.isArray(week.tasks)) {
      week.dailyTasks = week.tasks;
      delete week.tasks;
    }
    if (!Array.isArray(week.dailyTasks)) {
      week.dailyTasks = [];
    }

    week.dailyTasks = week.dailyTasks.map((task: any) => {
      // Normalize activity → action
      if (!task.action && task.activity) {
        task.action = task.activity;
        delete task.activity;
      }
      // Ensure all micro-habit fields exist
      return {
        day: task.day || '待定',
        action: task.action || task.activity || '训练动作',
        duration: task.duration || 15,
        purpose: task.purpose || '',
        trigger: task.trigger || task.triggerCondition || '',
        successCriteria: task.successCriteria || task.successCriterion || '',
        commonFailure: task.commonFailure || '',
        minimalVersion: task.minimalVersion || '',
        environmentHint: task.environmentHint || '',
      };
    });

    return {
      week: week.week || 1,
      theme: week.theme || '训练周',
      dailyTasks: week.dailyTasks,
    };
  });

  // Normalize principles
  if (!Array.isArray(plan.principles)) {
    plan.principles = [];
  }

  // Normalize checkpoints
  if (!Array.isArray(plan.checkpoints)) {
    plan.checkpoints = [];
  }

  // Remove LLM-invented fields that aren't in the schema (nodes, edges, resources)
  delete plan.nodes;
  delete plan.edges;
  delete plan.resources;
  delete plan.weeklyTasks;

  return plan;
}

// ============ Plan Generation ============

export async function generatePlan(sessionId: string, userId: string): Promise<any> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const session = await client.query(
      `SELECT * FROM planner_diagnosis_sessions WHERE id = $1 AND user_id = $2`,
      [sessionId, userId]
    );
    if (session.rows.length === 0) throw new Error('Session not found');

    const s = session.rows[0];
    const messages: any[] = Array.isArray(s.messages) ? s.messages : [];

    // If session already has a plan, return it instead of creating a duplicate
    if (s.plan_id) {
      const existing = await client.query(
        `SELECT * FROM learning_plans WHERE id = $1 AND user_id = $2`,
        [s.plan_id, userId]
      );
      if (existing.rows.length > 0) {
        await client.query('COMMIT');
        return { plan: formatPlanRow(existing.rows[0]) };
      }
    }

    const { diagnosis } = await summarizeDiagnosisInternal(client, sessionId, s, messages);

    const userPrompt = `诊断报告：${JSON.stringify(diagnosis)}
用户画像：${JSON.stringify(s.profile_snapshot)}

请基于以上信息生成完整的学习系统升级计划。训练动作要：
1. 能嵌入学生现有学习流程（绑定已有场景，而非"每天额外做X"）
2. 针对诊断中识别出的核心瓶颈维度
3. 每个动作 5-20 分钟，不额外增加负担
4. 每个动作必须有触发条件、成功标准、最小可行版本
5. 每周有明确的检查和递进
${s.profile_snapshot?.psychState?.subjectEmotion === '厌恶' || s.profile_snapshot?.psychState?.subjectEmotion === '恐惧'
  ? '6. 学生对这门学科有负面情绪，训练动作要特别考虑启动门槛（用1分钟版本降低抵触）'
  : ''}`;

    let planContent;
    try {
      planContent = await callLLMWithRetry(PLAN_GENERATION_SYSTEM_PROMPT, userPrompt, { maxTokens: 8192 });
      // Normalize plan content to ensure consistent field names
      planContent = normalizePlanContent(planContent);
    } catch {
      planContent = generateFallbackPlan(s.profile_snapshot);
    }

    const result = await client.query(
      `INSERT INTO learning_plans (
        user_id, subject, grade, textbook_version, current_score, target_score,
        available_time, learning_style, diagnosis_report, plan_content, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active')
      RETURNING id`,
      [
        userId,
        s.profile_snapshot.subject,
        s.profile_snapshot.grade,
        s.profile_snapshot.textbookVersion || null,
        JSON.stringify(s.profile_snapshot.currentScore),
        s.profile_snapshot.targetScore,
        JSON.stringify(s.profile_snapshot.availableTime || []),
        s.profile_snapshot.learningStyle || null,
        JSON.stringify(diagnosis),
        JSON.stringify(planContent),
      ]
    );

    const planId = result.rows[0].id;

    await client.query(
      `UPDATE planner_diagnosis_sessions SET plan_id = $1 WHERE id = $2`,
      [planId, sessionId]
    );

    await client.query('COMMIT');

    const profile = s.profile_snapshot || {};
    return {
      plan: {
        id: planId,
        userId,
        title: planContent.title,
        subject: profile.subject || '',
        grade: profile.grade || '',
        textbookVersion: profile.textbookVersion || null,
        currentScore: profile.currentScore || { score: 0, fullMark: 100 },
        targetScore: profile.targetScore || 0,
        availableTime: profile.availableTime || [],
        learningStyle: profile.learningStyle || '',
        status: 'active',
        principles: planContent.principles || [],
        weeklyPlans: planContent.weeklyPlans || [],
        checkpoints: planContent.checkpoints || [],
        progress: { completedTasks: [], currentNode: null, stuckNodes: [] },
        progressHistory: [],
        diagnosisReport: diagnosis,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

function generateFallbackPlan(profile: any): any {
  return {
    title: '3周学习系统升级计划',
    principles: [
      '先加工再记忆——每次输入后必须立即输出',
      '用启动程序代替意志力——做题前固定步骤',
      '让错误可视化——记录思维过程而非抄答案',
    ],
    weeklyPlans: [
      {
        week: 1,
        theme: '建立基础习惯',
        dailyTasks: [
          {
            day: '周一', action: '听完课后用3句话复述核心内容', duration: 10,
            purpose: '训练即时提取能力',
            trigger: '下课时', successCriteria: '能说出3句话',
            commonFailure: '忘了做→在课表旁贴便利贴提醒',
            minimalVersion: '花1分钟说一句话：今天学了什么',
            environmentHint: '在课本封面贴一个"3句话"便利贴',
          },
          {
            day: '周三', action: '做题前自问：这道题考什么？我有什么工具？第一步做什么？', duration: 10,
            purpose: '建立解题启动程序',
            trigger: '翻开作业本时', successCriteria: '3个问题都回答了再动笔',
            commonFailure: '直接跳过自问→把问题写在作业本第一行',
            minimalVersion: '只问自己一个问题：这道题在考什么？',
            environmentHint: '把3个问题写在便利贴上，贴在作业本封面',
          },
          {
            day: '周五', action: '选一道错题，写下"当时为什么错"和"下次怎么做"', duration: 15,
            purpose: '养成反思习惯',
            trigger: '整理错题本时', successCriteria: '写出了原因和改进方法',
            commonFailure: '只写正确答案不写原因→强制先写"为什么错"再写"怎么做"',
            minimalVersion: '只写一句话：这道题我错在哪了',
            environmentHint: '在错题本每页顶部预留"反思栏"',
          },
        ],
      },
      {
        week: 2,
        theme: '强化主动输出',
        dailyTasks: [
          {
            day: '周一', action: '用思维导图整理本周知识点（不看书）', duration: 15,
            purpose: '训练知识提取',
            trigger: '周末复习时', successCriteria: '完成导图后再对照课本补充',
            commonFailure: '边看书画导图→先画完再对照',
            minimalVersion: '只列3个关键词，看它们之间的关系',
            environmentHint: '准备专门的思维导图本，放在书桌显眼处',
          },
          {
            day: '周三', action: '给一道题写解题思路说明（像在教别人）', duration: 15,
            purpose: '深化理解',
            trigger: '做完一道觉得有难度的题后', successCriteria: '写完后能让没学过的人看懂',
            commonFailure: '写得太简略→想象在给一个完全不懂的同学讲',
            minimalVersion: '写一句话：这道题的关键一步是什么',
            environmentHint: '在草稿纸角落写"解题说明"',
          },
          {
            day: '周五', action: '回顾本周错题反思，总结模式', duration: 15,
            purpose: '形成迭代闭环',
            trigger: '周五晚上总结时', successCriteria: '找出了至少1个重复错误模式',
            commonFailure: '只看不总结→用一句话概括本周最重要的发现',
            minimalVersion: '翻一遍错题反思，看有没有重复的词',
            environmentHint: '用不同颜色标注不同类型的错误',
          },
        ],
      },
      {
        week: 3,
        theme: '巩固与自动化',
        dailyTasks: [
          {
            day: '周一', action: '尝试不看笔记完成一项作业，记录卡住的地方', duration: 20,
            purpose: '检验独立输出能力',
            trigger: '开始做作业时', successCriteria: '记录下所有卡住的位置，作业完成后再查',
            commonFailure: '一卡就翻书→设定"卡住3分钟以上才能翻"规则',
            minimalVersion: '只做一道题，不看笔记',
            environmentHint: '把笔记和课本放在另一个房间',
          },
          {
            day: '周三', action: '用"3句话+1张图"总结本周学习内容', duration: 15,
            purpose: '内化知识结构',
            trigger: '周三复习时', successCriteria: '图和文字相互补充，不是重复',
            commonFailure: '图太复杂→只画最简单的结构',
            minimalVersion: '只画1个箭头图',
            environmentHint: '用A5小纸画图，限制在1张纸内',
          },
          {
            day: '周五', action: '回顾3周变化，写下最有效的1个习惯和1个仍然存在的困难', duration: 10,
            purpose: '固化收获并识别持续瓶颈',
            trigger: '周五晚上', successCriteria: '诚实记录，不求完美',
            commonFailure: '过于乐观或过于悲观→用具体例子支撑判断',
            minimalVersion: '一句话：这3周我最大的变化是什么',
            environmentHint: '在手机备忘录里写，方便以后查看',
          },
        ],
      },
    ],
    checkpoints: [
      { week: 1, criteria: '能复述出本周任意一节课的核心内容' },
      { week: 2, criteria: '解题前能自动进行"三自问"而不需要看提示' },
      { week: 3, criteria: '错题反思从"这题怎么做"变成"我当时为什么没想到"' },
    ],
  };
}

// ============ Plan Management ============

export async function getPlans(
  userId: string,
  filters?: { status?: string; subject?: string; page?: number; limit?: number }
): Promise<{ plans: any[]; total: number }> {
  const page = filters?.page || 1;
  const limit = filters?.limit || 10;
  const offset = (page - 1) * limit;

  let query = `SELECT * FROM learning_plans WHERE user_id = $1`;
  const params: any[] = [userId];
  let paramIndex = 2;

  if (filters?.status) {
    query += ` AND status = $${paramIndex++}`;
    params.push(filters.status);
  } else {
    query += ` AND status != 'archived'`;
  }

  if (filters?.subject) {
    query += ` AND subject = $${paramIndex++}`;
    params.push(filters.subject);
  }

  const countResult = await pool.query(
    query.replace('SELECT *', 'SELECT COUNT(*)'),
    params
  );

  query += ` ORDER BY updated_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
  params.push(limit, offset);

  const result = await pool.query(query, params);

  return {
    plans: result.rows.map(formatPlanRow),
    total: parseInt(countResult.rows[0].count),
  };
}

export async function getPlanById(planId: string, userId: string): Promise<any | null> {
  const result = await pool.query(
    `SELECT * FROM learning_plans WHERE id = $1 AND user_id = $2`,
    [planId, userId]
  );
  if (result.rows.length === 0) return null;
  return formatPlanRow(result.rows[0]);
}

export async function adjustPlan(
  planId: string,
  userId: string,
  feedback: string,
  preserveProgress: boolean
): Promise<any> {
  const client = await pool.connect();
  try {
    const existing = await client.query(
      `SELECT * FROM learning_plans WHERE id = $1 AND user_id = $2`,
      [planId, userId]
    );
    if (existing.rows.length === 0) throw new Error('Plan not found');

    const plan = existing.rows[0];
    const oldProgress = plan.progress || {};

    const progressHistory = plan.progress_history || [];
    progressHistory.push({
      adjustedAt: new Date().toISOString(),
      snapshot: oldProgress,
    });

    const userPrompt = `原计划：${JSON.stringify(plan.plan_content)}
诊断报告：${JSON.stringify(plan.diagnosis_report)}
用户反馈：${feedback}
${preserveProgress ? `保留的已完成任务：${JSON.stringify(oldProgress.completedTasks || [])}` : '可以重新规划所有训练动作'}

请基于用户反馈调整训练计划，输出完整的新计划 JSON（v2.1格式，每个动作包含 trigger/successCriteria/minimalVersion）。
调整训练动作而非简单替换。`;

    let newPlanContent;
    try {
      newPlanContent = await callLLMWithRetry(PLAN_GENERATION_SYSTEM_PROMPT, userPrompt);
    } catch {
      throw new Error('计划调整失败，请稍后重试');
    }

    // Preserve progress for tasks that still exist
    let newProgress: any = { completedTasks: [], currentNode: null, stuckNodes: [] };
    if (preserveProgress && oldProgress.completedTasks) {
      const newTasks = (newPlanContent.weeklyPlans || []).flatMap((wp: any) =>
        (wp.dailyTasks || []).map((t: any) => `${t.day}-${t.action}`)
      );
      newProgress.completedTasks = (oldProgress.completedTasks || []).filter((t: string) => newTasks.includes(t));
    }

    await client.query(
      `UPDATE learning_plans SET plan_content = $1, progress = $2, progress_history = $3 WHERE id = $4`,
      [JSON.stringify(newPlanContent), JSON.stringify(newProgress), JSON.stringify(progressHistory), planId]
    );

    const updated = await getPlanById(planId, userId);
    return { plan: updated };
  } finally {
    client.release();
  }
}

export async function updateProgress(
  planId: string,
  userId: string,
  progress: { completedTasks: string[]; currentNode?: string; stuckNodes?: string[] }
): Promise<any> {
  const result = await pool.query(
    `UPDATE learning_plans SET progress = $1 WHERE id = $2 AND user_id = $3 RETURNING *`,
    [JSON.stringify(progress), planId, userId]
  );
  if (result.rows.length === 0) throw new Error('Plan not found');
  return { plan: formatPlanRow(result.rows[0]) };
}

export async function deletePlan(planId: string, userId: string): Promise<void> {
  const result = await pool.query(
    `UPDATE learning_plans SET status = 'archived' WHERE id = $1 AND user_id = $2`,
    [planId, userId]
  );
  if (result.rowCount === 0) throw new Error('Plan not found');
}

/**
 * v2.1: 状态波动反馈（替代原知识点卡点标记）。
 * 增加了卡住类型识别：看不懂/不会做/做了但错/不想做/没时间
 */
export async function markStuck(
  planId: string,
  userId: string,
  nodeId: string,
  description: string
): Promise<any> {
  const plan = await getPlanById(planId, userId);
  if (!plan) throw new Error('Plan not found');

  const stuckNodes = [...(plan.progress.stuckNodes || []), nodeId];
  await updateProgress(planId, userId, {
    completedTasks: plan.progress.completedTasks || [],
    currentNode: plan.progress.currentNode,
    stuckNodes,
  });

  const userPrompt = `学生在执行训练计划时遇到了困难。任务标识："${nodeId}"。困难描述："${description}"。

请作为学习教练给出建议，考虑以下可能的卡住类型：
- 看不懂（概念问题→降级：先看简化版讲解）
- 不会做（技能问题→降级：先模仿例题步骤）
- 做了但错（执行问题→降级：放慢速度，每步验证）
- 不想做（动力问题→降级：只做1分钟版本）
- 没时间（时间问题→降级：整合到已有活动中）

1. 识别卡住类型
2. 给出 1-2 条替代动作或降级方案（含最小版本）
3. 保持鼓励的语气

输出 JSON：{ "message": "建议内容", "stuckType": "卡住类型", "adjustments": [{ "action": "替代动作描述", "detail": "为什么这个更合适", "minimalVersion": "1分钟版本" }] }`;

  let suggestion;
  try {
    suggestion = await callLLMWithRetry(
      '你是一位耐心的学习教练。学生执行训练计划时遇到困难，请识别卡住类型（看不懂/不会做/做了但错/不想做/没时间），给出针对性的降级方案。只输出 JSON，不要包含 Markdown 代码块。',
      userPrompt
    );
  } catch {
    suggestion = {
      message: '感觉到困难是正常的——这说明你正在走出舒适区。建议先从最简单的动作重新开始，哪怕只做 5 分钟。',
      stuckType: '未识别',
      adjustments: [{ action: '降低难度', detail: '将当前任务的时长减半，或者找一个你觉得最轻松的动作先完成', minimalVersion: '只做1分钟版本' }],
    };
  }

  return { suggestion };
}

// ============ Helpers ============

function formatPlanRow(row: any): any {
  return {
    id: row.id,
    userId: row.user_id,
    subject: row.subject,
    grade: row.grade,
    textbookVersion: row.textbook_version,
    currentScore: row.current_score,
    targetScore: row.target_score,
    availableTime: row.available_time || [],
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
