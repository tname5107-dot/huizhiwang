"""生成教学分子 3D 数据集（src/data/molecules3d.json）。

几何来源：RDKit ETKDGv3 嵌入 + MMFF94s 力场优化，坐标单位为 Å，
已按质心平移到原点并保留三位小数。前端只消费 JSON，不需要任何化学运行时。

用法：
    python scripts/generate-molecules-3d.py
"""

import json
from pathlib import Path

from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem, Descriptors, rdMolDescriptors

RDLogger.DisableLog("rdApp.*")

OUT = Path(__file__).resolve().parents[1] / "src" / "data" / "molecules3d.json"

# (id, 中文名, 英文名, 别名, SMILES, 分组, 标签, 教学备注)
MOLECULES = [
    # ── 基础（初中 / 必修）────────────────────────────────────
    ("h2", "氢气", "Hydrogen", ["氢分子"], "[H][H]", "basic", ["单质", "共价键"],
     "两个氢原子共用一对电子，键长约 74 pm，是最短的共价键。"),
    ("o2", "氧气", "Oxygen", ["氧分子"], "O=O", "basic", ["单质", "双键"],
     "O=O 双键，键能约 498 kJ/mol——这是氧气参与氧化反应时放热的原因。"),
    ("n2", "氮气", "Nitrogen", ["氮分子"], "N#N", "basic", ["单质", "三键"],
     "N≡N 三键键能高达 941 kJ/mol，所以氮气在常温下极不活泼。"),
    ("co", "一氧化碳", "Carbon monoxide", ["煤气"], "[C-]#[O+]", "basic", ["三键", "配位"],
     "C≡O 三键，碳端带孤对电子，是强配体，也是有毒气体。"),
    ("h2o", "水", "Water", ["水分子"], "O", "basic", ["sp3", "键角"],
     "V 形结构，∠H–O–H ≈ 104.5°：氧上两对孤对电子把键角压到四面体角以下。"),
    ("co2", "二氧化碳", "Carbon dioxide", ["干冰"], "O=C=O", "basic", ["sp", "直线形"],
     "碳为 sp 杂化，三个原子严格共直线，是非极性分子。"),
    ("ch4", "甲烷", "Methane", ["沼气"], "C", "basic", ["sp3", "正四面体"],
     "正四面体，∠H–C–H = 109.5°，sp³ 杂化的标准模型。"),
    ("nh3", "氨", "Ammonia", ["氨气"], "N", "basic", ["三角锥", "孤对电子"],
     "三角锥形，∠H–N–H ≈ 107°，孤对电子使键角略小于 109.5°。"),
    ("hcl", "氯化氢", "Hydrogen chloride", ["盐酸气体"], "Cl", "basic", ["极性", "共价键"],
     "直线形极性分子，溶于水完全电离生成盐酸。"),
    ("so2", "二氧化硫", "Sulfur dioxide", ["亚硫酸酐"], "O=S=O", "basic", ["sp2", "极性"],
     "V 形，∠O–S–O ≈ 119°，硫上仍有一对孤对电子。"),
    ("h2o2", "过氧化氢", "Hydrogen peroxide", ["双氧水"], "OO", "basic", ["过氧键", "二面角"],
     "O–O 单键可以自由旋转，H–O–O–H 二面角约 111°，不是平面分子。"),
    ("h2so4", "硫酸", "Sulfuric acid", ["浓硫酸"], "OS(=O)(=O)O", "basic", ["四面体", "强酸"],
     "硫为四面体构型，两个 S=O 与两个 S–O–H 共同构成强酸性。"),
    ("hno3", "硝酸", "Nitric acid", ["硝镪水"], "O[N+](=O)[O-]", "basic", ["平面", "共振"],
     "氮周围接近平面三角形，三个 N–O 键因共振而趋于均等。"),
    ("h3po4", "磷酸", "Phosphoric acid", ["正磷酸"], "OP(=O)(O)O", "basic", ["四面体", "三元酸"],
     "磷为四面体中心，三个羟基氢可分级电离。"),
    ("c2h6", "乙烷", "Ethane", ["二碳烷"], "CC", "basic", ["sp3", "构象"],
     "C–C 单键可自由旋转，交叉式比重叠式稳定约 12 kJ/mol。"),
    ("c2h4", "乙烯", "Ethylene", ["乙烯分子"], "C=C", "basic", ["sp2", "平面"],
     "六个原子共平面，C=C 不能旋转，是顺反异构的前提。"),
    ("c2h2", "乙炔", "Acetylene", ["电石气"], "C#C", "basic", ["sp", "直线形"],
     "四原子共直线，C≡C 键长约 120 pm。"),

    # ── 有机（高中选修 / 有机基础）──────────────────────────
    ("methanol", "甲醇", "Methanol", ["木醇"], "CO", "organic", ["官能团", "羟基"],
     "最简单的醇，C–O–H 键角约 108°，羟基氢可形成氢键。"),
    ("ethanol", "乙醇", "Ethanol", ["酒精"], "CCO", "organic", ["官能团", "羟基"],
     "羟基氢与氧上的孤对电子是形成分子间氢键的两个位点。"),
    ("dimethyl-ether", "二甲醚", "Dimethyl ether", ["甲醚"], "COC", "organic", ["同分异构", "醚键"],
     "与乙醇互为同分异构体，但无羟基氢，沸点明显更低。"),
    ("formaldehyde", "甲醛", "Formaldehyde", ["蚁醛"], "C=O", "organic", ["醛基", "平面"],
     "四个原子共平面，C=O 极性很强，是亲核加成的典型底物。"),
    ("acetaldehyde", "乙醛", "Acetaldehyde", ["醋醛"], "CC=O", "organic", ["醛基", "sp2"],
     "羰基碳为平面三角形，银镜反应与斐林反应的作用位点。"),
    ("acetone", "丙酮", "Acetone", ["二甲基酮"], "CC(C)=O", "organic", ["酮羰基", "sp2"],
     "最简单的酮，羰基两侧均为甲基，可与水任意比互溶。"),
    ("acetic-acid", "乙酸", "Acetic acid", ["醋酸"], "CC(=O)O", "organic", ["羧基", "氢键"],
     "羧基中 C=O 与 C–O 不等长，两个分子可形成双氢键二聚体。"),
    ("ethyl-acetate", "乙酸乙酯", "Ethyl acetate", ["醋酸乙酯"], "CCOC(C)=O", "organic", ["酯基", "同分异构"],
     "酯化反应产物，酯基近似平面，是重要的有机溶剂。"),
    ("chloroethane", "氯乙烷", "Chloroethane", ["乙基氯"], "CCCl", "organic", ["卤代烃", "SN2"],
     "C–Cl 键极性大，是 SN2 与 E2 反应的经典底物。"),
    ("bromoethane", "溴乙烷", "Bromoethane", ["乙基溴"], "CCBr", "organic", ["卤代烃", "SN2"],
     "C–Br 键比 C–Cl 更长更弱，水解与消去更易进行。"),
    ("methylamine", "甲胺", "Methylamine", ["一甲胺"], "CN", "organic", ["胺", "孤对电子"],
     "氮上孤对电子使甲胺显碱性，可与盐酸成盐。"),
    ("urea", "尿素", "Urea", ["碳酰胺"], "NC(N)=O", "organic", ["酰胺", "平面"],
     "酰胺氮的孤对电子与羰基共轭，使 C–N 键具有部分双键性质，结构接近平面。"),
    ("glycine", "甘氨酸", "Glycine", ["氨基乙酸"], "NCC(=O)O", "organic", ["氨基酸", "两性"],
     "最简单的氨基酸，无手性中心；水溶液中以两性离子形式存在。"),
    ("alanine", "丙氨酸", "Alanine", ["α-氨基丙酸"], "C[C@@H](N)C(=O)O", "organic", ["氨基酸", "手性"],
     "α 碳连接四个不同基团，是 L-构型的手性中心。"),
    ("lactic-acid", "乳酸", "Lactic acid", ["2-羟基丙酸"], "C[C@@H](O)C(=O)O", "organic", ["手性", "羟基酸"],
     "α 碳为手性中心，D/L 两种构型旋光方向相反。"),
    ("ethylene-glycol", "乙二醇", "Ethylene glycol", ["甘醇"], "OCCO", "organic", ["二元醇", "构象"],
     "两个羟基可分别形成氢键，分子内以对位交叉式最稳定。"),
    ("glycerol", "丙三醇", "Glycerol", ["甘油"], "OCC(O)CO", "organic", ["三元醇", "氢键"],
     "三个羟基构成强氢键网络，黏度大、可与水互溶。"),
    ("glucose", "葡萄糖", "Glucose", ["右旋糖"], "OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O", "organic",
     ["糖类", "椅式", "手性"],
     "吡喃六元环以椅式构象存在，环上有 5 个手性碳，是最重要的单糖。"),
    ("benzene", "苯", "Benzene", ["苯环"], "c1ccccc1", "organic", ["芳香", "平面"],
     "12 个原子严格共平面，六个 C–C 键完全等长（约 139 pm），键级 1.5。"),
    ("toluene", "甲苯", "Toluene", ["甲基苯"], "Cc1ccccc1", "organic", ["芳香", "取代基"],
     "甲基碳为 sp³，与苯环平面成四面体，可绕 C–C 轴旋转。"),
    ("phenol", "苯酚", "Phenol", ["石炭酸"], "Oc1ccccc1", "organic", ["芳香", "酚羟基"],
     "羟基氧的孤对电子与苯环共轭，使 O–H 更易电离，酸性强于醇。"),
    ("aniline", "苯胺", "Aniline", ["氨基苯"], "Nc1ccccc1", "organic", ["芳香", "苯胺"],
     "氨基氮的孤对电子进入苯环，碱性弱于氨。"),
    ("nitrobenzene", "硝基苯", "Nitrobenzene", ["硝基苯"], "O=[N+]([O-])c1ccccc1", "organic",
     ["芳香", "吸电子基"],
     "硝基为强吸电子基，主要使苯环上电子云密度降低（间位定位）。"),
    ("benzoic-acid", "苯甲酸", "Benzoic acid", ["安息香酸"], "OC(=O)c1ccccc1", "organic",
     ["芳香", "羧基"],
     "羧基与苯环共平面，共轭使酸性强于乙酸。"),
    ("styrene", "苯乙烯", "Styrene", ["乙烯基苯"], "C=Cc1ccccc1", "organic", ["芳香", "共轭"],
     "乙烯基与苯环共轭，是聚苯乙烯的单体。"),
    ("cyclopentane", "环戊烷", "Cyclopentane", [], "C1CCCC1", "organic", ["环烷", "构象"],
     "五元环不能保持平面，采用信封式构象以减小扭转张力。"),
    ("cyclohexane", "环己烷", "Cyclohexane", [], "C1CCCCC1", "organic", ["环烷", "椅式"],
     "椅式构象中所有键角接近 109.5°；轴向与赤道向 C–H 的差异是构象分析核心。"),
    ("cyclohexene", "环己烯", "Cyclohexene", [], "C1CCC=CC1", "organic", ["环烯", "sp2"],
     "双键两端为 sp²，六元环因双键而出现半椅式构象。"),

    # ── 进阶（大学有机 / 结构化学）──────────────────────────
    ("naphthalene", "萘", "Naphthalene", ["卫生球"], "c1ccc2ccccc2c1", "advanced",
     ["芳香", "稠环"],
     "两个苯环共用一条边，10 个碳共平面，共用边键长介于单双键之间。"),
    ("anthracene", "蒽", "Anthracene", [], "c1ccc2cc3ccccc3cc2c1", "advanced",
     ["芳香", "稠环"],
     "三个稠合苯环，中间环的芳香性最弱，常用于讲解 4n+2 规则。"),
    ("pyridine", "吡啶", "Pyridine", [], "c1ccncc1", "advanced", ["杂环", "芳香"],
     "氮取代苯中的一个 CH，氮上孤对电子在环平面内、不参与芳香体系，故显碱性。"),
    ("pyrrole", "吡咯", "Pyrrole", [], "c1cc[nH]c1", "advanced", ["杂环", "芳香"],
     "氮的孤对电子参与芳香六电子体系，因此吡咯几乎没有碱性。"),
    ("furan", "呋喃", "Furan", [], "c1ccoc1", "advanced", ["杂环", "芳香"],
     "五元含氧芳环，氧的一对孤对电子参与共轭。"),
    ("thiophene", "噻吩", "Thiophene", [], "c1ccsc1", "advanced", ["杂环", "芳香"],
     "含硫五元芳环，芳香性强于呋喃，是噻吩类药物的骨架。"),
    ("biphenyl", "联苯", "Biphenyl", [], "c1ccc(cc1)-c1ccccc1", "advanced",
     ["芳香", "二面角"],
     "两个苯环之间的单键可以旋转，固态下扭转约 45° 以缓解邻位氢的排斥。"),
    ("adamantane", "金刚烷", "Adamantane", [], "C1C2CC3CC1CC(C2)C3", "advanced",
     ["笼状", "sp3"],
     "四个桥头碳均为完美四面体，是最小的金刚石结构单元。"),
    ("aspirin", "阿司匹林", "Aspirin", ["乙酰水杨酸"], "CC(=O)Oc1ccccc1C(=O)O", "advanced",
     ["药物", "酯基", "羧基"],
     "乙酰氧基与羧基处于苯环邻位；水解后生成水杨酸与乙酸。"),
    ("caffeine", "咖啡因", "Caffeine", ["咖啡碱"], "CN1C=NC2=C1C(=O)N(C(=O)N2C)C", "advanced",
     ["生物碱", "平面"],
     "嘌呤骨架的两个稠环近似共平面，四个氮的碱性差异明显。"),
    ("vanillin", "香兰素", "Vanillin", ["香草醛"], "COc1cc(C=O)ccc1O", "advanced",
     ["芳香", "醛基"],
     "醛基、甲氧基与酚羟基共同决定其香气与抗氧化性。"),
    ("ibuprofen", "布洛芬", "Ibuprofen", ["异丁苯丙酸"], "CC(C)Cc1ccc(cc1)C(C)C(=O)O", "advanced",
     ["药物", "手性"],
     "羧基旁的 α 碳为手性中心，只有 S-构型具有主要药理活性。"),
    ("ascorbic-acid", "抗坏血酸", "Ascorbic acid", ["维生素C"], "OC[C@H](O)[C@H]1OC(=O)C(O)=C1O", "advanced",
     ["维生素", "烯二醇"],
     "五元内酯环上连有烯二醇结构，易被氧化为脱氢抗坏血酸。"),
    ("nicotinamide", "烟酰胺", "Nicotinamide", ["维生素B3"], "NC(=O)c1cccnc1", "advanced",
     ["维生素", "杂环"],
     "吡啶环 3 位连酰胺基，是 NAD⁺/NADP⁺ 的关键结构片段。"),
    ("menthol", "薄荷醇", "Menthol", ["薄荷脑"], "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O", "advanced",
     ["萜类", "椅式", "手性"],
     "环己烷椅式骨架上有三个手性中心，异丙基与羟基都倾向赤道向。"),
    ("camphor", "樟脑", "Camphor", ["莰酮"], "CC1(C2CCC1(C(=O)C2)C)C", "advanced",
     ["萜类", "桥环"],
     "双环[2.2.1]骨架，羰基被桥环固定在刚性环境中。"),
]


def build_atoms_and_bonds(mol: Chem.Mol):
    conf = mol.GetConformer()
    atoms = []
    for atom in mol.GetAtoms():
        pos = conf.GetAtomPosition(atom.GetIdx())
        atoms.append({
            "e": atom.GetSymbol(),
            "p": [round(pos.x, 3), round(pos.y, 3), round(pos.z, 3)],
        })

    order_map = {
        Chem.BondType.SINGLE: 1,
        Chem.BondType.DOUBLE: 2,
        Chem.BondType.TRIPLE: 3,
        Chem.BondType.AROMATIC: 1.5,
    }
    bonds = []
    for bond in mol.GetBonds():
        bonds.append([bond.GetBeginAtomIdx(), bond.GetEndAtomIdx(), order_map.get(bond.GetBondType(), 1)])
    return atoms, bonds


def center(atoms):
    n = len(atoms)
    cx = sum(a["p"][0] for a in atoms) / n
    cy = sum(a["p"][1] for a in atoms) / n
    cz = sum(a["p"][2] for a in atoms) / n
    for a in atoms:
        a["p"] = [round(a["p"][0] - cx, 3), round(a["p"][1] - cy, 3), round(a["p"][2] - cz, 3)]


def embed(smiles: str):
    base = Chem.MolFromSmiles(smiles)
    if base is None:
        raise ValueError(f"SMILES 无法解析: {smiles}")
    base = Chem.AddHs(base)

    # 少数小环 / 高张力分子在默认构象搜索里会触发 BFGS 内部断言，
    # 依次放宽初始坐标与构象策略后重试。
    attempts = []
    for seed, random_coords, use_small_ring in ((0xF00D, False, True), (42, True, True), (7, True, False)):
        params = AllChem.ETKDGv3()
        params.randomSeed = seed
        params.useRandomCoords = random_coords
        params.useSmallRingTorsions = use_small_ring
        attempts.append(params)

    for params in attempts:
        mol = Chem.Mol(base)
        mol.RemoveAllConformers()
        try:
            if AllChem.EmbedMolecule(mol, params) == 0:
                break
        except RuntimeError:
            continue
    else:
        raise ValueError(f"3D 嵌入失败: {smiles}")

    try:
        AllChem.MMFFOptimizeMolecule(mol, mmffVariant="MMFF94s", maxIters=2000)
    except Exception:  # noqa: BLE001
        try:
            AllChem.UFFOptimizeMolecule(mol, maxIters=2000)
        except Exception:  # noqa: BLE001
            pass
    return mol


def main():
    out = []
    failures = []
    for mid, name, name_en, aliases, smiles, group, tags, note in MOLECULES:
        try:
            mol = embed(smiles)
        except Exception as exc:  # noqa: BLE001
            failures.append((mid, str(exc)))
            continue

        atoms, bonds = build_atoms_and_bonds(mol)
        center(atoms)

        out.append({
            "id": mid,
            "name": name,
            "nameEn": name_en,
            "aliases": aliases,
            "smiles": smiles,
            "canonicalSmiles": Chem.MolToSmiles(Chem.RemoveHs(mol)),
            "formula": rdMolDescriptors.CalcMolFormula(mol),
            "mass": round(Descriptors.MolWt(mol), 1),
            "group": group,
            "tags": tags,
            "note": note,
            "atoms": atoms,
            "bonds": bonds,
        })

    payload = {
        "source": "RDKit ETKDGv3 + MMFF94s（本地生成，坐标单位 Å）",
        "generatedWith": "rdkit " + Chem.rdBase.rdkitVersion if hasattr(Chem, "rdBase") else "rdkit",
        "molecules": out,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    atom_total = sum(len(m["atoms"]) for m in out)
    print(f"写出 {len(out)} 个分子 / {atom_total} 个原子 -> {OUT}")
    print(f"文件大小: {OUT.stat().st_size / 1024:.1f} KB")
    if failures:
        print("失败条目:", failures)


if __name__ == "__main__":
    main()
