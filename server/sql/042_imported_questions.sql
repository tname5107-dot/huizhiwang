-- 042_imported_questions: 从 user 提供的练习资料中筛选题干、选项、答案均完整的高中化学题导入
-- 仅收录无公式/图片缺失的客观题；解析按化学原理重写，幂等可重复执行

INSERT INTO questions (id, type, stem, options, answer, media, analysis, difficulty, source, status)
VALUES
('f1000000-0000-4000-8000-000000000001', 'single',
 '下列实验与物质微粒大小无直接关系的是（　）',
 '[{"key":"A","content":"过滤"},{"key":"B","content":"渗析"},{"key":"C","content":"萃取"},{"key":"D","content":"丁达尔效应"}]'::jsonb,
 '{"value":"C"}'::jsonb, '{}'::jsonb,
 '过滤、渗析分别利用微粒能否透过滤纸或半透膜，丁达尔效应源于胶体粒子对光的散射，三者都与微粒大小有关。萃取利用溶质在两种互不相溶溶剂中的溶解度差异，与微粒大小无直接关系，C 正确。',
 1, '人教版高一化学必修一 2.1 物质的分类 同步练习', 'published'),

('f1000000-0000-4000-8000-000000000002', 'single',
 '下列各组物质或概念中，在物质分类里，前者不从属于后者的一组是（　）',
 '[{"key":"A","content":"空气，分散系"},{"key":"B","content":"电解质，化合物"},{"key":"C","content":"酸，化合物"},{"key":"D","content":"金属，氧化物"}]'::jsonb,
 '{"value":"D"}'::jsonb, '{}'::jsonb,
 '空气是气溶胶，属于分散系；电解质与酸都属于化合物，前三组均为从属关系。金属是单质，氧化物是由两种元素组成且含氧的化合物，单质不从属于氧化物，D 符合题意。',
 1, '人教版高一化学必修一 2.1 物质的分类 同步练习', 'published'),

('f1000000-0000-4000-8000-000000000003', 'single',
 '科学家用 DNA 制造出了一种臂长只有 7 nm 的纳米级镊子，以便能够钳起分子或原子并对它们随意组合。下列分散系中的分散质粒子直径与纳米级镊子具有相同数量级的是（　）',
 '[{"key":"A","content":"溶液"},{"key":"B","content":"悬浊液"},{"key":"C","content":"乳浊液"},{"key":"D","content":"胶体"}]'::jsonb,
 '{"value":"D"}'::jsonb, '{}'::jsonb,
 '胶体分散质粒子直径为 1～100 nm，与 7 nm 同一数量级；溶液中分散质粒子直径小于 1 nm，浊液大于 100 nm。D 正确。',
 1, '人教版高一化学必修一 2.1 物质的分类 同步练习', 'published'),

('f1000000-0000-4000-8000-000000000004', 'single',
 '将下列各组物质，按单质、氧化物、酸、碱、盐分类顺序排列正确的是（　）',
 '[{"key":"A","content":"银、二氧化硫、硫酸、纯碱、食盐"},{"key":"B","content":"氢气、干冰、硝酸、烧碱、硝酸钾"},{"key":"C","content":"碘酒、冰、硫酸氢钠、烧碱、碳酸钙"},{"key":"D","content":"铜、氧化铜、醋酸、石灰水、碳酸氢钠"}]'::jsonb,
 '{"value":"B"}'::jsonb, '{}'::jsonb,
 'A 中纯碱 $\ce{Na2CO3}$ 是盐不是碱；C 中碘酒是混合物不是单质；D 中石灰水是 $\ce{Ca(OH)2}$ 的溶液，属于混合物而不是碱。B 依次为单质 $\ce{H2}$、氧化物 $\ce{CO2}$、酸 $\ce{HNO3}$、碱 $\ce{NaOH}$、盐 $\ce{KNO3}$，正确。',
 1, '人教版高一化学必修一 2.1 物质的分类 同步练习', 'published'),

('f1000000-0000-4000-8000-000000000005', 'single',
 '有人设想将碳酸钙通过特殊加工变为纳米碳酸钙（粒子直径达到纳米级），这将引起建筑材料性能发生巨大变化。下列关于纳米碳酸钙的推测正确的是（　）',
 '[{"key":"A","content":"纳米碳酸钙是与胶体相似的分散系"},{"key":"B","content":"纳米碳酸钙分散到水中所得分散系可能会产生丁达尔效应"},{"key":"C","content":"纳米碳酸钙的化学性质与碳酸钙完全不同"},{"key":"D","content":"纳米碳酸钙粒子不能透过滤纸"}]'::jsonb,
 '{"value":"B"}'::jsonb, '{}'::jsonb,
 '纳米碳酸钙本身是纯净物，不是分散系，A 错；分散到水中若粒子直径落在 1～100 nm 则形成胶体，可产生丁达尔效应，B 对；粒径变化不改变物质化学性质，C 错；胶体粒子能透过滤纸，D 错。',
 2, '人教版高一化学必修一 2.1 物质的分类 同步练习', 'published'),

('f1000000-0000-4000-8000-000000000006', 'single',
 '宋代《洗冤集录》中有「银针验毒」的记载，其原理是 $\ce{4Ag + 2H2S + O2 -> 2Ag2S + 2H2O}$。下列关于该反应的说法正确的是（　）',
 '[{"key":"A","content":"$\\ce{Ag}$ 是还原剂"},{"key":"B","content":"$\\ce{O2}$ 被氧化"},{"key":"C","content":"$\\ce{H2S}$ 发生氧化反应，作还原剂"},{"key":"D","content":"$\\ce{Ag2S}$ 是还原产物"}]'::jsonb,
 '{"value":"A"}'::jsonb, '{}'::jsonb,
 '$\ce{Ag}$ 由 0 价升至 +1 价，失电子被氧化，作还原剂，A 正确。$\ce{O2}$ 中氧由 0 价降至 −2 价，被还原，B 错。$\ce{H2S}$ 中 H、S 化合价均未改变，C 错。$\ce{Ag2S}$ 是氧化产物，D 错。',
 2, '人教版（2019）高中化学必修一第一章第三节氧化还原反应专题练习', 'published'),

('f1000000-0000-4000-8000-000000000007', 'single',
 '类推法在化学学习中经常采用，下列类推的结论正确的是（　）',
 '[{"key":"A","content":"由 $\\ce{Cl2 + 2KBr -> 2KCl + Br2}$，所以 $\\ce{F2}$ 也能与 $\\ce{KBr}$ 溶液反应置换出 $\\ce{Br2}$"},{"key":"B","content":"常温下，由 $\\ce{Cu + 4HNO3(conc) -> Cu(NO3)2 + 2NO2 ^ + 2H2O}$，所以 $\\ce{Ag}$ 也能与浓硝酸反应产生 $\\ce{NO2}$"},{"key":"C","content":"由 $\\ce{2Fe + 3Cl2 -> 2FeCl3}$，所以 $\\ce{2Fe + 3I2 -> 2FeI3}$"},{"key":"D","content":"由 $\\ce{2Na2O2 + 2CO2 -> 2Na2CO3 + O2}$，所以 $\\ce{2Na2O2 + 2SO2 -> 2Na2SO3 + O2}$"}]'::jsonb,
 '{"value":"B"}'::jsonb, '{}'::jsonb,
 'A 错：$\ce{F2}$ 投入盐溶液先与水剧烈反应生成 $\ce{O2}$ 和 $\ce{HF}$，不能置换出 $\ce{Br2}$。B 对：$\ce{Ag}$ 与浓硝酸同样发生氧化还原反应产生 $\ce{NO2}$。C 错：$\ce{I2}$ 氧化性弱，只能把 $\ce{Fe}$ 氧化为 $\ce{FeI2}$。D 错：$\ce{SO2}$ 还原性强，被 $\ce{Na2O2}$ 直接氧化为硫酸盐而非放出 $\ce{O2}$。',
 3, '人教版（2019）高中化学必修一第一章第三节氧化还原反应专题练习', 'published'),

('f1000000-0000-4000-8000-000000000008', 'single',
 '「银针验毒」的反应原理之一是 $\ce{4Ag + 2H2S + O2 == 2X + 2H2O}$，下列有关该反应的说法正确的是（　）',
 '[{"key":"A","content":"$\\ce{Ag}$ 得到电子"},{"key":"B","content":"$\\ce{X}$ 为 $\\ce{AgS}$"},{"key":"C","content":"$\\ce{O2}$ 被还原"},{"key":"D","content":"每生成 $1\\ \\mathrm{mol}\\ X$ 转移电子数为 $4N_\\mathrm{A}$"}]'::jsonb,
 '{"value":"C"}'::jsonb, '{}'::jsonb,
 '由原子守恒得 $\ce{X}$ 为 $\ce{Ag2S}$，B 错。$\ce{Ag}$ 由 0 价升至 +1 价，失电子，A 错；$\ce{O2}$ 由 0 价降至 −2 价，被还原，C 对。每生成 $1\ \mathrm{mol}\ \ce{Ag2S}$ 有 $2\ \mathrm{mol}\ \ce{Ag}$ 被氧化，转移 $2N_\mathrm{A}$ 个电子，D 错。',
 2, '人教版（2019）高中化学必修一第一章第三节氧化还原反应专题练习', 'published'),

('f1000000-0000-4000-8000-000000000009', 'single',
 '黑火药燃烧爆炸的反应为 $\ce{S + 2KNO3 + 3C -> K2S + N2 ^ + 3CO2 ^}$。下列说法错误的是（　）',
 '[{"key":"A","content":"$\\ce{S}$ 和 $\\ce{KNO3}$ 都是氧化剂"},{"key":"B","content":"上述反应中，每生成 $1\\ \\mathrm{mol}\\ \\ce{N2}$ 转移电子 $10N_\\mathrm{A}$"},{"key":"C","content":"氧化产物与还原产物的物质的量之比为 $3:2$"},{"key":"D","content":"消耗 $32\\ \\mathrm{g}$ 单质硫，产生 $89.6\\ \\mathrm{L}$（标况下）气体"}]'::jsonb,
 '{"value":"B"}'::jsonb, '{}'::jsonb,
 '$\ce{S}$ 由 0 价降至 −2 价、$\ce{N}$ 由 +5 价降至 0 价，二者均为氧化剂，A 对；$\ce{C}$ 由 0 价升至 +4 价，$3\ \mathrm{mol}\ \ce{C}$ 共失 $12\ \mathrm{mol}$ 电子，故每生成 $1\ \mathrm{mol}\ \ce{N2}$ 转移 $12N_\mathrm{A}$ 个电子，B 错。氧化产物为 $3\ \mathrm{mol}\ \ce{CO2}$，还原产物为 $1\ \mathrm{mol}\ \ce{K2S}$ 与 $1\ \mathrm{mol}\ \ce{N2}$，比值 $3:2$，C 对；$32\ \mathrm{g}\ \ce{S}$ 为 $1\ \mathrm{mol}$，生成气体共 $4\ \mathrm{mol}$，标况下 $89.6\ \mathrm{L}$，D 对。',
 3, '人教版（2019）高中化学必修一第一章第三节氧化还原反应专题练习', 'published'),

('f1000000-0000-4000-8000-000000000010', 'single',
 '「银针验毒」涉及的化学反应是 $\ce{4Ag + 2H2S + O2 -> 2X + 2H2O}$，下列说法正确的是（　）',
 '[{"key":"A","content":"$\\ce{X}$ 的化学式为 $\\ce{AgS}$"},{"key":"B","content":"银针验毒时，空气中氧气失去电子"},{"key":"C","content":"反应中 $\\ce{Ag}$ 和 $\\ce{H2S}$ 均是还原剂"},{"key":"D","content":"$\\ce{O2}$ 的氧化性强于 $\\ce{X}$"}]'::jsonb,
 '{"value":"D"}'::jsonb, '{}'::jsonb,
 '由原子守恒 $\ce{X}$ 为 $\ce{Ag2S}$，A 错。$\ce{O2}$ 得电子被还原，是氧化剂，B 错；$\ce{H2S}$ 中元素化合价未变，不是还原剂，C 错。氧化剂 $\ce{O2}$ 的氧化性强于氧化产物 $\ce{Ag2S}$，D 正确。',
 2, '人教版（2019）高中化学必修一第一章第三节氧化还原反应专题练习', 'published'),

('f1000000-0000-4000-8000-000000000011', 'single',
 '汽车剧烈碰撞时，安全气囊中发生反应 $\ce{10NaN3 + 2KNO3 -> K2O + 5Na2O + 16N2 ^}$。若氧化产物比还原产物多 $1.75\ \mathrm{mol}$，则下列判断正确的是（　）',
 '[{"key":"A","content":"有 $0.250\\ \\mathrm{mol}\\ \\ce{KNO3}$ 被氧化"},{"key":"B","content":"转移电子的物质的量为 $1.25\\ \\mathrm{mol}$"},{"key":"C","content":"生成气体 $\\ce{N2}$ 的体积约为 $44.8\\ \\mathrm{L}$"},{"key":"D","content":"被氧化的 $\\ce{NaN3}$ 的物质的量为 $3.75\\ \\mathrm{mol}$"}]'::jsonb,
 '{"value":"B"}'::jsonb, '{}'::jsonb,
 '$\ce{NaN3}$ 中氮平均价态为 $-\dfrac{1}{3}$，升至 0 价被氧化；$\ce{KNO3}$ 中氮由 +5 价降至 0 价被还原。按方程式，每 $10\ \mathrm{mol}\ \ce{NaN3}$ 与 $2\ \mathrm{mol}\ \ce{KNO3}$ 反应，氧化产物 $\ce{N2}$ 为 $15\ \mathrm{mol}$、还原产物 $\ce{N2}$ 为 $1\ \mathrm{mol}$，相差 $14\ \mathrm{mol}$，转移 $10\ \mathrm{mol}$ 电子。现差 $1.75\ \mathrm{mol}$，按比例转移 $10 \times 1.75 / 14 = 1.25\ \mathrm{mol}$ 电子，B 正确；此时 $\ce{KNO3}$ 被还原 $0.25\ \mathrm{mol}$（A 错），$\ce{NaN3}$ 被氧化 $1.25\ \mathrm{mol}$（D 错），生成 $\ce{N2}$ 共 $2\ \mathrm{mol}$，未给状况不能断定为 $44.8\ \mathrm{L}$（C 错）。',
 4, '人教版（2019）高中化学必修一第一章第三节氧化还原反应专题练习', 'published'),

('f1000000-0000-4000-8000-000000000012', 'single',
 '下列反应属于氧化还原反应的是（　）',
 '[{"key":"A","content":"$\\ce{CaO + CO2 -> CaCO3}$"},{"key":"B","content":"$\\ce{FeO + 2HCl -> FeCl2 + H2O}$"},{"key":"C","content":"$\\ce{2H2O2 -> 2H2O + O2 ^}$"},{"key":"D","content":"$\\ce{FeCl3 + 3NaOH -> Fe(OH)3 v + 3NaCl}$"}]'::jsonb,
 '{"value":"C"}'::jsonb, '{}'::jsonb,
 'A、B、D 中所有元素化合价均未改变，属于非氧化还原反应。C 中 $\ce{H2O2}$ 的氧为 −1 价，歧化为 $\ce{H2O}$ 中的 −2 价与 $\ce{O2}$ 中的 0 价，属于氧化还原反应。',
 1, '人教版（2019）高中化学必修一第一章第三节氧化还原反应专题练习', 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO question_kps (question_id, knowledge_point_id, is_primary)
SELECT q.id, k.id, TRUE
FROM questions q
JOIN knowledge_points k ON k.code = CASE
  WHEN q.id <= 'f1000000-0000-4000-8000-000000000005' THEN 'SRB1-C1-03'
  ELSE 'SRB1-C1-02'
END
WHERE q.id >= 'f1000000-0000-4000-8000-000000000001'
  AND q.id <= 'f1000000-0000-4000-8000-000000000012'
ON CONFLICT (question_id, knowledge_point_id) DO NOTHING;
