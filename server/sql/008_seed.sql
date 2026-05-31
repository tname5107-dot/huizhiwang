-- Seed admin user (password: sweetfishshuaige)
INSERT INTO users (username, password_hash, bio, role)
VALUES ('sweetfish', '$2a$10$n7g/x5Kvhdhe8JdkYPqwo.Dyl3De7kNNO1PqqFWu9ppO806sDxY9a', '系统管理员', 'admin')
ON CONFLICT (username) DO NOTHING;

-- Seed common Chinese sensitive keywords
INSERT INTO keywords (word, severity, category) VALUES
  ('赌博', 'forbid', '违法'),
  ('色情', 'forbid', '色情'),
  ('毒品', 'forbid', '违法'),
  ('枪支', 'forbid', '违法'),
  ('假证', 'forbid', '违法'),
  ('代考', 'forbid', '违法'),
  ('作弊', 'forbid', '教育违规'),
  ('卖答案', 'forbid', '教育违规'),
  ('传销', 'forbid', '违法'),
  ('诈骗', 'forbid', '违法'),
  ('高利贷', 'forbid', '违法'),
  ('裸贷', 'forbid', '违法'),
  ('网赌', 'forbid', '违法'),
  ('嫖娼', 'forbid', '色情'),
  ('卖淫', 'forbid', '色情'),
  ('裸聊', 'forbid', '色情'),
  ('广告推广', 'suspect', '广告'),
  ('加微信', 'suspect', '广告'),
  ('免费领取', 'suspect', '广告'),
  ('点击链接', 'suspect', '广告'),
  ('赚钱', 'suspect', '广告'),
  ('兼职', 'suspect', '广告'),
  ('刷单', 'suspect', '广告'),
  ('政治', 'suspect', '涉政'),
  ('敏感', 'suspect', '涉政'),
  ('翻墙', 'suspect', '网络'),
  ('VPN', 'suspect', '网络')
ON CONFLICT (word) DO NOTHING;

-- Seed forbidden items
INSERT INTO forbidden_items (name, description, match_type, match_value) VALUES
  ('手机号匹配', '匹配中国大陆手机号', 'regex', '1[3-9]\d{9}'),
  ('QQ号匹配', '匹配QQ号码', 'regex', '[1-9]\d{4,10}'),
  ('微信号匹配', '匹配微信号', 'regex', '[a-zA-Z][-_a-zA-Z0-9]{5,19}'),
  ('URL链接', '匹配URL链接', 'regex', 'https?://[^\s]+'),
  ('纯广告内容', '全篇只有联系方式', 'phrase', '联系方式')
ON CONFLICT DO NOTHING;
