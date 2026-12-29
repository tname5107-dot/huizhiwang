/**
 * 参数化题目生成器
 *
 * 每一道题的数值都由本文件的函数算出（配平用线性方程组、摩尔与浓度用计量关系、
 * pH 用一元二次方程、电子排布用构造原理、VSEPR 用价层电子对数、同分异构用树枚举），
 * 解析中出现的数字全部来自同一组计算结果，杜绝「答案与解析各写一套」。
 */
import {
  balanceEquation,
  createRng,
  fixed,
  molarMass,
  parseFormula,
  pick,
  randInt,
  sciTex,
  shuffle,
  sig3,
  singleFromOptions,
  type GeneratedQuestion,
} from './chem.js'

const SOURCE = '汇知网·参数化生成器'

// ── 小工具 ───────────────────────────────────────────────────
function balancedBody(reactants: string[], products: string[], coeffs: number[]): string {
  const term = (formula: string, coeff: number) => (coeff === 1 ? formula : `${coeff}${formula}`)
  const left = reactants.map((f, i) => term(f, coeffs[i])).join(' + ')
  const right = products.map((f, i) => term(f, coeffs[reactants.length + i])).join(' + ')
  return `${left} -> ${right}`
}

function alkaneFormula(n: number): string {
  return n === 1 ? 'CH4' : `C${n}H${2 * n + 2}`
}

function alkeneFormula(n: number): string {
  return n === 2 ? 'C2H4' : `C${n}H${2 * n}`
}

function alcoholFormula(n: number): string {
  return n === 1 ? 'CH3OH' : `C${n}H${2 * n + 1}OH`
}

function envelope(
  key: string,
  base: Omit<GeneratedQuestion, 'key' | 'source' | 'options' | 'media' | 'extraKps'> &
    Partial<Pick<GeneratedQuestion, 'options' | 'media' | 'extraKps'>>,
): GeneratedQuestion {
  return {
    key,
    source: SOURCE,
    options: base.options ?? [],
    media: base.media ?? {},
    extraKps: base.extraKps ?? [],
    type: base.type,
    stem: base.stem,
    answer: base.answer,
    analysis: base.analysis,
    difficulty: base.difficulty,
    primaryKp: base.primaryKp,
    proof: base.proof,
  }
}

// ── 1. 化学方程式配平 ───────────────────────────────────────
interface RedoxTemplate {
  id: string
  reactants: string[]
  products: string[]
  asks: number[]
  difficulty: number
  hint: string
}

const REDOX_TEMPLATES: RedoxTemplate[] = [
  { id: 'fe2o3-co', reactants: ['Fe2O3', 'CO'], products: ['Fe', 'CO2'], asks: [1, 2, 3], difficulty: 3, hint: '先由氧原子确定 CO 与 CO2 的计量关系，再用铁、碳原子守恒校验' },
  { id: 'fe3o4-co', reactants: ['Fe3O4', 'CO'], products: ['Fe', 'CO2'], asks: [1, 2, 3], difficulty: 3, hint: '按氧原子守恒确定 CO 的系数，再由铁、碳原子守恒校验' },
  { id: 'al-hcl', reactants: ['Al', 'HCl'], products: ['AlCl3', 'H2'], asks: [0, 1, 3], difficulty: 3, hint: '先配氯原子，再用氢原子守恒确定 H2 的系数' },
  { id: 'nh3-o2', reactants: ['NH3', 'O2'], products: ['NO', 'H2O'], asks: [1, 2, 3], difficulty: 4, hint: '氮原子守恒固定 NH3 与 NO 的比例，再由氢、氧原子配平' },
  { id: 'h2s-o2', reactants: ['H2S', 'O2'], products: ['SO2', 'H2O'], asks: [0, 1, 2], difficulty: 3, hint: '硫、氢原子守恒确定 SO2 与 H2O，再配氧原子' },
  { id: 'kmno4-hcl', reactants: ['KMnO4', 'HCl'], products: ['KCl', 'MnCl2', 'Cl2', 'H2O'], asks: [1, 4, 5], difficulty: 5, hint: '先按钾、锰守恒确定 KCl 与 MnCl2，再用氯、氢、氧原子配平' },
  { id: 'cu-hno3', reactants: ['Cu', 'HNO3'], products: ['Cu(NO3)2', 'NO', 'H2O'], asks: [1, 3, 4], difficulty: 5, hint: '由铜、氮守恒联立，注意硝酸既作氧化剂又起酸的作用' },
  { id: 'fe-o2', reactants: ['Fe', 'O2'], products: ['Fe3O4'], asks: [0, 1, 2], difficulty: 3, hint: '先由铁原子守恒确定 Fe 的系数，再配氧原子' },
  { id: 'al-fe2o3', reactants: ['Al', 'Fe2O3'], products: ['Al2O3', 'Fe'], asks: [0, 1, 2, 3], difficulty: 3, hint: '铝热反应：铝与氧结合生成 Al2O3，铁被还原' },
  { id: 'na2o2-h2o', reactants: ['Na2O2', 'H2O'], products: ['NaOH', 'O2'], asks: [1, 2, 3], difficulty: 4, hint: '先由钠守恒确定 NaOH，再由氢、氧原子守恒配平' },
  { id: 'fe2o3-h2so4', reactants: ['Fe2O3', 'H2SO4'], products: ['Fe2(SO4)3', 'H2O'], asks: [1, 2, 3], difficulty: 3, hint: '由硫酸根守恒确定 H2SO4，再由氢原子配平水' },
  { id: 'al2o3-hcl', reactants: ['Al2O3', 'HCl'], products: ['AlCl3', 'H2O'], asks: [1, 2, 3], difficulty: 3, hint: '由铝守恒确定 AlCl3，再由氢、氧原子配平' },
  { id: 'nahco3-heat', reactants: ['NaHCO3'], products: ['Na2CO3', 'H2O', 'CO2'], asks: [0, 1, 2], difficulty: 2, hint: '碳酸氢钠受热分解，按钠、碳、氢原子守恒配平' },
  { id: 'mno2-hcl', reactants: ['MnO2', 'HCl'], products: ['MnCl2', 'Cl2', 'H2O'], asks: [1, 3, 4], difficulty: 5, hint: '锰、氧守恒确定 MnCl2 与 H2O，再由氯、氢原子配平' },
  { id: 'p4-o2', reactants: ['P4', 'O2'], products: ['P2O5'], asks: [1, 2], difficulty: 2, hint: '先配氧原子，再检验磷原子是否守恒' },
  { id: 'fe-h2o', reactants: ['Fe', 'H2O'], products: ['Fe3O4', 'H2'], asks: [0, 1, 2, 3], difficulty: 4, hint: '高温下铁与水蒸气反应，由铁、氧守恒确定 Fe 与 H2O' },
]

function generateBalancing(rng: () => number): GeneratedQuestion[] {
  void rng
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) throw new Error(`配平题题干重复：${q.stem}`)
    seen.add(q.stem)
    result.push(q)
  }

  const combustion = (tag: string, formula: string, n: number, kp: string, extra: string[], difficulty: number) => {
    const reactants = [formula, 'O2']
    const products = ['CO2', 'H2O']
    const coeffs = balanceEquation(reactants, products)
    const blanks = [1, 2, 3].map(i => String(coeffs[i]))
    const askText = ['O2', 'CO2', 'H2O'].map(name => `$\\ce{${name}}$ 的系数为____`).join('，')
    const hydrogen = parseFormula(formula).H
    push(
      envelope(`balance:${tag}:${n}`, {
        type: 'fill',
        stem: `配平化学方程式：$\\ce{${formula} + O2 -> CO2 + H2O}$。\n\n配平后，${askText}。`,
        answer: { blanks },
        analysis: `设 $\\ce{${formula}}$ 的系数为 $1$：它含 $${n}$ 个碳原子、$${hydrogen}$ 个氢原子，故 $\\ce{CO2}$ 的系数为 $${coeffs[2]}$、$\\ce{H2O}$ 的系数为 $${coeffs[3]}$；生成物中氧原子共 $${coeffs[2]}\\times2+${coeffs[3]}=${2 * coeffs[2] + coeffs[3]}$ 个，故 $\\ce{O2}$ 的系数为 $${coeffs[1]}$。配平结果：$\\ce{${balancedBody(reactants, products, coeffs)}}$（各物质系数依次为 $${coeffs.join(':')}$）。`,
        difficulty,
        primaryKp: kp,
        extraKps: extra,
        proof: [coeffs.join(':')],
      }),
    )
  }

  for (let n = 1; n <= 8; n += 1) {
    const formula = alkaneFormula(n)
    combustion('alkane', formula, n, 'JR9-C5-02', ['JR9-C5-01', 'SRS3-C2-01'], n <= 3 ? 2 : n <= 5 ? 3 : 4)
  }
  for (let n = 1; n <= 4; n += 1) {
    const formula = alcoholFormula(n)
    combustion('alcohol', formula, n, 'JR9-C5-02', ['SRS3-C3-01'], n <= 2 ? 3 : 4)
  }
  for (let n = 2; n <= 5; n += 1) {
    const formula = alkeneFormula(n)
    combustion('alkene', formula, n, 'JR9-C5-02', ['SRS3-C2-01'], 3)
  }

  let variant = 0
  while (result.length < 40 && variant < 200) {
    const template = REDOX_TEMPLATES[variant % REDOX_TEMPLATES.length]
    variant += 1
    const coeffs = balanceEquation(template.reactants, template.products)
    const species = [...template.reactants, ...template.products]
    // 同一模板会被用到两次：第二轮换一组系数提问，保证题干不重复
    const pass = Math.floor((variant - 1) / REDOX_TEMPLATES.length)
    const askIdx =
      pass === 0 ? template.asks.slice(0, 3) : [...template.asks].reverse().slice(0, 2)
    const blanks = askIdx.map(i => String(coeffs[i]))
    const askText = askIdx.map(i => `$\\ce{${species[i]}}$ 的系数为____`).join('，')
    push(
      envelope(`balance:${template.id}:${variant}`, {
        type: 'fill',
        stem: `配平化学方程式：$\\ce{${template.reactants.join(' + ')} -> ${template.products.join(' + ')}}$。\n\n配平后，${askText}。`,
        answer: { blanks },
        analysis: `${template.hint}。设 $\\ce{${template.reactants[0]}}$ 的系数为 $${coeffs[0]}$，按原子守恒依次解得各系数，配平结果为 $\\ce{${balancedBody(template.reactants, template.products, coeffs)}}$（各物质系数依次为 $${coeffs.join(':')}$）。`,
        difficulty: template.difficulty,
        primaryKp: 'JR9-C5-02',
        extraKps: ['SRB1-C1-02', 'SRB2-C3-02'],
        proof: [coeffs.join(':')],
      }),
    )
  }
  return result
}

// ── 2. 物质的量与摩尔计算 ────────────────────────────────────
const MOLE_SUBSTANCES: { formula: string; gas: boolean }[] = [
  { formula: 'H2O', gas: false },
  { formula: 'CO2', gas: true },
  { formula: 'NaCl', gas: false },
  { formula: 'O2', gas: true },
  { formula: 'N2', gas: true },
  { formula: 'CH4', gas: true },
  { formula: 'CaCO3', gas: false },
  { formula: 'NaOH', gas: false },
  { formula: 'Fe2O3', gas: false },
  { formula: 'CuSO4', gas: false },
  { formula: 'KMnO4', gas: false },
  { formula: 'Al2O3', gas: false },
  { formula: 'NH4NO3', gas: false },
  { formula: 'SO2', gas: true },
  { formula: 'Cl2', gas: true },
  { formula: 'HCl', gas: true },
  { formula: 'H2SO4', gas: false },
  { formula: 'C6H12O6', gas: false },
  { formula: 'Na2CO3', gas: false },
  { formula: 'MgO', gas: false },
]

const MOLE_REACTIONS: { reactants: string[]; products: string[]; given: number; target: number }[] = [
  { reactants: ['Al', 'HCl'], products: ['AlCl3', 'H2'], given: 0, target: 3 },
  { reactants: ['Fe', 'H2SO4'], products: ['FeSO4', 'H2'], given: 0, target: 3 },
  { reactants: ['CaCO3'], products: ['CaO', 'CO2'], given: 0, target: 2 },
  { reactants: ['CH4', 'O2'], products: ['CO2', 'H2O'], given: 0, target: 2 },
  { reactants: ['Fe2O3', 'CO'], products: ['Fe', 'CO2'], given: 0, target: 2 },
  { reactants: ['NaHCO3'], products: ['Na2CO3', 'H2O', 'CO2'], given: 0, target: 3 },
  { reactants: ['Mg', 'O2'], products: ['MgO'], given: 0, target: 2 },
  { reactants: ['H2', 'Cl2'], products: ['HCl'], given: 0, target: 2 },
]

function generateMole(rng: () => number): GeneratedQuestion[] {
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) return // 参数撞车时跳过，由 i 递增继续取下一组参数
    seen.add(q.stem)
    result.push(q)
  }

  for (let i = 0; result.length < 40 && i < 400; i += 1) {
    const mode = i % 3
    const substance = MOLE_SUBSTANCES[i % MOLE_SUBSTANCES.length]
    const M = molarMass(substance.formula)

    if (mode === 0) {
      const targetMoles = pick(rng, [0.05, 0.1, 0.2, 0.25, 0.5, 1])
      const mass = Math.round(targetMoles * M * 100) / 100
      const n = mass / M
      const nText = sig3(n)
      const moleculeText = sciTex(n * 6.02e23)
      const atomCount = Object.values(parseFormula(substance.formula)).reduce((a, b) => a + b, 0)
      const thirdText = substance.gas ? sig3(n * 22.4) : sciTex(n * atomCount * 6.02e23)
      const thirdAsk = substance.gas
        ? '标准状况下该气体的体积为____$\\text{L}$'
        : '所含原子总数为____'
      const thirdExplain = substance.gas
        ? `标准状况下 $V=nV_m=${nText}\\times22.4=${thirdText}\\ \\text{L}$`
        : `原子总数 $=n\\times${atomCount}\\times N_A=${nText}\\times${atomCount}\\times6.02\\times10^{23}=${thirdText}$`
      push(
        envelope(`mole:mass:${i}`, {
          type: 'calc',
          stem: `现取 $${mass}\\ \\text{g}$ 物质 $\\ce{${substance.formula}}$（$M(\\ce{${substance.formula}})=${sig3(M)}\\ \\text{g/mol}$）。\n\n（1）其物质的量为____$\\text{mol}$；\n（2）所含分子数约为____；\n（3）${thirdAsk}。`,
          answer: { blanks: [nText, `$${moleculeText}$`, substance.gas ? thirdText : `$${thirdText}$`] },
          analysis: `由化学式 $\\ce{${substance.formula}}$ 求得摩尔质量 $M=${sig3(M)}\\ \\text{g/mol}$。由 $n=\\dfrac{m}{M}$ 得 $n=\\dfrac{${mass}}{${sig3(M)}}=${nText}\\ \\text{mol}$；分子数 $N=nN_A=${nText}\\times6.02\\times10^{23}=${moleculeText}$；${thirdExplain}。`,
          difficulty: 3,
          primaryKp: 'SRB1-C2-04',
          extraKps: ['JR9-C5-03', 'SRB1-C2-01'],
          proof: [nText, moleculeText, thirdText],
        }),
      )
      continue
    }

    if (mode === 1) {
      if (!substance.gas) continue
      const volume = pick(rng, [2.24, 4.48, 5.6, 11.2, 22.4, 1.12, 8.96])
      const n = volume / 22.4
      const nText = sig3(n)
      const massText = sig3(n * M)
      push(
        envelope(`mole:gas:${i}`, {
          type: 'calc',
          stem: `标准状况下，$${volume}\\ \\text{L}$ 气体 $\\ce{${substance.formula}}$。\n\n（1）其物质的量为____$\\text{mol}$；\n（2）其质量为____$\\text{g}$。`,
          answer: { blanks: [nText, massText] },
          analysis: `标准状况下气体摩尔体积 $V_m=22.4\\ \\text{L/mol}$，故 $n=\\dfrac{V}{V_m}=\\dfrac{${volume}}{22.4}=${nText}\\ \\text{mol}$；又 $M(\\ce{${substance.formula}})=${sig3(M)}\\ \\text{g/mol}$，所以 $m=nM=${nText}\\times${sig3(M)}=${massText}\\ \\text{g}$。`,
          difficulty: 2,
          primaryKp: 'SRB1-C2-04',
          extraKps: ['JR9-C5-03'],
          proof: [nText, massText],
        }),
      )
      continue
    }

    const reaction = MOLE_REACTIONS[i % MOLE_REACTIONS.length]
    const species = [...reaction.reactants, ...reaction.products]
    const coeffs = balanceEquation(reaction.reactants, reaction.products)
    const givenAmount = pick(rng, [0.1, 0.2, 0.25, 0.4, 0.5, 1])
    const ratio = coeffs[reaction.target] / coeffs[reaction.given]
    const targetAmount = givenAmount * ratio
    const targetMass = targetAmount * molarMass(species[reaction.target])
    const amountText = sig3(targetAmount)
    const massText = sig3(targetMass)
    const givenFormula = species[reaction.given]
    const targetFormula = species[reaction.target]
    const singleReactant = reaction.reactants.length === 1
    const condition = singleReactant
      ? `将 $${givenAmount}\\ \\text{mol}$ $\\ce{${givenFormula}}$ 充分加热分解`
      : `将 $${givenAmount}\\ \\text{mol}$ $\\ce{${givenFormula}}$ 与足量 $\\ce{${species[reaction.given + 1]}}$ 充分反应`
    push(
      envelope(`mole:stoich:${i}`, {
        type: 'calc',
        stem: `${condition}（反应为 $\\ce{${balancedBody(reaction.reactants, reaction.products, coeffs)}}$）。\n\n（1）生成 $\\ce{${targetFormula}}$ 的物质的量为____$\\text{mol}$；\n（2）生成 $\\ce{${targetFormula}}$ 的质量为____$\\text{g}$。`,
        answer: { blanks: [amountText, massText] },
        analysis: `由配平后的方程式 $\\ce{${balancedBody(reaction.reactants, reaction.products, coeffs)}}$ 可知，$\\ce{${givenFormula}}$ 与 $\\ce{${targetFormula}}$ 的计量数之比为 $${coeffs[reaction.given]}:${coeffs[reaction.target]}$，故 $n(\\ce{${targetFormula}})=${givenAmount}\\times\\dfrac{${coeffs[reaction.target]}}{${coeffs[reaction.given]}}=${amountText}\\ \\text{mol}$；$m=nM=${amountText}\\times${sig3(molarMass(targetFormula))}=${massText}\\ \\text{g}$。`,
        difficulty: 3,
        primaryKp: 'JR9-C5-03',
        extraKps: ['SRB1-C2-04', 'SRS1-C2-02'],
        proof: [amountText, massText],
      }),
    )
  }
  return result
}

// ── 3. 溶液浓度与稀释 ───────────────────────────────────────
function generateSolution(rng: () => number): GeneratedQuestion[] {
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) return
    seen.add(q.stem)
    result.push(q)
  }

  const solids = ['NaOH', 'NaCl', 'Na2CO3', 'CuSO4', 'KNO3', 'KCl']
  const liquids = [
    { formula: 'H2SO4', w: 98, rho: 1.84 },
    { formula: 'H2SO4', w: 49, rho: 1.39 },
    { formula: 'HNO3', w: 63, rho: 1.38 },
    { formula: 'HCl', w: 36.5, rho: 1.19 },
    { formula: 'NaOH', w: 20, rho: 1.22 },
  ]

  for (let i = 0; result.length < 30 && i < 400; i += 1) {
    const mode = i % 3

    if (mode === 0) {
      const formula = solids[i % solids.length]
      const M = molarMass(formula)
      const targetMoles = pick(rng, [0.1, 0.2, 0.25, 0.5, 1])
      const mass = Math.round(targetMoles * M * 100) / 100
      const volume = pick(rng, [200, 250, 500, 1000])
      const nText = sig3(mass / M)
      const n = Number(nText)
      const cText = sig3(n / (volume / 1000))
      const c = Number(cText)
      const aliquot = 25
      const aliquotText = sig3(c * (aliquot / 1000))
      push(
        envelope(`solution:prepare:${i}`, {
          type: 'calc',
          stem: `将 $${mass}\\ \\text{g}$ $\\ce{${formula}}$ 固体完全溶于水，配成 $${volume}\\ \\text{mL}$ 溶液。\n\n（1）该溶液的物质的量浓度为____$\\text{mol/L}$；\n（2）取出 $${aliquot}.00\\ \\text{mL}$ 该溶液，其中溶质的物质的量为____$\\text{mol}$。`,
          answer: { blanks: [cText, aliquotText] },
          analysis: `$n=\\dfrac{m}{M}=\\dfrac{${mass}}{${sig3(M)}}=${nText}\\ \\text{mol}$，溶液体积 $V=${volume}\\ \\text{mL}=${sig3(volume / 1000)}\\ \\text{L}$，故 $c=\\dfrac{n}{V}=${cText}\\ \\text{mol/L}$。溶液是均一的，取出的 $${aliquot}.00\\ \\text{mL}$ 中溶质的物质的量与体积成正比：$n'=cV'=${cText}\\times${sig3(aliquot / 1000)}=${aliquotText}\\ \\text{mol}$。`,
          difficulty: 3,
          primaryKp: 'SRB1-C2-03',
          extraKps: ['JR9-C9-03'],
          proof: [cText, aliquotText],
        }),
      )
      continue
    }

    if (mode === 1) {
      const conc = pick(rng, [18.4, 9.2, 2, 0.5])
      const volume = pick(rng, [100, 250, 500])
      const dilute = pick(rng, [10, 50, 100])
      const cText = sig3(conc / dilute)
      const factorText = String(dilute)
      push(
        envelope(`solution:dilute:${i}`, {
          type: 'calc',
          stem: `取 $${volume}\\ \\text{mL}$ 浓度为 $${conc}\\ \\text{mol/L}$ 的溶液，加水稀释至 $${volume * dilute}\\ \\text{mL}$。\n\n（1）稀释后溶液的物质的量浓度为____$\\text{mol/L}$；\n（2）稀释倍数为____（填最简整数）。`,
          answer: { blanks: [cText, factorText] },
          analysis: `稀释前后溶质的物质的量不变：$c_1V_1=c_2V_2$，故 $c_2=\\dfrac{c_1V_1}{V_2}=\\dfrac{${conc}\\times${volume}}{${volume * dilute}}=${cText}\\ \\text{mol/L}$。体积由 $${volume}\\ \\text{mL}$ 变为 $${volume * dilute}\\ \\text{mL}$，稀释倍数为 $${factorText}$ 倍。`,
          difficulty: 2,
          primaryKp: 'SRB1-C2-03',
          extraKps: ['JR9-C9-03', 'CG-ANA-C1-01'],
          proof: [cText, factorText],
        }),
      )
      continue
    }

    const liquid = liquids[i % liquids.length]
    const M = molarMass(liquid.formula)
    const cText = sig3((1000 * liquid.rho * liquid.w) / M / 100)
    const c = Number(cText)
    const takeVolume = pick(rng, [10, 25, 50])
    const finalVolume = takeVolume * 10
    const dilutedText = sig3((c * takeVolume) / finalVolume)
    push(
      envelope(`solution:fraction:${i}`, {
        type: 'calc',
        stem: `某 $\\ce{${liquid.formula}}$ 溶液的质量分数为 $${liquid.w}\\%$，密度为 $${liquid.rho}\\ \\text{g/cm}^3$（$M(\\ce{${liquid.formula}})=${sig3(M)}\\ \\text{g/mol}$）。\n\n（1）该溶液的物质的量浓度为____$\\text{mol/L}$；\n（2）取 $${takeVolume}.0\\ \\text{mL}$ 该溶液稀释至 $${finalVolume}\\ \\text{mL}$，所得溶液浓度为____$\\text{mol/L}$。`,
        answer: { blanks: [cText, dilutedText] },
        analysis: `取 $1\\ \\text{L}$ 该溶液：质量 $m=1000\\rho=1000\\times${liquid.rho}=${sig3(1000 * liquid.rho)}\\ \\text{g}$，溶质质量 $m_{\\text{质}}=1000\\rho w=${sig3(10 * liquid.rho * liquid.w)}\\ \\text{g}$，故 $c=\\dfrac{1000\\rho w}{M}=${cText}\\ \\text{mol/L}$。稀释时 $c_1V_1=c_2V_2$，得 $c_2=\\dfrac{${cText}\\times${takeVolume}}{${finalVolume}}=${dilutedText}\\ \\text{mol/L}$。`,
        difficulty: 3,
        primaryKp: 'SRB1-C2-03',
        extraKps: ['JR9-C9-03', 'CG-ANA-C1-01'],
        proof: [cText, dilutedText],
      }),
    )
  }
  return result
}

// ── 4. pH 与 Ka ────────────────────────────────────────────
const WEAK_ACIDS = [
  { name: '醋酸', formula: 'CH3COOH', ka: 1.8e-5, kaTex: '1.8\\times10^{-5}' },
  { name: '甲酸', formula: 'HCOOH', ka: 1.8e-4, kaTex: '1.8\\times10^{-4}' },
  { name: '氢氟酸', formula: 'HF', ka: 6.8e-4, kaTex: '6.8\\times10^{-4}' },
  { name: '次氯酸', formula: 'HClO', ka: 3.0e-8, kaTex: '3.0\\times10^{-8}' },
  { name: '苯甲酸', formula: 'C6H5COOH', ka: 6.3e-5, kaTex: '6.3\\times10^{-5}' },
]

function generatePh(rng: () => number): GeneratedQuestion[] {
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) return
    seen.add(q.stem)
    result.push(q)
  }

  for (let i = 0; result.length < 35 && i < 400; i += 1) {
    const mode = i % 4

    if (mode === 0) {
      const acid = WEAK_ACIDS[i % WEAK_ACIDS.length]
      const c = pick(rng, [0.1, 0.01, 0.05, 0.2])
      const exact = (-acid.ka + Math.sqrt(acid.ka ** 2 + 4 * acid.ka * c)) / 2
      const xShown = Number(exact.toPrecision(3))
      const phText = fixed(-Math.log10(xShown), 2)
      const alphaText = sig3((xShown / c) * 100)
      const xText = sciTex(xShown)
      push(
        envelope(`ph:weak:${i}`, {
          type: 'calc',
          stem: `常温下，${acid.name}（$\\ce{${acid.formula}}$，一元弱酸）的电离常数 $K_a=${acid.kaTex}$。现有 $${sig3(c)}\\ \\text{mol/L}$ 的 ${acid.name}溶液。\n\n（1）该溶液的 pH 约为____；\n（2）电离度 $\\alpha$ 约为____%。`,
          answer: { blanks: [phText, `${alphaText}%`] },
          analysis: `设电离出的 $c(\\ce{H+})=x$，由 $\\ce{HA <=> H+ + A-}$ 得 $K_a=\\dfrac{x^2}{c-x}$，整理为 $x^2+K_ax-K_ac=0$。代入 $K_a=${acid.kaTex}$、$c=${sig3(c)}$ 解得 $x\\approx${xText}\\ \\text{mol/L}$，故 $\\mathrm{pH}=-\\lg[\\ce{H+}]\\approx${phText}$；电离度 $\\alpha=\\dfrac{x}{c}\\times100\\%=\\dfrac{${xText}}{${sig3(c)}}\\times100\\%\\approx${alphaText}\\%$。`,
          difficulty: 4,
          primaryKp: 'SRS1-C3-01',
          extraKps: ['SRS1-C3-02', 'CG-ANA-C1-01'],
          proof: [phText, alphaText],
        }),
      )
      continue
    }

    if (mode === 1) {
      const acid = WEAK_ACIDS[0]
      const acidConc = pick(rng, [0.1, 0.2])
      const saltConc = pick(rng, [0.05, 0.1, 0.2])
      const pka = -Math.log10(acid.ka)
      const ph = pka + Math.log10(saltConc / acidConc)
      const phText = fixed(ph, 2)
      const hText = sciTex(10 ** -ph)
      push(
        envelope(`ph:buffer:${i}`, {
          type: 'calc',
          stem: `常温下，$\\ce{CH3COOH}$ 的 $K_a=1.8\\times10^{-5}$。由 $${sig3(acidConc)}\\ \\text{mol/L}$ $\\ce{CH3COOH}$ 与 $${sig3(saltConc)}\\ \\text{mol/L}$ $\\ce{CH3COONa}$ 组成的缓冲溶液。\n\n（1）该溶液的 pH 约为____；\n（2）其中 $c(\\ce{H+})$ 约为____$\\text{mol/L}$。`,
          answer: { blanks: [phText, `$${hText}$`] },
          analysis: `$\\mathrm{p}K_a=-\\lg(1.8\\times10^{-5})=${fixed(pka, 3)}$。由缓冲溶液公式 $\\mathrm{pH}=\\mathrm{p}K_a+\\lg\\dfrac{c(\\ce{A-})}{c(\\ce{HA})}=${fixed(pka, 3)}+\\lg\\dfrac{${sig3(saltConc)}}{${sig3(acidConc)}}=${phText}$；再由 $c(\\ce{H+})=10^{-\\mathrm{pH}}=${hText}\\ \\text{mol/L}$。`,
          difficulty: 5,
          primaryKp: 'SRS1-C3-01',
          extraKps: ['SRS1-C3-02', 'CG-ANA-C1-01'],
          proof: [phText, hText],
        }),
      )
      continue
    }

    if (mode === 2) {
      const acid = i % 8 === 2
      const c = pick(rng, [0.01, 0.05, 0.1])
      const diluted = c / 1000
      const originalPh = acid ? -Math.log10(c) : 14 + Math.log10(c)
      const ph = acid ? -Math.log10(diluted) : 14 + Math.log10(diluted)
      const originalText = fixed(originalPh, 2)
      const phText = fixed(ph, 2)
      const name = acid ? '盐酸' : '氢氧化钠'
      const analysis = acid
        ? `盐酸是强酸，完全电离：原溶液 $c(\\ce{H+})=${sig3(c)}\\ \\text{mol/L}$，$\\mathrm{pH}=-\\lg${sig3(c)}=${originalText}$。稀释 $1000$ 倍后 $c(\\ce{H+})=${sciTex(diluted)}\\ \\text{mol/L}$，$\\mathrm{pH}=${phText}$（强酸每稀释 $10$ 倍 pH 增大 $1$）。`
        : `氢氧化钠是强碱，完全电离：原溶液 $c(\\ce{OH-})=${sig3(c)}\\ \\text{mol/L}$，$\\mathrm{pOH}=-\\lg${sig3(c)}=${fixed(-Math.log10(c), 2)}$，$\\mathrm{pH}=14-\\mathrm{pOH}=${originalText}$。稀释 $1000$ 倍后 $c(\\ce{OH-})=${sciTex(diluted)}\\ \\text{mol/L}$，$\\mathrm{pOH}=${fixed(-Math.log10(diluted), 2)}$，$\\mathrm{pH}=${phText}$。`
      push(
        envelope(`ph:dilute:${i}`, {
          type: 'calc',
          stem: `常温下，将 $${sig3(c)}\\ \\text{mol/L}$ 的${name}（强${acid ? '酸' : '碱'}）稀释 $1000$ 倍。\n\n（1）原溶液的 pH 为____；\n（2）稀释后溶液的 pH 为____。`,
          answer: { blanks: [originalText, phText] },
          analysis,
          difficulty: 4,
          primaryKp: 'SRS1-C3-02',
          extraKps: ['JR9-C10-02', 'CG-ANA-C1-01'],
          proof: [originalText, phText],
        }),
      )
      continue
    }

    const ph = pick(rng, [2.5, 3, 3.5, 4, 5, 11, 12])
    const hText = sciTex(10 ** -ph)
    const ohText = sciTex(1e-14 / 10 ** -ph)
    push(
      envelope(`ph:fromph:${i}`, {
        type: 'calc',
        stem: `常温下，某溶液的 pH 为 $${ph}$。\n\n（1）该溶液中 $c(\\ce{H+})$ 约为____$\\text{mol/L}$；\n（2）该溶液中 $c(\\ce{OH-})$ 约为____$\\text{mol/L}$。`,
        answer: { blanks: [`$${hText}$`, `$${ohText}$`] },
        analysis: `由 $\\mathrm{pH}=-\\lg c(\\ce{H+})$ 得 $c(\\ce{H+})=10^{-\\mathrm{pH}}=10^{-${ph}}=${hText}\\ \\text{mol/L}$；再由常温下 $K_w=c(\\ce{H+})\\cdot c(\\ce{OH-})=1.0\\times10^{-14}$，得 $c(\\ce{OH-})=\\dfrac{1.0\\times10^{-14}}{${hText}}=${ohText}\\ \\text{mol/L}$。`,
        difficulty: 3,
        primaryKp: 'SRS1-C3-02',
        extraKps: ['JR9-C10-02'],
        proof: [hText, ohText],
      }),
    )
  }
  return result
}

// ── 5. 化合价与氧化数 ──────────────────────────────────────
interface OxSpecies {
  formula: string
  target: string
  name: string
}

const OX_SPECIES: OxSpecies[] = [
  { formula: 'KMnO4', target: 'Mn', name: '锰' },
  { formula: 'K2Cr2O7', target: 'Cr', name: '铬' },
  { formula: 'H2SO4', target: 'S', name: '硫' },
  { formula: 'HNO3', target: 'N', name: '氮' },
  { formula: 'NaClO', target: 'Cl', name: '氯' },
  { formula: 'KClO3', target: 'Cl', name: '氯' },
  { formula: 'K2FeO4', target: 'Fe', name: '铁' },
  { formula: 'Na2S2O3', target: 'S', name: '硫' },
  { formula: 'MnO2', target: 'Mn', name: '锰' },
  { formula: 'CrO3', target: 'Cr', name: '铬' },
  { formula: 'H2O2', target: 'O', name: '氧' },
  { formula: 'Na2O2', target: 'O', name: '氧' },
  { formula: 'NaH', target: 'H', name: '氢' },
  { formula: 'CaH2', target: 'H', name: '氢' },
  { formula: 'OF2', target: 'O', name: '氧' },
  { formula: 'KIO3', target: 'I', name: '碘' },
  { formula: 'NaNO2', target: 'N', name: '氮' },
  { formula: 'P4', target: 'P', name: '磷' },
  { formula: 'S8', target: 'S', name: '硫' },
  { formula: 'O3', target: 'O', name: '氧' },
  { formula: 'K2MnO4', target: 'Mn', name: '锰' },
  { formula: 'NH4Cl', target: 'N', name: '氮' },
  { formula: 'Ca(ClO)2', target: 'Cl', name: '氯' },
  { formula: 'K2CrO4', target: 'Cr', name: '铬' },
  { formula: 'PbO2', target: 'Pb', name: '铅' },
  { formula: 'SnCl2', target: 'Sn', name: '锡' },
  { formula: 'FeCl3', target: 'Fe', name: '铁' },
  { formula: 'CuCl2', target: 'Cu', name: '铜' },
  { formula: 'ZnO', target: 'Zn', name: '锌' },
  { formula: 'Mg3N2', target: 'N', name: '氮' },
  { formula: 'Ca3P2', target: 'P', name: '磷' },
  { formula: 'AlN', target: 'N', name: '氮' },
  { formula: 'Na2S', target: 'S', name: '硫' },
  { formula: 'KBr', target: 'Br', name: '溴' },
  { formula: 'KH', target: 'H', name: '氢' },
  { formula: 'BaO2', target: 'O', name: '氧' },
]

const ALKALI = ['Li', 'Na', 'K', 'Rb', 'Cs']
const ALKALINE = ['Be', 'Mg', 'Ca', 'Sr', 'Ba']
const HALOGEN = ['Cl', 'Br', 'I']
const PEROXIDES = ['H2O2', 'Na2O2', 'K2O2', 'BaO2', 'CaO2']

/** 按常见规则求出目标元素的化合价（目标元素本身不预置，全部由代数和算出） */
export function computeOxidationState(formula: string, target: string): number {
  const counts = parseFormula(formula)
  if (Object.keys(counts).length === 1) return 0

  const known: Record<string, number> = {}
  const hasO = (counts.O ?? 0) > 0
  const hasF = (counts.F ?? 0) > 0

  if (hasF) known.F = -1
  if (hasO) known.O = hasF ? 2 : PEROXIDES.includes(formula) ? -1 : -2
  for (const el of ALKALI) if ((counts[el] ?? 0) > 0) known[el] = 1
  for (const el of ALKALINE) if ((counts[el] ?? 0) > 0) known[el] = 2
  if ((counts.Al ?? 0) > 0) known.Al = 3
  if ((counts.H ?? 0) > 0) {
    const metalHydride = [...ALKALI, ...ALKALINE].some(el => (counts[el] ?? 0) > 0)
    known.H = metalHydride && !hasO && !hasF ? -1 : 1
  }
  if (!hasO) {
    for (const el of HALOGEN) if ((counts[el] ?? 0) > 0) known[el] = -1
  }

  delete known[target]
  if (Object.keys(known).length === 0) {
    throw new Error(`无法从规则推出 ${formula} 中 ${target} 的化合价`)
  }

  let sum = 0
  for (const [el, count] of Object.entries(counts)) {
    if (el === target) continue
    if (!(el in known)) throw new Error(`${formula} 中缺少 ${el} 的已知化合价`)
    sum += known[el] * count
  }
  return -sum / counts[target]
}

/** 生成「已知元素化合价代数和为零」的式子（跳过目标元素） */
function oxidationHint(formula: string, target: string): string {
  const counts = parseFormula(formula)
  const parts: string[] = []
  for (const [el, count] of Object.entries(counts)) {
    if (el === target) continue
    let value: number | undefined
    if (el === 'F') value = -1
    else if (el === 'O') value = counts.F ? 2 : PEROXIDES.includes(formula) ? -1 : -2
    else if (ALKALI.includes(el)) value = 1
    else if (ALKALINE.includes(el)) value = 2
    else if (el === 'Al') value = 3
    else if (el === 'H') {
      const metalHydride = [...ALKALI, ...ALKALINE].some(item => (counts[item] ?? 0) > 0)
      value = metalHydride && !counts.O && !counts.F ? -1 : 1
    } else if (HALOGEN.includes(el) && !counts.O) value = -1
    if (value === undefined) continue
    const signedValue = value > 0 ? `+${value}` : `${value}`
    parts.push(count === 1 ? `(${signedValue})` : `${count}\\times(${signedValue})`)
  }
  return parts.join(' + ')
}

function generateOxidation(rng: () => number): GeneratedQuestion[] {
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) return
    seen.add(q.stem)
    result.push(q)
  }

  const total = 35
  for (let i = 0; i < total; i += 1) {
    const species = OX_SPECIES[i % OX_SPECIES.length]
    const value = computeOxidationState(species.formula, species.target)
    if (!Number.isInteger(value)) throw new Error(`化合价不是整数：${species.formula} 中 ${species.target}`)
    const valueText = value > 0 ? `+${value}` : `${value}`
    const hint = oxidationHint(species.formula, species.target)
    const targetCount = parseFormula(species.formula)[species.target]
    const equation =
      hint.length > 0
        ? `${hint} + ${targetCount === 1 ? '' : `${targetCount}`}x = 0`
        : `${targetCount === 1 ? '' : `${targetCount}`}x = 0`

    if (i % 5 === 0 || i % 5 === 3) {
      push(
        envelope(`oxidation:fill:${i}`, {
          type: 'fill',
          stem: `已知 $\\ce{${species.formula}}$ 中各元素化合价的代数和为零（$\\ce{F}$ 为 $-1$，$\\ce{O}$ 通常为 $-2$）。\n\n其中${species.name}元素（$\\ce{${species.target}}$）的化合价为____。`,
          answer: { blanks: [`$${valueText}$`] },
          analysis: `设${species.name}元素（$\\ce{${species.target}}$）的化合价为 $x$。由化合价代数和为零得 $${equation}$，解得 $x=${valueText}$。`,
          difficulty: species.formula.length > 6 ? 4 : 2,
          primaryKp: 'JR9-C3-02',
          extraKps: ['SRB1-C1-02', 'CG-INO-C1-04'],
          proof: [valueText],
        }),
      )
      continue
    }

    const distractors = [value + 1, value - 1, value + 2, value - 2, value + 3]
      .filter(v => v !== value)
      .slice(0, 3)
      .map(v => `$${v > 0 ? `+${v}` : v}$`)
    const { options, answer, correctKey } = singleFromOptions(rng, `$${valueText}$`, distractors)
    push(
      envelope(`oxidation:single:${i}`, {
        type: 'single',
        stem: `在 $\\ce{${species.formula}}$ 中，${species.name}元素（$\\ce{${species.target}}$）的化合价为（　）`,
        options,
        answer,
        analysis: `设${species.name}元素的化合价为 $x$。由 $${equation}$ 解得 $x=${valueText}$，故正确选项为 ${correctKey}。`,
        difficulty: species.formula.length > 6 ? 4 : 2,
        primaryKp: 'JR9-C3-02',
        extraKps: ['SRB1-C1-02', 'CG-INO-C1-04'],
        proof: [valueText],
      }),
    )
  }
  return result
}

// ── 6. 电子排布 ────────────────────────────────────────────
const ORBITAL_ORDER: { label: string; n: number; l: string; cap: number }[] = [
  { label: '1s', n: 1, l: 's', cap: 2 },
  { label: '2s', n: 2, l: 's', cap: 2 },
  { label: '2p', n: 2, l: 'p', cap: 6 },
  { label: '3s', n: 3, l: 's', cap: 2 },
  { label: '3p', n: 3, l: 'p', cap: 6 },
  { label: '4s', n: 4, l: 's', cap: 2 },
  { label: '3d', n: 3, l: 'd', cap: 10 },
  { label: '4p', n: 4, l: 'p', cap: 6 },
  { label: '5s', n: 5, l: 's', cap: 2 },
  { label: '4d', n: 4, l: 'd', cap: 10 },
  { label: '5p', n: 5, l: 'p', cap: 6 },
  { label: '6s', n: 6, l: 's', cap: 2 },
  { label: '5d', n: 5, l: 'd', cap: 10 },
  { label: '6p', n: 6, l: 'p', cap: 6 },
]

const CONFIG_EXCEPTIONS: Record<number, Record<string, number>> = {
  24: { '3d': 5, '4s': 1 },
  29: { '3d': 10, '4s': 1 },
  41: { '4d': 4, '5s': 1 },
  42: { '4d': 5, '5s': 1 },
  44: { '4d': 7, '5s': 1 },
  45: { '4d': 8, '5s': 1 },
  46: { '4d': 10, '5s': 0 },
  47: { '4d': 10, '5s': 1 },
  78: { '5d': 9, '6s': 1 },
  79: { '5d': 10, '6s': 1 },
}

const ELEMENT_SYMBOLS: Record<number, string> = {
  1: 'H', 2: 'He', 3: 'Li', 4: 'Be', 5: 'B', 6: 'C', 7: 'N', 8: 'O', 9: 'F', 10: 'Ne',
  11: 'Na', 12: 'Mg', 13: 'Al', 14: 'Si', 15: 'P', 16: 'S', 17: 'Cl', 18: 'Ar', 19: 'K', 20: 'Ca',
  21: 'Sc', 22: 'Ti', 23: 'V', 24: 'Cr', 25: 'Mn', 26: 'Fe', 27: 'Co', 28: 'Ni', 29: 'Cu', 30: 'Zn',
  31: 'Ga', 32: 'Ge', 33: 'As', 34: 'Se', 35: 'Br', 36: 'Kr', 37: 'Rb', 38: 'Sr', 39: 'Y', 40: 'Zr',
  41: 'Nb', 42: 'Mo', 43: 'Tc', 44: 'Ru', 45: 'Rh', 46: 'Pd', 47: 'Ag', 48: 'Cd', 49: 'In', 50: 'Sn',
  51: 'Sb', 52: 'Te', 53: 'I', 54: 'Xe',
}

const NOBLE_CORES: { z: number; label: string }[] = [
  { z: 2, label: 'He' },
  { z: 10, label: 'Ne' },
  { z: 18, label: 'Ar' },
  { z: 36, label: 'Kr' },
  { z: 54, label: 'Xe' },
]

interface Subshell {
  label: string
  n: number
  l: string
  electrons: number
}

function buildConfig(z: number): Subshell[] {
  const subshells: Subshell[] = ORBITAL_ORDER.map(o => ({ label: o.label, n: o.n, l: o.l, electrons: 0 }))
  let remaining = z
  for (const orbital of ORBITAL_ORDER) {
    if (remaining <= 0) break
    const electrons = Math.min(orbital.cap, remaining)
    subshells.find(s => s.label === orbital.label)!.electrons = electrons
    remaining -= electrons
  }
  if (remaining !== 0) throw new Error(`电子数未能排完：Z=${z}`)
  const exception = CONFIG_EXCEPTIONS[z]
  if (exception) {
    for (const [label, electrons] of Object.entries(exception)) {
      const entry = subshells.find(s => s.label === label)
      if (!entry) throw new Error(`例外排布引用了不存在的轨道：${label}`)
      entry.electrons = electrons
    }
  }
  return subshells.filter(s => s.electrons > 0)
}

function unpairedElectrons(shells: Subshell[]): number {
  return shells.reduce((acc, s) => {
    const cap = ORBITAL_ORDER.find(o => o.label === s.label)!.cap
    return acc + Math.min(s.electrons, cap - s.electrons)
  }, 0)
}

function configTex(shells: Subshell[]): string {
  return shells.map(s => `${s.label}^{${s.electrons}}`).join('\\;')
}

function valenceShells(shells: Subshell[]): Subshell[] {
  const nmax = Math.max(...shells.map(s => s.n))
  const order: Record<string, number> = { s: 0, p: 1, d: 2, f: 3 }
  return shells
    .filter(s => (s.n === nmax && (s.l === 's' || s.l === 'p')) || (s.n === nmax - 1 && s.l === 'd'))
    .sort((a, b) => a.n - b.n || order[a.l] - order[b.l])
}

function periodicPosition(shells: Subshell[]): { period: number; groupLabel: string } {
  const nmax = Math.max(...shells.map(s => s.n))
  const outerSP = shells.filter(s => s.n === nmax).reduce((acc, s) => acc + s.electrons, 0)
  const dCount = shells.find(s => s.n === nmax - 1 && s.l === 'd')?.electrons ?? 0
  const fCount = shells.find(s => s.n === nmax - 2 && s.l === 'f')?.electrons ?? 0

  let group: number
  if (fCount > 0) group = 3
  else if (dCount > 0) group = dCount + outerSP
  else if (outerSP <= 2) group = outerSP
  else group = 10 + outerSP

  const groupLabels: Record<number, string> = {
    1: 'ⅠA', 2: 'ⅡA', 3: 'ⅢB', 4: 'ⅣB', 5: 'ⅤB', 6: 'ⅥB', 7: 'ⅦB',
    8: 'Ⅷ', 9: 'Ⅷ', 10: 'Ⅷ', 11: 'ⅠB', 12: 'ⅡB', 13: 'ⅢA', 14: 'ⅣA',
    15: 'ⅤA', 16: 'ⅥA', 17: 'ⅦA', 18: '0',
  }
  return { period: nmax, groupLabel: groupLabels[group] ?? String(group) }
}

function nobleCoreAbbreviation(z: number, shells: Subshell[]): string {
  const core = [...NOBLE_CORES].reverse().find(item => item.z < z)
  if (!core) return configTex(shells)
  const coreShells = buildConfig(core.z)
  const remaining = shells
    .map(s => ({ ...s, electrons: s.electrons - (coreShells.find(c => c.label === s.label)?.electrons ?? 0) }))
    .filter(s => s.electrons > 0)
  return `[${core.label}]\\;${configTex(remaining)}`
}

const CHINESE_NUM = ['', '一', '二', '三', '四', '五', '六', '七']

function generateElectronConfig(rng: () => number): GeneratedQuestion[] {
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) return
    seen.add(q.stem)
    result.push(q)
  }

  const candidates = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 42, 47, 50, 53, 54]

  for (let i = 0; result.length < 30 && i < 400; i += 1) {
    const z = candidates[i % candidates.length]
    const symbol = ELEMENT_SYMBOLS[z]
    const shells = buildConfig(z)
    const unpaired = unpairedElectrons(shells)
    const valenceText = configTex(valenceShells(shells))
    const { period, groupLabel } = periodicPosition(shells)
    const mode = i % 3

    if (mode === 0) {
      push(
        envelope(`config:valence:${i}`, {
          type: 'fill',
          stem: `基态 $\\ce{${symbol}}$ 原子（$Z=${z}$）的价电子排布式为____，未成对电子数为____。`,
          answer: { blanks: [`$${valenceText}$`, String(unpaired)] },
          analysis: `按构造原理，$\\ce{${symbol}}$（$Z=${z}$）的核外电子排布式为 $${configTex(shells)}$，价电子排布式为 $${valenceText}$。按洪特规则逐个轨道填充后，未成对电子数为 $${unpaired}$。`,
          difficulty: 4,
          primaryKp: 'SRS2-C1-01',
          extraKps: ['SRS2-C1-02', 'CG-INO-C1-02', 'CG-STR-C1-01'],
          proof: [valenceText, String(unpaired)],
        }),
      )
      continue
    }

    if (mode === 1) {
      const correct = `${CHINESE_NUM[period]}周期第${groupLabel}族`
      const wrong = shuffle(rng, [
        `${CHINESE_NUM[period]}周期第${groupLabel === 'ⅠA' ? 'ⅡA' : 'ⅠA'}族`,
        `${CHINESE_NUM[period - 1]}周期第${groupLabel}族`,
        `${CHINESE_NUM[period + 1]}周期第${groupLabel}族`,
      ])
      const { options, answer, correctKey } = singleFromOptions(rng, correct, wrong)
      const valenceElectrons = valenceShells(shells).reduce((acc, s) => acc + s.electrons, 0)
      push(
        envelope(`config:position:${i}`, {
          type: 'single',
          stem: `基态 $\\ce{${symbol}}$ 原子（$Z=${z}$）在元素周期表中的位置是（　）`,
          options,
          answer,
          analysis: `$\\ce{${symbol}}$ 的电子排布式为 $${configTex(shells)}$，最大能层为第 $${period}$ 层，价电子数为 $${valenceElectrons}$，故位于${CHINESE_NUM[period]}周期第${groupLabel}族。正确选项为 ${correctKey}。`,
          difficulty: 4,
          primaryKp: 'SRS2-C1-02',
          extraKps: ['SRS2-C1-01', 'CG-INO-C1-02'],
          proof: [correct],
        }),
      )
      continue
    }

    const abbreviated = nobleCoreAbbreviation(z, shells)
    push(
      envelope(`config:abbrev:${i}`, {
        type: 'fill',
        stem: `写出基态 $\\ce{${symbol}}$ 原子（$Z=${z}$）的简化电子排布式（用稀有气体原子实表示）：____。`,
        answer: { blanks: [`$${abbreviated}$`] },
        analysis: `$\\ce{${symbol}}$ 的电子排布式为 $${configTex(shells)}$。用与它最接近的稀有气体原子实简写，得到 $${abbreviated}$。`,
        difficulty: 4,
        primaryKp: 'SRS2-C1-01',
        extraKps: ['CG-STR-C1-01', 'CG-INO-C1-02'],
        proof: [abbreviated],
      }),
    )
  }
  return result
}

// ── 7. VSEPR / 杂化 ────────────────────────────────────────
interface VseprSpecies {
  formula: string
  central: string
  bonds: number
  lonePairs: number
}

const VSEPR_SPECIES: VseprSpecies[] = [
  { formula: 'CO2', central: 'C', bonds: 2, lonePairs: 0 },
  { formula: 'CS2', central: 'C', bonds: 2, lonePairs: 0 },
  { formula: 'BeCl2', central: 'Be', bonds: 2, lonePairs: 0 },
  { formula: 'SO2', central: 'S', bonds: 2, lonePairs: 1 },
  { formula: 'H2O', central: 'O', bonds: 2, lonePairs: 2 },
  { formula: 'H2S', central: 'S', bonds: 2, lonePairs: 2 },
  { formula: 'BF3', central: 'B', bonds: 3, lonePairs: 0 },
  { formula: 'SO3', central: 'S', bonds: 3, lonePairs: 0 },
  { formula: 'CO3^2-', central: 'C', bonds: 3, lonePairs: 0 },
  { formula: 'NO3^-', central: 'N', bonds: 3, lonePairs: 0 },
  { formula: 'CH4', central: 'C', bonds: 4, lonePairs: 0 },
  { formula: 'CCl4', central: 'C', bonds: 4, lonePairs: 0 },
  { formula: 'SiH4', central: 'Si', bonds: 4, lonePairs: 0 },
  { formula: 'NH4^+', central: 'N', bonds: 4, lonePairs: 0 },
  { formula: 'NH3', central: 'N', bonds: 3, lonePairs: 1 },
  { formula: 'PCl3', central: 'P', bonds: 3, lonePairs: 1 },
  { formula: 'H3O^+', central: 'O', bonds: 3, lonePairs: 1 },
  { formula: 'PCl5', central: 'P', bonds: 5, lonePairs: 0 },
  { formula: 'SF4', central: 'S', bonds: 4, lonePairs: 1 },
  { formula: 'ClF3', central: 'Cl', bonds: 3, lonePairs: 2 },
  { formula: 'XeF2', central: 'Xe', bonds: 2, lonePairs: 3 },
  { formula: 'SF6', central: 'S', bonds: 6, lonePairs: 0 },
  { formula: 'BrF5', central: 'Br', bonds: 5, lonePairs: 1 },
  { formula: 'XeF4', central: 'Xe', bonds: 4, lonePairs: 2 },
]

// 键对与孤对共同决定构型：key = 价层电子对数-孤电子对数
const GEOMETRY: Record<string, string> = {
  '2-0': '直线形',
  '3-0': '平面三角形',
  '3-1': 'V 形',
  '4-0': '正四面体形',
  '4-1': '三角锥形',
  '4-2': 'V 形',
  '5-0': '三角双锥形',
  '5-1': '变形四面体（跷跷板形）',
  '5-2': 'T 形',
  '5-3': '直线形',
  '6-0': '正八面体形',
  '6-1': '四方锥形',
  '6-2': '平面正方形',
}

function hybridLabel(steric: number): string {
  const map: Record<number, string> = { 2: 'sp', 3: 'sp^2', 4: 'sp^3', 5: 'sp^3d', 6: 'sp^3d^2' }
  const value = map[steric]
  if (!value) throw new Error(`未知价层电子对数：${steric}`)
  return value
}

function geometryOf(steric: number, lonePairs: number): string {
  const value = GEOMETRY[`${steric}-${lonePairs}`]
  if (!value) throw new Error(`未知构型组合：${steric}-${lonePairs}`)
  return value
}

function polarityOf(steric: number, lonePairs: number): string {
  if (lonePairs === 0) return '非极性分子'
  if (steric === 6 && lonePairs === 2) return '非极性分子'
  if (steric === 5 && lonePairs === 3) return '非极性分子'
  return '极性分子'
}

function generateVsepr(rng: () => number): GeneratedQuestion[] {
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) return
    seen.add(q.stem)
    result.push(q)
  }
  const geometryPool = [...new Set(Object.values(GEOMETRY))]

  for (let i = 0; result.length < 30 && i < 400; i += 1) {
    const species = VSEPR_SPECIES[i % VSEPR_SPECIES.length]
    const steric = species.bonds + species.lonePairs
    const hybrid = hybridLabel(steric)
    const geometry = geometryOf(steric, species.lonePairs)
    const polarity = polarityOf(steric, species.lonePairs)
    // 24 个粒子先各出一题，再追加 6 个极性判断题，保证题干不重复
    const mode = i < VSEPR_SPECIES.length ? i % 3 : 1

    if (mode === 0) {
      push(
        envelope(`vsepr:fill:${i}`, {
          type: 'fill',
          stem: `$\\ce{${species.formula}}$ 中，中心原子 $\\ce{${species.central}}$ 的杂化方式为____，该粒子的空间构型为____。`,
          answer: { blanks: [`$${hybrid}$`, geometry] },
          analysis: `中心原子 $\\ce{${species.central}}$ 形成 $${species.bonds}$ 个 $\\sigma$ 键，另有 $${species.lonePairs}$ 对孤电子对，价层电子对数 $=${species.bonds}+${species.lonePairs}=${steric}$，故采取 $${hybrid}$ 杂化；去掉孤电子对后，空间构型为${geometry}。`,
          difficulty: steric <= 4 ? 3 : 5,
          primaryKp: 'SRS2-C2-01',
          extraKps: ['SRS2-C2-02', 'CG-INO-C1-03', 'CG-INO-C3-01'],
          proof: [hybrid, geometry],
        }),
      )
      continue
    }

    if (mode === 1) {
      push(
        envelope(`vsepr:polarity:${i}`, {
          type: 'fill',
          stem: `$\\ce{${species.formula}}$ 中中心原子 $\\ce{${species.central}}$ 的价层电子对数为____，空间构型为____，该粒子属于____（填「极性分子」或「非极性分子」）。`,
          answer: { blanks: [String(steric), geometry, polarity] },
          analysis: `价层电子对数 $=${species.bonds}+${species.lonePairs}=${steric}$，对应构型为${geometry}。${polarity === '非极性分子' ? '各键的极性相互抵消（中心原子无孤电子对或构型高度对称），正负电荷中心重合，故为非极性分子' : '孤电子对使各键的极性不能相互抵消，正负电荷中心不重合，故为极性分子'}。`,
          difficulty: steric <= 4 ? 4 : 5,
          primaryKp: 'SRS2-C2-01',
          extraKps: ['SRS2-C2-02', 'CG-INO-C1-03'],
          proof: [String(steric), geometry, polarity],
        }),
      )
      continue
    }

    const distractors = shuffle(rng, geometryPool.filter(item => item !== geometry)).slice(0, 3)
    const { options, answer, correctKey } = singleFromOptions(rng, geometry, distractors)
    push(
      envelope(`vsepr:single:${i}`, {
        type: 'single',
        stem: `$\\ce{${species.formula}}$ 的空间构型为（　）`,
        options,
        answer,
        analysis: `中心原子 $\\ce{${species.central}}$ 的价层电子对数 $=${species.bonds}+${species.lonePairs}=${steric}$，杂化方式为 $${hybrid}$，去掉孤电子对后得到的空间构型为${geometry}，正确选项为 ${correctKey}。`,
        difficulty: steric <= 4 ? 3 : 5,
        primaryKp: 'SRS2-C2-01',
        extraKps: ['SRS2-C2-02', 'CG-INO-C1-03'],
        proof: [geometry],
      }),
    )
  }
  return result
}

// ── 8. 同分异构体计数（树枚举）───────────────────────────────
interface TreeNode {
  children: TreeNode[]
}

const rootedMemo = new Map<string, TreeNode[]>()

function rootedTrees(size: number, maxChildren: number): TreeNode[] {
  const memoKey = `${size}:${maxChildren}`
  const cached = rootedMemo.get(memoKey)
  if (cached) return cached
  if (size === 1) return [{ children: [] }]
  if (maxChildren === 0) return []

  const pool: { tree: TreeNode; size: number; code: string }[] = []
  const seenCode = new Set<string>()
  for (let childSize = 1; childSize < size; childSize += 1) {
    for (const child of rootedTrees(childSize, 3)) {
      const code = rootedCode(child)
      if (seenCode.has(code)) continue
      seenCode.add(code)
      pool.push({ tree: child, size: childSize, code })
    }
  }
  pool.sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))

  const results: TreeNode[] = []
  const chosen: { tree: TreeNode; size: number; code: string }[] = []
  const walk = (startIndex: number, remaining: number) => {
    if (remaining === 0) {
      results.push({ children: chosen.map(item => item.tree) })
      return
    }
    if (chosen.length === maxChildren) return
    for (let i = startIndex; i < pool.length; i += 1) {
      const item = pool[i]
      if (item.size > remaining) continue
      chosen.push(item)
      walk(i, remaining - item.size)
      chosen.pop()
    }
  }
  walk(0, size - 1)
  rootedMemo.set(memoKey, results)
  return results
}

function rootedCode(node: TreeNode): string {
  return `(${node.children.map(rootedCode).sort().join('')})`
}

function toAdjacency(node: TreeNode): number[][] {
  const adjacency: number[][] = []
  const visit = (current: TreeNode): number => {
    const index = adjacency.length
    adjacency.push([])
    for (const child of current.children) {
      const childIndex = visit(child)
      adjacency[index].push(childIndex)
      adjacency[childIndex].push(index)
    }
    return index
  }
  visit(node)
  return adjacency
}

function canonicalCode(node: TreeNode, labelAt = -1): string {
  const adjacency = toAdjacency(node)
  let best = ''
  for (let root = 0; root < adjacency.length; root += 1) {
    const encode = (v: number, parent: number): string => {
      const children = adjacency[v]
        .filter(u => u !== parent)
        .map(u => encode(u, v))
        .sort()
      return `(${children.join('')})${v === labelAt ? '*' : ''}`
    }
    const code = encode(root, -1)
    if (best === '' || code < best) best = code
  }
  return best
}

function alkaneIsomers(n: number): TreeNode[] {
  const map = new Map<string, TreeNode>()
  for (const tree of rootedTrees(n, 4)) {
    const code = canonicalCode(tree)
    if (!map.has(code)) map.set(code, tree)
  }
  return [...map.values()]
}

function monochloroCount(tree: TreeNode): number {
  const adjacency = toAdjacency(tree)
  const codes = new Set<string>()
  for (let v = 0; v < adjacency.length; v += 1) {
    if (adjacency[v].length >= 4) continue
    codes.add(canonicalCode(tree, v))
  }
  return codes.size
}

const ISOMER_ASSERT: Record<number, number> = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 3, 6: 5, 7: 9, 8: 18, 9: 35 }
const MONOCHLORO_ASSERT: Record<number, number> = { 4: 4, 5: 8, 6: 17 }

function verifyIsomerEngine(): void {
  for (const [nText, expected] of Object.entries(ISOMER_ASSERT)) {
    const actual = alkaneIsomers(Number(nText)).length
    if (actual !== expected) throw new Error(`C${nText}H${2 * Number(nText) + 2} 同分异构体枚举错误：${actual} ≠ ${expected}`)
  }
  for (const [nText, expected] of Object.entries(MONOCHLORO_ASSERT)) {
    const total = alkaneIsomers(Number(nText)).reduce((acc, tree) => acc + monochloroCount(tree), 0)
    if (total !== expected) throw new Error(`C${nText}H${2 * Number(nText) + 2} 一氯代物枚举错误：${total} ≠ ${expected}`)
  }
}

function generateIsomers(rng: () => number): GeneratedQuestion[] {
  verifyIsomerEngine()
  const result: GeneratedQuestion[] = []
  const seen = new Set<string>()
  const push = (q: GeneratedQuestion) => {
    if (seen.has(q.stem)) return
    seen.add(q.stem)
    result.push(q)
  }

  for (let n = 4; n <= 9; n += 1) {
    const count = alkaneIsomers(n).length
    const formula = `C${n}H${2 * n + 2}`
    if (n % 2 === 0) {
      push(
        envelope(`isomer:count:${n}`, {
          type: 'fill',
          stem: `分子式为 $\\ce{${formula}}$ 的烷烃，其同分异构体（不考虑立体异构）共有____种。`,
          answer: { blanks: [String(count)] },
          analysis: `按碳架（碳链异构）逐一列举 $\\ce{${formula}}$ 的全部结构，去重后共 $${count}$ 种互不相同的碳架，故同分异构体有 $${count}$ 种。`,
          difficulty: n <= 5 ? 3 : 4,
          primaryKp: 'SRS3-C1-01',
          extraKps: ['SRS3-C1-04', 'CG-ORG-C1-03'],
          proof: [String(count)],
        }),
      )
      continue
    }
    const distractors = [count - 1, count + 1, count + 2, count + 3]
      .filter(v => v > 0 && v !== count)
      .slice(0, 3)
      .map(String)
    const { options, answer, correctKey } = singleFromOptions(rng, String(count), distractors)
    push(
      envelope(`isomer:single:${n}`, {
        type: 'single',
        stem: `分子式为 $\\ce{${formula}}$ 的烷烃，其同分异构体（不考虑立体异构）共有（　）`,
        options,
        answer,
        analysis: `逐一列举 $\\ce{${formula}}$ 的碳架，去重后共 $${count}$ 种，故正确选项为 ${correctKey}。`,
        difficulty: n <= 5 ? 3 : 4,
        primaryKp: 'SRS3-C1-01',
        extraKps: ['SRS3-C1-04', 'CG-ORG-C1-03'],
        proof: [String(count)],
      }),
    )
  }

  for (const n of [4, 5, 6]) {
    const total = alkaneIsomers(n).reduce((acc, tree) => acc + monochloroCount(tree), 0)
    const formula = `C${n}H${2 * n + 2}`
    push(
      envelope(`isomer:monochloro:${n}`, {
        type: 'fill',
        stem: `分子式为 $\\ce{${formula}}$ 的烷烃，其一氯代物（不考虑立体异构）共有____种。`,
        answer: { blanks: [String(total)] },
        analysis: `先写出 $\\ce{${formula}}$ 的全部碳架，再逐个碳原子分析其上氢原子的化学环境（对称性），把所有等价位置合并后共得到 $${total}$ 种一氯代物。`,
        difficulty: 4,
        primaryKp: 'SRS3-C1-01',
        extraKps: ['SRS3-C1-04', 'CG-ORG-C1-03'],
        proof: [String(total)],
      }),
    )
  }
  return result
}

// ── 9. 化学平衡三段式 ──────────────────────────────────────
function generateEquilibrium(rng: () => number): GeneratedQuestion[] {
  void rng
  const result: GeneratedQuestion[] = []
  const volumes = [2, 1]

  const so2Case = (x: number, volume: number) => {
    const cSo3 = x / volume
    const cSo2 = (2 - x) / volume
    const cO2 = (1 - x / 2) / volume
    const kText = sig3((cSo3 * cSo3) / (cSo2 * cSo2 * cO2))
    const conversionText = sig3((x / 2) * 100)
    result.push(
      envelope(`equilibrium:so2:${x}:${volume}`, {
        type: 'calc',
        stem: `一定温度下，在 $${volume}\\ \\text{L}$ 密闭容器中充入 $2\\ \\text{mol}$ $\\ce{SO2}$ 和 $1\\ \\text{mol}$ $\\ce{O2}$，发生反应 $\\ce{2SO2(g) + O2(g) <=> 2SO3(g)}$。达到平衡时，测得 $\\ce{SO3}$ 的物质的量为 $${x}\\ \\text{mol}$。\n\n（1）$\\ce{SO2}$ 的转化率为____；\n（2）该温度下的平衡常数 $K=$____。`,
        answer: { blanks: [`${conversionText}%`, kText] },
        analysis: `三段式（单位 mol）：$\\ce{SO2}$ 起始 $2$、转化 $${x}$、平衡 $${sig3(2 - x)}$；$\\ce{O2}$ 起始 $1$、转化 $${sig3(x / 2)}$、平衡 $${sig3(1 - x / 2)}$；$\\ce{SO3}$ 起始 $0$、生成 $${x}$、平衡 $${x}$。转化率 $=\\dfrac{${x}}{2}\\times100\\%=${conversionText}\\%$。容器体积 $${volume}\\ \\text{L}$，故 $c(\\ce{SO2})=${sig3(cSo2)}$、$c(\\ce{O2})=${sig3(cO2)}$、$c(\\ce{SO3})=${sig3(cSo3)}\\ \\text{mol/L}$，$K=\\dfrac{c^2(\\ce{SO3})}{c^2(\\ce{SO2})\\cdot c(\\ce{O2})}=\\dfrac{${sig3(cSo3)}^2}{${sig3(cSo2)}^2\\times${sig3(cO2)}}=${kText}$。`,
        difficulty: 5,
        primaryKp: 'SRS1-C2-02',
        extraKps: ['SRS1-C2-01', 'SRB2-C2-01'],
        proof: [conversionText, kText],
      }),
    )
  }

  const hiCase = (y: number, volume: number) => {
    const cHi = y / volume
    const cH2 = (1 - y / 2) / volume
    const kText = sig3((cHi * cHi) / (cH2 * cH2))
    const conversionText = sig3((y / 2) * 100)
    result.push(
      envelope(`equilibrium:hi:${y}:${volume}`, {
        type: 'calc',
        stem: `一定温度下，在 $${volume}\\ \\text{L}$ 密闭容器中加入 $1\\ \\text{mol}$ $\\ce{H2}$ 和 $1\\ \\text{mol}$ $\\ce{I2}$（气态），发生反应 $\\ce{H2(g) + I2(g) <=> 2HI(g)}$。达到平衡时，测得 $\\ce{HI}$ 的物质的量为 $${y}\\ \\text{mol}$。\n\n（1）$\\ce{H2}$ 的转化率为____；\n（2）该温度下的平衡常数 $K=$____。`,
        answer: { blanks: [`${conversionText}%`, kText] },
        analysis: `三段式（单位 mol）：$\\ce{H2}$、$\\ce{I2}$ 各起始 $1$、各转化 $${sig3(y / 2)}$、平衡 $${sig3(1 - y / 2)}$；$\\ce{HI}$ 起始 $0$、生成 $${y}$、平衡 $${y}$。转化率 $=\\dfrac{${sig3(y / 2)}}{1}\\times100\\%=${conversionText}\\%$。容器体积 $${volume}\\ \\text{L}$，$c(\\ce{HI})=${sig3(cHi)}$、$c(\\ce{H2})=${sig3(cH2)}\\ \\text{mol/L}$（$\\ce{I2}$ 与 $\\ce{H2}$ 相同），$K=\\dfrac{c^2(\\ce{HI})}{c(\\ce{H2})\\cdot c(\\ce{I2})}=\\dfrac{${sig3(cHi)}^2}{${sig3(cH2)}^2}=${kText}$。`,
        difficulty: 5,
        primaryKp: 'SRS1-C2-02',
        extraKps: ['SRS1-C2-01', 'SRB2-C2-01'],
        proof: [conversionText, kText],
      }),
    )
  }

  const pcl5Case = (alpha: number, volume: number) => {
    const cCl2 = (2 * alpha) / volume
    const cPCl5 = (2 * (1 - alpha)) / volume
    const kText = sig3((cCl2 * cCl2) / cPCl5)
    const alphaText = sig3(alpha * 100)
    result.push(
      envelope(`equilibrium:pcl5:${alpha}:${volume}`, {
        type: 'calc',
        stem: `一定温度下，在 $${volume}\\ \\text{L}$ 密闭容器中加入 $2\\ \\text{mol}$ $\\ce{PCl5}$，发生反应 $\\ce{PCl5(g) <=> PCl3(g) + Cl2(g)}$。达到平衡时，$\\ce{PCl5}$ 的转化率为 $${alphaText}\\%$。\n\n（1）平衡时 $\\ce{Cl2}$ 的浓度为____$\\text{mol/L}$；\n（2）该温度下的平衡常数 $K=$____。`,
        answer: { blanks: [sig3(cCl2), kText] },
        analysis: `$\\ce{PCl5}$ 转化量为 $2\\times${alphaText}\\%=${sig3(2 * alpha)}\\ \\text{mol}$，故平衡时 $n(\\ce{PCl5})=${sig3(2 - 2 * alpha)}\\ \\text{mol}$、$n(\\ce{PCl3})=n(\\ce{Cl2})=${sig3(2 * alpha)}\\ \\text{mol}$。容器体积 $${volume}\\ \\text{L}$，$c(\\ce{Cl2})=${sig3(cCl2)}$、$c(\\ce{PCl5})=${sig3(cPCl5)}\\ \\text{mol/L}$，$c(\\ce{PCl3})=c(\\ce{Cl2})$，$K=\\dfrac{c(\\ce{PCl3})\\cdot c(\\ce{Cl2})}{c(\\ce{PCl5})}=\\dfrac{${sig3(cCl2)}^2}{${sig3(cPCl5)}}=${kText}$。`,
        difficulty: 5,
        primaryKp: 'SRS1-C2-02',
        extraKps: ['SRS1-C2-01'],
        proof: [sig3(cCl2), kText],
      }),
    )
  }

  for (const x of [0.8, 1.0, 1.2, 1.4, 1.8]) for (const volume of volumes) so2Case(x, volume)
  for (const y of [1.2, 1.4, 1.6]) for (const volume of volumes) hiCase(y, volume)
  for (const alpha of [0.4, 0.5, 0.6]) for (const volume of volumes) pcl5Case(alpha, volume)
  return result
}

// ── 汇总 ───────────────────────────────────────────────────
export function generateAllQuestions(seed: number): GeneratedQuestion[] {
  const seeded = (salt: number) => createRng(seed + salt * 7919)
  return [
    ...generateBalancing(seeded(1)),
    ...generateMole(seeded(2)),
    ...generateSolution(seeded(3)),
    ...generatePh(seeded(4)),
    ...generateOxidation(seeded(5)),
    ...generateElectronConfig(seeded(6)),
    ...generateVsepr(seeded(7)),
    ...generateIsomers(seeded(8)),
    ...generateEquilibrium(seeded(9)),
  ]
}
