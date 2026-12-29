-- 039_question_bank: 化学题库地基（知识点树 + 题目 + 作答链路）
-- 题目不塞进 contents.extra：题型 / 知识点 / 年份是高频查询维度，独立成表才好建索引与统计

-- ── 知识点树 ────────────────────────────────────────────────
-- code 采用「教材批号-章-序号」：JR9-C3-02（初中人教版第九章第 3 章第 2 个知识点）
CREATE TABLE IF NOT EXISTS knowledge_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  stage TEXT NOT NULL CHECK (stage IN ('junior', 'senior', 'college')),
  textbook TEXT,
  parent_id UUID REFERENCES knowledge_points(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT,
  difficulty SMALLINT NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 5),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kp_stage ON knowledge_points(stage);
CREATE INDEX IF NOT EXISTS idx_kp_parent ON knowledge_points(parent_id);
CREATE INDEX IF NOT EXISTS idx_kp_textbook ON knowledge_points(textbook);

-- ── 题目 ────────────────────────────────────────────────────
-- stem / analysis 为 Markdown + $...$ 混排（$...$ 内用 \ce{} 写化学式）
-- options: [{key: "A", content: "..."}]；answer: 单选 {value:"A"} / 多选 {value:["A","C"]} /
--          填空与计算 {blanks:[...]} / 判断 {value:true} / 结构式 {value:"SMILES"}
-- media: {smiles:["CCO"], images:["/uploads/x.png"]}
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN (
    'single', 'multi', 'fill', 'judge', 'calc', 'structure', 'mechanism', 'experiment'
  )),
  stem TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  answer JSONB NOT NULL DEFAULT '{}'::jsonb,
  media JSONB NOT NULL DEFAULT '{}'::jsonb,
  analysis TEXT,
  difficulty SMALLINT NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 5),
  source TEXT,
  exam_year SMALLINT,
  generator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
CREATE INDEX IF NOT EXISTS idx_questions_type ON questions(type);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_exam_year ON questions(exam_year);
CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source);
CREATE INDEX IF NOT EXISTS idx_questions_generator ON questions(generator_id);
CREATE INDEX IF NOT EXISTS idx_questions_pick ON questions(status, type, difficulty);

-- ── 题目 ↔ 知识点 ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS question_kps (
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  knowledge_point_id UUID NOT NULL REFERENCES knowledge_points(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (question_id, knowledge_point_id)
);

CREATE INDEX IF NOT EXISTS idx_question_kps_kp ON question_kps(knowledge_point_id);

-- ── 一次练习 / 测验会话 ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'practice' CHECK (mode IN ('practice', 'exam', 'review', 'wrong_book')),
  stage TEXT CHECK (stage IN ('junior', 'senior', 'college')),
  total_count INTEGER NOT NULL DEFAULT 0,
  answered_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  score NUMERIC(5, 2),
  duration_sec INTEGER,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_attempts_user ON attempts(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_mode ON attempts(mode);

-- ── 单题作答 ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attempt_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_answer JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_correct BOOLEAN,
  score NUMERIC(5, 2),
  duration_sec INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_attempt_answers_question ON attempt_answers(question_id);

-- ── 错题本 ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS wrong_book (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  wrong_count INTEGER NOT NULL DEFAULT 1,
  last_wrong_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_answer JSONB,
  note TEXT,
  mastered BOOLEAN NOT NULL DEFAULT FALSE,
  mastered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_wrong_book_user ON wrong_book(user_id, mastered);

-- ── 知识点掌握度 ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS kp_mastery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  knowledge_point_id UUID NOT NULL REFERENCES knowledge_points(id) ON DELETE CASCADE,
  mastery NUMERIC(4, 3) NOT NULL DEFAULT 0 CHECK (mastery >= 0 AND mastery <= 1),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  last_practiced_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, knowledge_point_id)
);

CREATE INDEX IF NOT EXISTS idx_kp_mastery_user ON kp_mastery(user_id);
