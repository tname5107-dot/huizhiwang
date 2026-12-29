-- 043_analytics: 站点访问埋点（访客/浏览/来源渠道），供管理后台数据看板使用
-- 只记录页面级浏览，不采集正文/输入内容；匿名访客用前端生成的 UUID（cookie hz_vid）

CREATE TABLE IF NOT EXISTS page_views (
  id BIGSERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  session_id TEXT,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  path TEXT NOT NULL,
  referrer_host TEXT,
  utm_source TEXT,
  device TEXT CHECK (device IN ('mobile', 'tablet', 'desktop', 'other')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pv_created ON page_views(created_at);
CREATE INDEX IF NOT EXISTS idx_pv_visitor ON page_views(visitor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pv_path ON page_views(path);
CREATE INDEX IF NOT EXISTS idx_pv_source ON page_views(utm_source);
