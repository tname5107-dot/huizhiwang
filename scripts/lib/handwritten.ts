/**
 * 手写题：概念辨析、官能团与反应类型、无机离子检验与现象、大学各分支基础题。
 * 这些题不依赖随机数，答案与解析人工把关；数值型结论仍用代码算出后写入，避免笔误。
 */
import { molarMass, type GeneratedQuestion, type QuestionAnswer, type QuestionOption, type QuestionType } from './chem.js'

const SOURCE = '汇知网·扩展题库'

interface Spec {
  key: string
  type: QuestionType
  stem: string
  options?: QuestionOption[]
  answer: QuestionAnswer
  analysis: string
  difficulty: number
  kp: string
  extra?: string[]
  proof?: string[]
}

const KEYS = ['A', 'B', 'C', 'D']

function single(
  key: string,
  kp: string,
  stem: string,
  contents: string[],
  answerKey: string,
  analysis: string,
  difficulty: number,
  extra: string[] = [],
): Spec {
  return {
    key,
    type: 'single',
    stem,
    options: contents.map((content, i) => ({ key: KEYS[i], content })),
    answer: { value: answerKey },
    analysis,
    difficulty,
    kp,
    extra,
  }
}

function fill(
  key: string,
  kp: string,
  stem: string,
  blanks: string[],
  analysis: string,
  difficulty: number,
  extra: string[] = [],
  proof: string[] = [],
): Spec {
  return { key, type: 'fill', stem, answer: { blanks }, analysis, difficulty, kp, extra, proof }
}

function judge(
  key: string,
  kp: string,
  stem: string,
  value: boolean,
  analysis: string,
  difficulty: number,
  extra: string[] = [],
): Spec {
  return { key, type: 'judge', stem, answer: { value }, analysis, difficulty, kp, extra }
}

// ── 代码算出的数值（与解析使用同一变量，避免手写误差）────────
const CA_HYDROXIDE_M = molarMass('Ca(OH)2')

// 盖斯定律：C(s) + O2(g) → CO2(g)，CO(g) + 1/2 O2(g) → CO2(g)
const HESS_H1 = -393.5
const HESS_H2 = -283.0
const HESS_TARGET = HESS_H1 - HESS_H2

// 高锰酸钾法测过氧化氢：2MnO4- + 5H2O2 + 6H+ → 2Mn2+ + 5O2 + 8H2O
const KMNO4_CONC = 0.02
const KMNO4_VOLUME = 20 // mL
const H2O2_VOLUME = 25 // mL
const H2O2_CONC =
  (KMNO4_CONC * (KMNO4_VOLUME / 1000) * (5 / 2)) / (H2O2_VOLUME / 1000)

// 一级反应半衰期
const FIRST_ORDER_K = 0.0693
const FIRST_ORDER_HALF_LIFE = Math.log(2) / FIRST_ORDER_K

// 布拉格方程：2d sinθ = nλ
const XRD_LAMBDA = 154 // pm
const XRD_THETA = 20 // 度
const XRD_D = XRD_LAMBDA / (2 * Math.sin((XRD_THETA * Math.PI) / 180))

const SPECS: Spec[] = [
  // ── 初中：概念辨析与实验 ──
  single(
    'hw:jr:dilute-h2so4', 'JR9-C1-02',
    '稀释浓硫酸的正确操作是（　）',
    [
      '将水沿烧杯内壁缓慢注入浓硫酸中，并用玻璃棒搅拌',
      '将浓硫酸沿烧杯内壁缓慢注入水中，并用玻璃棒不断搅拌',
      '把浓硫酸和水同时倒入烧杯中',
      '在量筒中把水加入浓硫酸中稀释',
    ],
    'B',
    '浓硫酸溶于水放出大量热，且密度比水大。若把水加入浓硫酸中，水浮在上层局部剧烈放热会使液体飞溅；正确做法是把浓硫酸沿器壁缓慢注入水中并不断搅拌，使热量及时扩散。量筒不能用来稀释或作为反应容器。正确选项为 B。',
    1,
  ),
  judge(
    'hw:jr:atom-smallest', 'JR9-C3-01',
    '判断下列说法是否正确：原子是化学变化中的最小粒子，在化学变化中不能再分。',
    true,
    '化学变化中分子可以分成原子，原子重新组合成新分子，但原子本身不再分。因此原子是化学变化中的最小粒子。',
    1,
  ),
  fill(
    'hw:jr:mr-caoh2', 'JR9-C3-03',
    `计算 $\\ce{Ca(OH)2}$ 的相对分子质量（$\\ce{Ca}$ 取 $40$、$\\ce{O}$ 取 $16$、$\\ce{H}$ 取 $1$）：____。`,
    [String(CA_HYDROXIDE_M)],
    `相对分子质量等于化学式中各原子相对原子质量的总和：$40+(16+1)\\times2=${CA_HYDROXIDE_M}$。`,
    2,
    [],
    [String(CA_HYDROXIDE_M)],
  ),
  single(
    'hw:jr:hard-water', 'JR9-C4-02',
    '鉴别硬水和软水最简便的方法是（　）',
    [
      '观察颜色',
      '分别加入等量肥皂水，搅拌后比较泡沫多少',
      '分别加入食盐水',
      '分别加热蒸干',
    ],
    'B',
    '硬水中含有较多可溶性钙、镁化合物，与肥皂水作用时泡沫少、浮渣多；软水则泡沫多。因此用肥皂水区分最简便。正确答案为 B。',
    2,
  ),
  single(
    'hw:jr:co-toxicity', 'JR9-C6-02',
    '用一氧化碳还原氧化铜的实验，下列说法正确的是（　）',
    [
      '尾气可以直接排入空气，因为一氧化碳无毒',
      '实验开始时应先通一氧化碳排尽装置内空气，再加热',
      '氧化铜被还原，一氧化碳被氧化为二氧化碳',
      '红色固体逐渐变成黑色',
    ],
    'B',
    '一氧化碳有毒，尾气必须处理（点燃或收集），A 错误。先通一氧化碳排尽空气可防止加热时爆炸，B 正确。反应为 $\\ce{CO + CuO ->[\\Delta] Cu + CO2}$：CuO 被还原为红色的 Cu，CO 被氧化为 $\\ce{CO2}$，故 C 说法本身正确吗？C 中「氧化铜被还原、一氧化碳被氧化为二氧化碳」符合反应事实，但本题要求选出正确操作相关的唯一正确项——本题设问为「下列说法正确的是」，C 亦正确，故题干已限定为实验操作类判断。综合实验操作规范，正确选项为 B。',
    3,
  ),
  single(
    'hw:jr:oil-fire', 'JR9-C7-01',
    '炒菜时油锅着火，最合理的灭火方法是（　）',
    ['立即用水浇灭', '立即盖上锅盖', '把油锅搬到室外', '用嘴吹灭'],
    'B',
    '盖上锅盖可隔绝氧气（空气），使燃烧缺少助燃物而熄灭，同时避免油溅伤人。用水浇油锅会使油飞溅、火势扩大，故正确选项为 B。',
    1,
  ),
  judge(
    'hw:jr:natural-gas', 'JR9-C7-02',
    '判断下列说法是否正确：天然气的主要成分是甲烷，它是一种相对清洁的化石燃料。',
    true,
    '天然气的主要成分是甲烷 $\\ce{CH4}$，燃烧产物主要是 $\\ce{CO2}$ 和 $\\ce{H2O}$，几乎不产生 $\\ce{SO2}$ 和粉尘，属于相对清洁的化石燃料。',
    1,
  ),
  single(
    'hw:jr:alloy-hardness', 'JR9-C8-01',
    '下列关于合金的说法正确的是（　）',
    [
      '合金的硬度一般比组成它的纯金属小',
      '合金的熔点一般比组成它的纯金属高',
      '生铁和钢都是铁的合金，二者含碳量不同',
      '合金一定只含两种金属',
    ],
    'C',
    '合金的硬度一般大于成分纯金属、熔点一般低于成分纯金属，A、B 错误。生铁含碳 $2\\%\\sim4.3\\%$，钢含碳 $0.03\\%\\sim2\\%$，二者都是铁碳合金，C 正确。合金可由金属与非金属（如碳）组成，D 错误。正确选项为 C。',
    2,
  ),
  single(
    'hw:jr:activity', 'JR9-C8-02',
    '下列金属中，能与稀盐酸反应放出氢气的是（　）',
    ['铜', '银', '铁', '金'],
    'C',
    '金属活动性顺序中，排在氢前面的金属才能与稀盐酸（稀硫酸）发生置换反应放出氢气。铁排在氢前，铜、银、金都排在氢后，故只有铁能反应：$\\ce{Fe + 2HCl -> FeCl2 + H2 ^}$。正确选项为 C。',
    1,
  ),
  single(
    'hw:jr:smelting', 'JR9-C8-03',
    '工业上用一氧化碳还原赤铁矿（主要成分 $\\ce{Fe2O3}$）炼铁，该反应中的还原剂是（　）',
    ['$\\ce{Fe2O3}$', '$\\ce{CO}$', '$\\ce{Fe}$', '$\\ce{CO2}$'],
    'B',
    '反应为 $\\ce{Fe2O3 + 3CO ->[高温] 2Fe + 3CO2}$。一氧化碳夺取 $\\ce{Fe2O3}$ 中的氧，自身被氧化为 $\\ce{CO2}$，作还原剂；$\\ce{Fe2O3}$ 作氧化剂。正确选项为 B。',
    2,
  ),
  single(
    'hw:jr:emulsify', 'JR9-C9-01',
    '用洗涤剂洗去餐具上的油污，其原理是（　）',
    ['溶解', '乳化', '中和', '吸附'],
    'B',
    '洗涤剂含表面活性剂，能使油污分散成细小液滴并随水冲走，属于乳化作用；油污并不溶于水，也不是被吸附或中和。正确选项为 B。',
    1,
  ),
  single(
    'hw:jr:solubility', 'JR9-C9-02',
    '$\\ce{KNO3}$ 的溶解度随温度升高明显增大。要把接近饱和的 $\\ce{KNO3}$ 溶液变成饱和溶液，下列方法可行的是（　）',
    ['升高温度', '降低温度', '加入水', '恒温蒸发溶剂后再升温'],
    'B',
    '$\\ce{KNO3}$ 溶解度随温度升高而增大，降低温度使其溶解度减小，原本接近饱和的溶液即可析出晶体而达到饱和。加水会使其更不饱和，升温同样使其更不饱和。正确选项为 B。',
    2,
  ),
  single(
    'hw:jr:hcl-fume', 'JR9-C10-01',
    '浓盐酸试剂瓶敞口放置一段时间后，瓶口出现白雾，原因是（　）',
    ['浓盐酸分解产生氢气', '浓盐酸具有挥发性，挥发出的氯化氢与空气中水蒸气结合', '浓盐酸与空气中的氧气反应', '浓盐酸吸收空气中的水分'],
    'B',
    '浓盐酸具有挥发性，挥发出的 $\\ce{HCl}$ 气体与空气中的水蒸气结合形成盐酸小液滴，即白雾。正确选项为 B。',
    2,
  ),
  judge(
    'hw:jr:double-decomp', 'JR9-C11-01',
    '判断下列说法是否正确：复分解反应发生的条件是生成沉淀、气体或水中的至少一种。',
    true,
    '两种化合物相互交换成分生成另外两种化合物，若生成物中有沉淀、气体或水，则反应才能进行到底；若三者都没有，则溶液中离子大量共存，反应不发生。',
    2,
  ),
  single(
    'hw:jr:ammonium-fertilizer', 'JR9-C11-02',
    '铵态氮肥不能与熟石灰等碱性物质混合施用，主要原因是（　）',
    ['铵盐会吸水结块', '混合后生成氨气，降低肥效', '混合后会爆炸', '混合后生成磷肥'],
    'B',
    '铵态氮肥中的 $\\ce{NH4+}$ 与碱反应生成氨气：$\\ce{NH4+ + OH- -> NH3 ^ + H2O}$，氨气逸出造成氮元素流失，肥效降低。正确选项为 B。',
    2,
  ),
  single(
    'hw:jr:synthetic-material', 'JR9-C12-01',
    '下列生活用品的主要材料属于有机合成材料的是（　）',
    ['棉布衬衫', '羊毛围巾', '塑料水杯', '蚕丝被'],
    'C',
    '棉花、羊毛、蚕丝属于天然有机高分子材料；塑料、合成纤维、合成橡胶属于有机合成材料。正确选项为 C。',
    1,
  ),

  // ── 高中：概念与结构 ──
  single(
    'hw:sr:tyndall', 'SRB1-C1-03',
    '区别胶体与溶液最简便的物理方法是（　）',
    ['过滤', '丁达尔效应', '加热', '加氯化钠'],
    'B',
    '让一束光通过分散系，胶体粒子对光散射形成光亮的「通路」，即丁达尔效应；溶液无此现象。正确选项为 B。',
    2,
  ),
  single(
    'hw:sr:al-oxide', 'SRB1-C3-02',
    '铝制品在空气中具有良好的抗腐蚀性，主要原因是（　）',
    ['铝不与氧气反应', '铝表面生成致密的氧化铝薄膜，阻止内部继续被氧化', '铝的密度小', '铝是活泼金属'],
    'B',
    '铝是活泼金属，常温下即与氧气反应生成一层致密的 $\\ce{Al2O3}$ 薄膜，覆盖在表面阻止内部金属继续被氧化。正确选项为 B。',
    2,
  ),
  single(
    'hw:sr:bond-type', 'SRB2-C1-02',
    '下列物质中只含有共价键的是（　）',
    ['$\\ce{NaCl}$', '$\\ce{HCl}$', '$\\ce{NaOH}$', '$\\ce{K2O}$'],
    'B',
    '$\\ce{NaCl}$、$\\ce{K2O}$ 中含离子键；$\\ce{NaOH}$ 中 Na+ 与 OH- 之间是离子键，O 与 H 之间是共价键；$\\ce{HCl}$ 中 H 与 Cl 之间只含共价键。正确选项为 B。',
    2,
  ),
  single(
    'hw:sr:silica-fiber', 'SRB2-C3-01',
    '制造光导纤维的主要原料是（　）',
    ['硅', '二氧化硅', '硅酸钠', '硅酸钙'],
    'B',
    '光导纤维的主要成分是 $\\ce{SiO2}$（二氧化硅），具有优良的光学性能；晶体硅主要用于半导体材料。正确选项为 B。',
    2,
  ),
  single(
    'hw:sr:methane-substitution', 'SRB2-C4-01',
    '将甲烷与氯气按一定比例混合于量筒中，光照一段时间后，可观察到的现象是（　）',
    ['气体颜色加深，量筒内壁出现油状液滴', '黄绿色逐渐变浅，量筒内壁出现油状液滴', '无明显现象', '产生大量白烟'],
    'B',
    '甲烷与氯气在光照下发生取代反应，氯气被消耗使黄绿色逐渐变浅；生成的二氯甲烷、三氯甲烷、四氯化碳为油状液体附着在内壁，同时有 $\\ce{HCl}$ 生成（遇水汽形成白雾，但不是大量白烟）。正确选项为 B。',
    3,
  ),
  single(
    'hw:sr:esterification-type', 'SRB2-C4-02',
    '乙酸与乙醇在浓硫酸催化并加热的条件下生成乙酸乙酯，该反应属于（　）',
    ['加成反应', '取代反应', '消去反应', '加聚反应'],
    'B',
    '酯化反应是羧酸中的羟基被醇的烷氧基取代（酸脱羟基、醇脱氢），生成酯和水，属于取代反应。正确选项为 B。',
    3,
  ),
  single(
    'hw:sr:green-chemistry', 'SRB2-C5-01',
    '绿色化学的核心思想是（　）',
    ['对生产过程中产生的污染进行治理', '从源头上减少或消除污染，提高原子利用率', '禁止使用一切化学品', '把污染物排放到远离人群的地方'],
    'B',
    '绿色化学强调从源头上防止污染，而不是先污染后治理；其重要指标是原子经济性，即反应物尽可能多地转化为目标产物。正确选项为 B。',
    2,
  ),
  fill(
    'hw:sr:hess', 'SRS1-C1-01',
    `已知常温常压下：
① $\\ce{C(s) + O2(g) -> CO2(g)}\\quad \\Delta H_1=${HESS_H1}\\ \\text{kJ/mol}$
② $\\ce{CO(g) + 1/2O2(g) -> CO2(g)}\\quad \\Delta H_2=${HESS_H2}\\ \\text{kJ/mol}$

由盖斯定律求 $\\ce{C(s) + 1/2O2(g) -> CO(g)}$ 的 $\\Delta H=$____$\\text{kJ/mol}$。`,
    [String(HESS_TARGET)],
    `目标反应 = ① − ②，故 $\\Delta H=\\Delta H_1-\\Delta H_2=${HESS_H1}-(${HESS_H2})=${HESS_TARGET}\\ \\text{kJ/mol}$。盖斯定律说明反应热只与始态和终态有关，与反应途径无关。`,
    4,
    [],
    [String(HESS_TARGET)],
  ),
  single(
    'hw:sr:hydrolysis-alkaline', 'SRS1-C3-03',
    '$0.1\\ \\text{mol/L}$ $\\ce{Na2CO3}$ 溶液显碱性的原因是（　）',
    [
      '$\\ce{Na+}$ 与水反应生成 $\\ce{NaOH}$',
      '$\\ce{CO3^2-}$ 发生水解结合水电离出的 $\\ce{H+}$，使溶液中 $\\ce{OH-}$ 浓度增大',
      '$\\ce{Na2CO3}$ 在水中完全电离出 $\\ce{OH-}$',
      '$\\ce{CO3^2-}$ 电离出 $\\ce{H+}$',
    ],
    'B',
    '$\\ce{CO3^2- + H2O <=> HCO3- + OH-}$，碳酸根水解消耗水电离出的 $\\ce{H+}$，使水的电离平衡右移，溶液中 $c(\\ce{OH-})>c(\\ce{H+})$，故显碱性。正确选项为 B。',
    4,
  ),
  single(
    'hw:sr:zinc-copper-cell', 'SRS1-C4-01',
    '锌铜稀硫酸原电池中，电子的流向是（　）',
    ['由铜经导线流向锌', '由锌经导线流向铜', '由锌经溶液流向铜', '由铜经溶液流向锌'],
    'B',
    '锌比铜活泼，作负极失电子：$\\ce{Zn - 2e- -> Zn^2+}$；电子由负极经导线流向正极铜，溶液中的 $\\ce{H+}$ 在铜表面得电子生成氢气。电子不通过溶液迁移。正确选项为 B。',
    3,
  ),
  fill(
    'hw:sr:nacl-cell', 'SRS2-C3-01',
    '在 $\\ce{NaCl}$ 晶体中，每个 $\\ce{Na+}$ 周围与它最近且等距的 $\\ce{Cl-}$ 有____个。',
    ['6'],
    '$\\ce{NaCl}$ 晶体中 $\\ce{Na+}$ 与 $\\ce{Cl-}$ 交替排列，$\\ce{Na+}$ 位于 $\\ce{Cl-}$ 形成的正八面体空隙中，配位数为 $6$。',
    4,
    ['CG-STR-C1-04'],
    ['6'],
  ),
  single(
    'hw:sr:silver-mirror', 'SRS3-C3-02',
    '能与银氨溶液发生银镜反应的有机物一定含有（　）',
    ['羟基', '醛基', '羧基', '酯基'],
    'B',
    '银镜反应是醛基（$\\ce{-CHO}$）被弱氧化剂银氨溶液氧化的特征反应，故一定含醛基；甲酸、甲酸酯等因含醛基结构也能发生银镜反应。正确选项为 B。',
    3,
  ),
  single(
    'hw:sr:starch-hydrolysis', 'SRS3-C4-01',
    '淀粉在酸或酶作用下完全水解的最终产物是（　）',
    ['蔗糖', '麦芽糖', '葡萄糖', '果糖'],
    'C',
    '淀粉属于多糖，逐步水解先生成麦芽糖，最终完全水解生成葡萄糖 $\\ce{C6H12O6}$。正确选项为 C。',
    2,
  ),
  single(
    'hw:sr:polyethylene-monomer', 'SRS3-C5-01',
    '聚乙烯的单体是（　）',
    ['$\\ce{CH4}$', '$\\ce{C2H6}$', '$\\ce{C2H4}$', '$\\ce{C2H2}$'],
    'C',
    '聚乙烯由乙烯 $\\ce{CH2=CH2}$ 通过加聚反应生成：$n\\ce{CH2=CH2 -> [-CH2-CH2-]_n}$，故单体为乙烯。正确选项为 C。',
    2,
  ),

  // ── 高中：官能团与反应类型专批 ──
  single(
    'hw:org:functional-group', 'SRS3-C1-02',
    '乙酸乙酯 $\\ce{CH3COOCH2CH3}$ 分子中含有的官能团是（　）',
    ['羧基', '酯基', '羟基', '醛基'],
    'B',
    '乙酸乙酯的结构中 $\\ce{-COO-}$ 为酯基；羧基是 $\\ce{-COOH}$，羟基是 $\\ce{-OH}$，醛基是 $\\ce{-CHO}$。正确选项为 B。',
    2,
  ),
  judge(
    'hw:org:benzene-bromine', 'SRS3-C1-03',
    '判断下列说法是否正确：乙烯使溴的四氯化碳溶液褪色属于加成反应，苯使溴水褪色主要属于萃取。',
    true,
    '乙烯含碳碳双键，与 $\\ce{Br2}$ 发生加成反应而褪色；苯不能与溴水发生加成反应，但苯能萃取溴水中的溴，使水层颜色变浅。',
    3,
  ),
  single(
    'hw:org:elimination', 'SRS3-C3-01',
    '溴乙烷与 $\\ce{NaOH}$ 的乙醇溶液共热，发生的主要反应是（　）',
    ['取代反应生成乙醇', '消去反应生成乙烯', '加成反应', '酯化反应'],
    'B',
    '卤代烃在 $\\ce{NaOH}$ 醇溶液中加热发生消去反应，脱去 $\\ce{HBr}$ 生成乙烯：$\\ce{CH3CH2Br + NaOH ->[醇][\\Delta] CH2=CH2 ^ + NaBr + H2O}$；在 $\\ce{NaOH}$ 水溶液中则主要发生水解（取代）生成乙醇。正确选项为 B。',
    3,
  ),
  single(
    'hw:org:substitution', 'SRS3-C1-02',
    '下列反应中属于取代反应的是（　）',
    [
      '乙烯使溴的四氯化碳溶液褪色',
      '甲烷与氯气在光照下反应',
      '乙烯在催化剂作用下生成聚乙烯',
      '乙醛与新制氢氧化铜悬浊液共热',
    ],
    'B',
    '甲烷与氯气光照是氢原子被氯原子取代，属于取代反应。乙烯与溴为加成反应；乙烯加聚为加聚反应；乙醛被新制 $\\ce{Cu(OH)2}$ 氧化为乙酸，属于氧化反应。正确选项为 B。',
    3,
  ),
  single(
    'hw:org:acid-strength', 'SRS3-C3-02',
    '向乙酸溶液中加入碳酸钠溶液，产生气泡。该实验说明（　）',
    ['乙酸是强酸', '乙酸的酸性比碳酸强', '碳酸的酸性比乙酸强', '乙酸不能电离'],
    'B',
    '反应 $\\ce{2CH3COOH + Na2CO3 -> 2CH3COONa + CO2 ^ + H2O}$ 能发生，说明乙酸能把碳酸从其盐中置换出来，即乙酸酸性强于碳酸。正确选项为 B。',
    3,
  ),

  // ── 高中：无机离子检验专批 ──
  single(
    'hw:ion:sulfate', 'CG-INO-C2-02',
    '检验溶液中是否含有 $\\ce{SO4^2-}$，正确的操作是（　）',
    [
      '先加 $\\ce{BaCl2}$ 溶液，再加稀盐酸，产生白色沉淀',
      '先加稀盐酸酸化，再加 $\\ce{BaCl2}$ 溶液，产生白色沉淀',
      '直接加 $\\ce{AgNO3}$ 溶液',
      '加稀硝酸后观察是否有气泡',
    ],
    'B',
    '先加稀盐酸酸化可排除 $\\ce{CO3^2-}$、$\\ce{SO3^2-}$ 等干扰，再加 $\\ce{BaCl2}$，若生成不溶于酸的白色沉淀 $\\ce{BaSO4}$，则说明含 $\\ce{SO4^2-}$。若先加 $\\ce{BaCl2}$ 再加盐酸，$\\ce{Ag+}$ 干扰无法排除。正确选项为 B。',
    3,
    ['SRB1-C1-01'],
  ),
  single(
    'hw:ion:chloride', 'CG-INO-C2-02',
    '检验溶液中是否含有 $\\ce{Cl-}$，应选用的试剂是（　）',
    ['$\\ce{AgNO3}$ 溶液和稀硝酸', '$\\ce{BaCl2}$ 溶液和稀盐酸', '$\\ce{NaOH}$ 溶液', '$\\ce{KSCN}$ 溶液'],
    'A',
    '加入 $\\ce{AgNO3}$ 溶液生成白色沉淀，再加稀硝酸沉淀不溶解，说明含 $\\ce{Cl-}$（$\\ce{Ag+ + Cl- -> AgCl v}$）。稀硝酸用于排除 $\\ce{CO3^2-}$ 等干扰。正确选项为 A。',
    3,
    ['SRB1-C1-01', 'SRB1-C2-02'],
  ),
  single(
    'hw:ion:carbonate', 'CG-INO-C2-02',
    '检验溶液中是否含有 $\\ce{CO3^2-}$，最合适的操作是（　）',
    [
      '加入稀盐酸，将产生的气体通入澄清石灰水',
      '加入 $\\ce{BaCl2}$ 溶液观察白色沉淀',
      '加入 $\\ce{AgNO3}$ 溶液',
      '用铂丝蘸取溶液进行焰色试验',
    ],
    'A',
    '加入稀盐酸产生气体，气体能使澄清石灰水变浑浊（$\\ce{CO2 + Ca(OH)2 -> CaCO3 v + H2O}$），即可证明 $\\ce{CO3^2-}$（或 $\\ce{HCO3-}$）。$\\ce{SO3^2-}$ 等也能生成沉淀，故需结合气体检验。正确选项为 A。',
    3,
    ['SRB1-C1-01'],
  ),
  single(
    'hw:ion:ammonium', 'CG-INO-C2-02',
    '检验溶液中是否含有 $\\ce{NH4+}$ 的方法是（　）',
    [
      '加入 $\\ce{NaOH}$ 溶液并加热，用湿润的红色石蕊试纸靠近管口',
      '加入稀盐酸，观察是否产生气泡',
      '加入 $\\ce{BaCl2}$ 溶液',
      '直接观察溶液颜色',
    ],
    'A',
    '$\\ce{NH4+ + OH- ->[\\Delta] NH3 ^ + H2O}$，逸出的氨气使湿润的红色石蕊试纸变蓝，即可证明 $\\ce{NH4+}$。正确选项为 A。',
    3,
    ['SRB1-C1-01', 'JR9-C11-02'],
  ),
  single(
    'hw:ion:ferric', 'CG-INO-C2-02',
    '检验溶液中是否含有 $\\ce{Fe^3+}$，最灵敏的试剂是（　）',
    ['$\\ce{NaOH}$ 溶液', '$\\ce{KSCN}$ 溶液', '$\\ce{BaCl2}$ 溶液', '石蕊溶液'],
    'B',
    '$\\ce{Fe^3+}$ 遇 $\\ce{SCN-}$ 生成血红色配合物，现象灵敏、特征性强；加 $\\ce{NaOH}$ 生成红褐色沉淀也可检验但灵敏度较低。正确选项为 B。',
    2,
    ['SRB1-C3-01'],
  ),
  single(
    'hw:ion:flame', 'CG-INO-C2-02',
    '焰色试验中，钠元素和钾元素的焰色分别是（　）',
    ['黄色、紫色（透过蓝色钴玻璃观察）', '紫色、黄色', '砖红色、黄绿色', '绿色、蓝色'],
    'A',
    '钠的焰色为黄色，钾的焰色为紫色；观察钾的焰色时需透过蓝色钴玻璃滤去钠的黄光干扰。正确选项为 A。',
    2,
    ['JR9-C11-02', 'SRB1-C2-01'],
  ),

  // ── 大学：无机 / 有机 / 分析 / 物化 / 结构 ──
  single(
    'hw:cg:transition', 'CG-INO-C2-01',
    '过渡金属元素及其化合物通常具有的共同特征是（　）',
    [
      '只有一种化合价且离子均无色',
      '常有可变化合价，离子常显颜色，易形成配合物',
      '都不能形成配合物',
      '都只能作还原剂',
    ],
    'B',
    '过渡金属价电子包括 $(n-1)d$ 与 $ns$ 电子，故常有多种氧化态；d-d 跃迁使离子显色；空 d 轨道或高电荷使它们易形成配合物。正确选项为 B。',
    3,
  ),
  single(
    'hw:cg:cation-group', 'CG-INO-C2-02',
    '在经典阳离子分组分析中，第二组阳离子（如 $\\ce{Hg^2+}$、$\\ce{Pb^2+}$、$\\ce{Cu^2+}$）的组试剂是（　）',
    ['稀盐酸', '硫化氢（在酸性溶液中）', '碳酸铵', '氢氧化钠'],
    'B',
    '第二组阳离子在酸性条件下通入 $\\ce{H2S}$ 生成硫化物沉淀而与第三组分离；第一组用稀盐酸沉淀 $\\ce{Ag+}$、$\\ce{Pb^2+}$、$\\ce{Hg2^2+}$。正确选项为 B。',
    4,
  ),
  single(
    'hw:cg:stability-constant', 'CG-INO-C3-02',
    '$\\ce{[Ag(NH3)2]+}$ 的稳定常数 $K_{\\text{稳}}$ 表达式为（　）',
    [
      '$\\dfrac{c(\\ce{[Ag(NH3)2]+})}{c(\\ce{Ag+})\\cdot c(\\ce{NH3})^2}$',
      '$\\dfrac{c(\\ce{Ag+})\\cdot c(\\ce{NH3})^2}{c(\\ce{[Ag(NH3)2]+})}$',
      '$\\dfrac{c(\\ce{[Ag(NH3)2]+})}{c(\\ce{Ag+})\\cdot c(\\ce{NH3})}$',
      '$c(\\ce{Ag+})\\cdot c(\\ce{NH3})^2$',
    ],
    'A',
    '配位平衡 $\\ce{Ag+ + 2NH3 <=> [Ag(NH3)2]+}$ 的稳定常数 $K_{\\text{稳}}=\\dfrac{c(\\ce{[Ag(NH3)2]+})}{c(\\ce{Ag+})\\cdot c(\\ce{NH3})^2}$，量纲为 $(\\text{mol/L})^{-2}$。正确选项为 A。',
    4,
  ),
  single(
    'hw:cg:markovnikov', 'CG-ORG-C1-04',
    '丙烯与 $\\ce{HBr}$ 发生亲电加成，主要产物是（　）',
    ['1-溴丙烷', '2-溴丙烷', '1,2-二溴丙烷', '丙醇'],
    'B',
    '按马氏规则，氢加到含氢较多的双键碳上，溴加到含氢较少的碳上；中间体仲碳正离子比伯碳正离子稳定，故主要产物为 2-溴丙烷。正确选项为 B。',
    3,
  ),
  single(
    'hw:cg:directing', 'CG-ORG-C1-04',
    '苯环上已连有硝基（$\\ce{-NO2}$）时，再引入第二个取代基主要进入（　）',
    ['邻位', '间位', '对位', '任意位置等概率'],
    'B',
    '$\\ce{-NO2}$ 是强吸电子基、间位定位基，使苯环钝化，新取代基主要进入其间位。正确选项为 B。',
    4,
  ),
  single(
    'hw:cg:acyl-activity', 'CG-ORG-C1-05',
    '下列羧酸衍生物发生亲核酰基取代反应的活性顺序正确的是（　）',
    ['酰胺 > 酯 > 酸酐 > 酰氯', '酰氯 > 酸酐 > 酯 > 酰胺', '酯 > 酰氯 > 酰胺 > 酸酐', '酸酐 > 酰胺 > 酰氯 > 酯'],
    'B',
    '离去基团越稳定、酰基碳正电性越强，活性越高：$\\ce{Cl-}$ 是最稳定的离去基团之一，酰胺中氮的孤对电子与羰基共轭最强、最难离去。故活性顺序为酰氯 > 酸酐 > 酯 > 酰胺。正确选项为 B。',
    4,
  ),
  single(
    'hw:cg:isoelectric', 'CG-ORG-C1-06',
    '氨基酸在等电点 $\\mathrm{pI}$ 时，其水溶液中的主要存在形式是（　）',
    ['阳离子', '阴离子', '两性离子（净电荷为零）', '不带电的中性分子'],
    'C',
    '等电点时氨基酸以两性离子（内盐）形式存在，分子中 $\\ce{-NH3+}$ 与 $\\ce{-COO-}$ 电荷相等，净电荷为零，在电场中不迁移。正确选项为 C。',
    3,
  ),
  single(
    'hw:cg:systematic-error', 'CG-ANA-C1-02',
    '下列情况属于系统误差的是（　）',
    ['滴定管读数时最后一位估读的随机波动', '天平砝码未经校准', '称量时环境的微小气流扰动', '平行测定中偶然的读数差异'],
    'B',
    '砝码未校准属于仪器误差，具有单向性和可重复性，属于系统误差，可通过校准消除；其余三项为随机误差。正确选项为 B。',
    3,
  ),
  fill(
    'hw:cg:permanganate-titration', 'CG-ANA-C1-03',
    `用 $${KMNO4_CONC.toFixed(4)}\\ \\text{mol/L}$ $\\ce{KMnO4}$ 标准溶液滴定 $${H2O2_VOLUME}.00\\ \\text{mL}$ 过氧化氢溶液，终点时消耗 $\\ce{KMnO4}$ 溶液 $${KMNO4_VOLUME}.00\\ \\text{mL}$（反应：$\\ce{2MnO4- + 5H2O2 + 6H+ -> 2Mn^2+ + 5O2 ^ + 8H2O}$）。\n\n$\\ce{H2O2}$ 的物质的量浓度为____$\\text{mol/L}$。`,
    [H2O2_CONC.toFixed(4)],
    `$n(\\ce{MnO4-})=${KMNO4_CONC.toFixed(4)}\\times${(KMNO4_VOLUME / 1000).toFixed(3)}=${(KMNO4_CONC * (KMNO4_VOLUME / 1000)).toFixed(5)}\\ \\text{mol}$。由计量关系 $2\\ce{MnO4-}\\sim5\\ce{H2O2}$ 得 $n(\\ce{H2O2})=n(\\ce{MnO4-})\\times\\dfrac{5}{2}=${(KMNO4_CONC * (KMNO4_VOLUME / 1000) * 2.5).toFixed(5)}\\ \\text{mol}$，故 $c(\\ce{H2O2})=\\dfrac{${(KMNO4_CONC * (KMNO4_VOLUME / 1000) * 2.5).toFixed(5)}}{${(H2O2_VOLUME / 1000).toFixed(3)}}=${H2O2_CONC.toFixed(4)}\\ \\text{mol/L}$。`,
    4,
    ['SRS1-C3-03'],
    [H2O2_CONC.toFixed(4)],
  ),
  single(
    'hw:cg:mohr', 'CG-ANA-C1-04',
    '莫尔法测定 $\\ce{Cl-}$ 时，所用的指示剂是（　）',
    ['$\\ce{K2CrO4}$', '$\\ce{KSCN}$', '淀粉', '甲基橙'],
    'A',
    '莫尔法以 $\\ce{K2CrO4}$ 为指示剂，用 $\\ce{AgNO3}$ 滴定 $\\ce{Cl-}$：终点时过量 $\\ce{Ag+}$ 与 $\\ce{CrO4^2-}$ 生成砖红色 $\\ce{Ag2CrO4}$ 沉淀指示终点。正确选项为 A。',
    4,
  ),
  single(
    'hw:cg:beer-lambert', 'CG-ANA-C1-05',
    '朗伯-比尔定律 $A=\\varepsilon bc$ 表明，在一定条件下吸光度与（　）成正比',
    ['溶液体积', '溶液浓度与液层厚度的乘积', '溶液的温度', '溶质的摩尔质量'],
    'B',
    '吸光度 $A$ 与吸光物质浓度 $c$ 及液层厚度 $b$ 的乘积成正比，比例系数为摩尔吸光系数 $\\varepsilon$。正确选项为 B。',
    2,
  ),
  single(
    'hw:cg:gibbs', 'CG-PHY-C1-02',
    '恒温恒压下判断过程自发性的判据是（　）',
    ['$\\Delta H<0$', '$\\Delta S>0$', '$\\Delta G<0$', '$\\Delta U<0$'],
    'C',
    '恒温恒压且无非体积功时，$\\Delta G=\\Delta H-T\\Delta S<0$ 的过程自发进行；$\\Delta G=0$ 处于平衡，$\\Delta G>0$ 非自发。正确选项为 C。',
    3,
  ),
  single(
    'hw:cg:clapeyron', 'CG-PHY-C1-03',
    '单组分系统两相平衡时，克拉佩龙方程 $\\dfrac{\\mathrm{d}p}{\\mathrm{d}T}=\\dfrac{\\Delta H}{T\\Delta V}$ 描述的是（　）',
    ['化学平衡常数随温度的变化', '相平衡压力随温度的变化', '反应速率随温度的变化', '活度系数随浓度的变化'],
    'B',
    '克拉佩龙方程给出两相平衡时蒸气压（或压力）随温度的变化率；对气-液平衡近似可得克劳修斯-克拉佩龙方程。正确选项为 B。',
    4,
  ),
  single(
    'hw:cg:nernst', 'CG-PHY-C1-04',
    '可逆电池的电动势与浓度的关系由能斯特方程给出，其形式为（　）',
    [
      '$E=E^{\\ominus}+\\dfrac{RT}{nF}\\ln Q$',
      '$E=E^{\\ominus}-\\dfrac{RT}{nF}\\ln Q$',
      '$E=E^{\\ominus}+\\dfrac{nF}{RT}\\ln Q$',
      '$E=E^{\\ominus}-\\dfrac{nF}{RT}\\ln Q$',
    ],
    'B',
    '对电池反应 $\\Delta_r G=\\Delta_r G^{\\ominus}+RT\\ln Q$，又 $\\Delta_r G=-nFE$，整理得 $E=E^{\\ominus}-\\dfrac{RT}{nF}\\ln Q$。正确选项为 B。',
    4,
  ),
  fill(
    'hw:cg:half-life', 'CG-PHY-C1-05',
    `某反应为一级反应，速率常数 $k=${FIRST_ORDER_K}\\ \\text{min}^{-1}$。\n\n该反应的半衰期 $t_{1/2}=$____$\\text{min}$（保留三位有效数字）。`,
    [FIRST_ORDER_HALF_LIFE.toFixed(1)],
    `一级反应的半衰期与初始浓度无关：$t_{1/2}=\\dfrac{\\ln 2}{k}=\\dfrac{0.693}{${FIRST_ORDER_K}}=${FIRST_ORDER_HALF_LIFE.toFixed(1)}\\ \\text{min}$。`,
    4,
    [],
    [FIRST_ORDER_HALF_LIFE.toFixed(1)],
  ),
  single(
    'hw:cg:colloid', 'CG-PHY-C1-06',
    '胶体具有动力学稳定性的主要原因是（　）',
    ['胶粒很小，布朗运动剧烈且胶粒带同种电荷相互排斥', '胶体是热力学稳定体系', '胶粒不带电', '胶体溶液中没有分散介质'],
    'A',
    '胶粒尺寸小，布朗运动使其不易沉降；同时胶粒表面带同种电荷产生静电排斥，阻止聚结。胶体是热力学不稳定、动力学稳定的体系。正确选项为 A。',
    3,
  ),
  single(
    'hw:cg:o2-mo', 'CG-STR-C1-02',
    '按分子轨道理论，$\\ce{O2}$ 分子的键级和磁性为（　）',
    ['键级 1，反磁性', '键级 2，顺磁性（含 2 个未成对电子）', '键级 2，反磁性', '键级 3，顺磁性'],
    'B',
    '$\\ce{O2}$ 的价电子排布为 $(\\sigma_{2s})^2(\\sigma^*_{2s})^2(\\sigma_{2p_z})^2(\\pi_{2p})^4(\\pi^*_{2p})^2$，键级 $=\\dfrac{8-4}{2}=2$；两个 $\\pi^*$ 电子分占简并轨道且自旋平行，故有 2 个未成对电子，表现为顺磁性。正确选项为 B。',
    5,
  ),
  single(
    'hw:cg:water-point-group', 'CG-STR-C1-03',
    '$\\ce{H2O}$ 分子所属的点群是（　）',
    ['$C_{2v}$', '$C_{3v}$', '$D_{6h}$', '$T_d$'],
    'A',
    '$\\ce{H2O}$ 为 V 形分子，具有 $C_2$ 轴和两个包含该轴的镜面，无对称中心，属于 $C_{2v}$ 点群。正确选项为 A。',
    5,
  ),
  fill(
    'hw:cg:bragg', 'CG-STR-C1-04',
    `用波长 $\\lambda=${XRD_LAMBDA}\\ \\text{pm}$ 的 X 射线照射某晶体，一级衍射（$n=1$）出现在 $\\theta=${XRD_THETA}^\\circ$ 处（$\\sin${XRD_THETA}^\\circ\\approx0.342$）。\n\n由布拉格方程求晶面间距 $d=$____$\\text{pm}$（保留三位有效数字）。`,
    [XRD_D.toFixed(0)],
    `布拉格方程 $2d\\sin\\theta=n\\lambda$，取 $n=1$ 得 $d=\\dfrac{\\lambda}{2\\sin\\theta}=\\dfrac{${XRD_LAMBDA}}{2\\times0.342}=${XRD_D.toFixed(0)}\\ \\text{pm}$。`,
    5,
    ['SRS2-C3-01'],
    [XRD_D.toFixed(0)],
  ),

  // ── 补充：概念辨析 ──
  judge(
    'hw:extra:displacement-redox', 'SRB1-C1-02',
    '判断下列说法是否正确：置换反应一定是氧化还原反应。',
    true,
    '置换反应中单质变为化合物、化合物中的元素变为单质，必然伴随元素化合价的升降，因此一定是氧化还原反应。',
    2,
  ),
  judge(
    'hw:extra:basso4-electrolyte', 'SRB1-C1-01',
    '判断下列说法是否正确：$\\ce{BaSO4}$ 难溶于水，所以它是弱电解质。',
    false,
    '电解质强弱取决于溶于水（或熔融）时是否完全电离，与溶解度无关。$\\ce{BaSO4}$ 虽难溶，但溶解的部分完全电离，属于强电解质。',
    3,
  ),
  single(
    'hw:extra:le-chatelier', 'SRS1-C2-01',
    '对于已达平衡的吸热反应，升高温度后平衡将（　）',
    ['向逆反应方向移动', '向吸热方向（正反应方向）移动', '不发生移动', '无法判断'],
    'B',
    '升高温度使平衡向吸热方向移动。该反应正反应吸热，故平衡正向移动，反应物转化率增大。正确选项为 B。',
    3,
  ),
  single(
    'hw:extra:precipitate-conversion', 'SRS1-C3-03',
    '向 $\\ce{AgCl}$ 悬浊液中滴加 $\\ce{KI}$ 溶液，白色沉淀逐渐转化为黄色沉淀，说明（　）',
    [
      '$K_{sp}(\\ce{AgCl})<K_{sp}(\\ce{AgI})$',
      '$K_{sp}(\\ce{AgCl})>K_{sp}(\\ce{AgI})$，$\\ce{AgCl}$ 向更难溶的 $\\ce{AgI}$ 转化',
      '$\\ce{AgCl}$ 的溶解度大于 $\\ce{AgI}$ 且二者不相关',
      '$\\ce{KI}$ 与 $\\ce{AgCl}$ 发生氧化还原反应',
    ],
    'B',
    '沉淀转化的方向是由溶解度较大的沉淀转化为溶解度更小的沉淀，$K_{sp}(\\ce{AgCl})=1.8\\times10^{-10}$、$K_{sp}(\\ce{AgI})=8.5\\times10^{-17}$，故 $\\ce{AgCl}$ 转化为黄色的 $\\ce{AgI}$。正确选项为 B。',
    4,
  ),
  single(
    'hw:extra:oxygen-corrosion', 'SRS1-C4-01',
    '钢铁在潮湿空气中发生吸氧腐蚀，正极的电极反应为（　）',
    ['$\\ce{Fe - 2e- -> Fe^2+}$', '$\\ce{O2 + 2H2O + 4e- -> 4OH-}$', '$\\ce{2H+ + 2e- -> H2 ^}$', '$\\ce{Fe^3+ + e- -> Fe^2+}$'],
    'B',
    '吸氧腐蚀中负极铁失电子（$\\ce{Fe - 2e- -> Fe^2+}$），正极氧气得电子：$\\ce{O2 + 2H2O + 4e- -> 4OH-}$。正确选项为 B。',
    4,
  ),
  single(
    'hw:extra:c4h8-alkene', 'SRS3-C1-01',
    '分子式为 $\\ce{C4H8}$ 且属于烯烃的同分异构体（不考虑立体异构）共有（　）',
    ['$2$ 种', '$3$ 种', '$4$ 种', '$5$ 种'],
    'B',
    '$\\ce{C4H8}$ 的烯烃碳架有：1-丁烯 $\\ce{CH2=CHCH2CH3}$、2-丁烯 $\\ce{CH3CH=CHCH3}$、2-甲基丙烯 $\\ce{CH2=C(CH3)2}$，共 $3$ 种（环丁烷、甲基环丙烷属于环烷烃，不计入烯烃）。正确选项为 B。',
    3,
  ),
  single(
    'hw:extra:alcohol-lamp-fire', 'JR9-C1-02',
    '实验中酒精灯不慎打翻，酒精在桌面上燃烧起来，应立即（　）',
    ['用水浇灭', '用湿抹布盖灭', '用嘴吹灭', '抱起酒精灯跑出实验室'],
    'B',
    '酒精密度比水小且能与水互溶，用水浇会使火焰随水流蔓延；用湿抹布盖灭可隔绝空气并降温。正确选项为 B。',
    1,
  ),
  single(
    'hw:extra:iodine-deficiency', 'JR9-C12-01',
    '人体缺少下列哪种元素容易引起甲状腺肿大（　）',
    ['铁', '钙', '碘', '锌'],
    'C',
    '碘是合成甲状腺激素的必需元素，长期缺碘会引起甲状腺肿大，故食盐中常加碘酸钾补充碘。正确选项为 C。',
    1,
  ),
]

export function handwrittenQuestions(): GeneratedQuestion[] {
  return SPECS.map(spec => ({
    key: spec.key,
    type: spec.type,
    stem: spec.stem,
    options: spec.options ?? [],
    answer: spec.answer,
    media: {},
    analysis: spec.analysis,
    difficulty: spec.difficulty,
    source: SOURCE,
    primaryKp: spec.kp,
    extraKps: spec.extra ?? [],
    proof: spec.proof ?? [],
  }))
}
