import fs from "fs";
import vm from "vm";

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL("../vocab.js", import.meta.url), "utf8"), ctx);
const words = ctx.window.CET6_WORDS;

const POS_RE = /(n|vt|vi|v|adj|adv|prep|conj|pron|abbr|num|art|aux|int|pl|a)\./gi;
function posSet(w) {
  const set = new Set();
  let m;
  const re = new RegExp(POS_RE.source, "gi");
  while ((m = re.exec(w.m || ""))) set.add(m[1].toLowerCase());
  if (w.w === "cell-phone" || w.w === "cliché") set.add("n");
  return set;
}
const OTHER_TAGS = new Set(["adv", "prep", "conj", "pron", "int", "abbr", "num", "art", "aux", "pl", "a"]);

const pos = { n: [], v: [], adj: [], other: [] };
words.forEach((w, i) => {
  const tags = posSet(w);
  if (tags.has("n")) pos.n.push(i);
  if (tags.has("vt") || tags.has("vi") || tags.has("v")) pos.v.push(i);
  if (tags.has("adj")) pos.adj.push(i);
  for (const t of tags) if (OTHER_TAGS.has(t)) { pos.other.push(i); break; }
});

const SYN = [
  ["范围", ["bound", "scope", "extent", "range", "confine", "span", "boundary", "sphere", "border", "horizon"]],
  ["聚集", ["cluster", "aggregate", "congregate", "assemble", "flock", "convene", "gather", "converge", "concentrate", "summon"]],
  ["阻止", ["deter", "hamper", "block", "obstruct", "prohibit", "prevent", "inhibit", "forbid", "preclude"]],
  ["改变", ["transform", "vary", "switch", "shift", "alter", "convert"]],
  ["减少", ["slash", "prune", "decline", "shrink", "descend", "diminish", "reduce", "slump"]],
  ["增加", ["intensify", "enhance", "enlarge", "multiply", "extend", "augment", "amplify", "escalate", "dilate"]],
  ["保护", ["conserve", "preserve", "guard", "protect", "defense", "ward", "asylum"]],
  ["危险", ["threat", "peril", "menace", "jeopardise", "intimidate", "crisis"]],
  ["反对", ["rebel", "object", "oppose", "repel", "refute", "reject", "withstand", "defiance"]],
  ["同意", ["authorise", "ratify", "approve", "conform", "abide", "comply", "uphold"]],
  ["推迟", ["defer", "suspend", "delay", "postpone", "stall", "detain"]],
  ["足够", ["abundant", "adequate", "plentiful", "sufficient", "suffice", "lavish"]],
  ["精确", ["rigorous", "accurate", "precise", "exact", "rigor", "faithful"]],
  ["连接", ["bond", "combine", "bind", "connect", "link", "associate", "consolidate", "cling"]],
  ["分离", ["detach", "segregate", "separate", "partition", "divorce", "isolate", "divide", "quarantine"]],
  ["恐惧", ["panic", "alarm", "terrify", "terror", "dismay", "intimidate"]],
  ["悲伤", ["tragic", "sorrow", "grief", "grieve", "regret", "condolence"]],
  ["破坏", ["sabotage", "devastate", "shatter", "ruin", "havoc", "disrupt", "breach", "destruction"]],
  ["拒绝", ["refuse", "negate", "decline", "denial", "deny", "reject"]],
  ["表明", ["manifest", "indicate", "prove", "reveal", "testify", "display", "justify"]],
  ["认为", ["regard", "presume", "reckon", "assume", "deem", "suppose"]],
  ["重要", ["substantial", "considerable", "crucial", "significance", "foremost", "supreme", "magnitude"]],
  ["开始", ["embark", "commence", "launch", "onset", "institute", "outset"]],
  ["结束", ["conclude", "expire", "terminate", "culminate", "quench"]],
  ["上升", ["ascend", "soar", "mount", "escalate", "arise", "hoist"]],
  ["隐藏", ["veil", "disguise", "obscure", "conceal", "withhold", "counterfeit"]],
  ["忽略", ["neglect", "overlook", "omission", "negligent", "negligible", "slight"]],
  ["强调", ["emphasise", "emphasis", "underline", "stress", "highlight", "underscore"]],
  ["解决", ["solution", "resolve", "cope", "solve", "settle", "tackle"]],
  ["结果", ["effect", "impact", "consequence", "aftermath", "outcome", "resultant"]],
  ["复杂", ["complicated", "sophisticated", "complex", "intricate", "involved", "perplex"]],
  ["明显", ["apparent", "evident", "manifest", "distinct", "conspicuous", "overt"]],
  ["相似", ["alike", "resemble", "identical", "akin", "analogy", "resemblance"]],
  ["承认", ["recognise", "grant", "concede", "confess", "profess"]],
  ["暂时", ["temporary", "transient", "temporal", "interim", "brief", "casual"]],
  ["快乐", ["rejoice", "cheer", "cheerful", "delight", "delightful", "jolly"]],
];

const byWord = new Map(words.map((w, i) => [w.w, i]));
const usedSyn = new Set();
const synGroups = [];
for (const [name, list] of SYN) {
  const idx = [];
  for (const w of list) {
    if (!byWord.has(w) || usedSyn.has(w)) continue;
    usedSyn.add(w);
    idx.push(byWord.get(w));
  }
  if (idx.length >= 6) synGroups.push({ name, idx: idx.slice(0, 10) });
}
const synBoards = [];
let bucket = [];
for (const g of synGroups) {
  bucket.push(g);
  if (bucket.length === 3) {
    synBoards.push(bucket);
    bucket = [];
  }
}
if (bucket.length === 1 && synBoards.length) {
  const last = synBoards[synBoards.length - 1];
  synBoards[synBoards.length - 1] = last.slice(0, 2);
  synBoards.push([last[2], bucket[0]]);
} else if (bucket.length >= 2) synBoards.push(bucket);

const FIELDS = [
  ["econ", "经济与商业"],
  ["law", "政治、法律与公共事务"],
  ["tech", "科学、技术与信息"],
  ["edu", "教育、学术与认知"],
  ["nature", "环境、自然与地理"],
  ["health", "健康、医疗与身体"],
  ["psych", "情感、心理与性格"],
  ["social", "社会、人际与家庭"],
  ["culture", "文化、艺术与传媒"],
  ["war", "战争、冲突与安全"],
  ["daily", "生活起居与日常事物"],
  ["action", "动作与变化"],
  ["eval", "评估、判断与态度"],
  ["measure", "时间、空间、数量与程度"],
];
const CONCRETE = new Set(["econ", "law", "tech", "edu", "nature", "health", "psych", "social", "culture", "war", "daily"]);
const ABSTRACT = new Set(["action", "eval", "measure"]);

const RULES = [
  [/经济|商业|贸易|金融|市场|价格|利润|投资|银行|货币|税收|企业|公司|股票|预算|成本|销售|进口|出口|产业|财政|会计|债务|利息|资本|消费|广告|工资|薪水|报酬|奖金|关税|补贴|赤字|盈余|股东|股息|破产|抵押|租赁|租金|雇佣|雇主|雇员|客户|消费者|品牌|营销|交易|拍卖|发票|账单|账户|存款|贷款|利率|债券|基金|开支|收入|支出|财富|贫穷|贫困|富裕|奢侈|昂贵|廉价|批发|零售|垄断|投标|货币|汇率|通货膨胀|保险|赔偿|合同|条约|谈判|商人|商店|工厂|产量|生产率|失业|就业|职业|薪水|酬金|费用|收费|纳税|征税|盈利|亏损|营业|股份|基金|信贷|现金|支票|货币|通货/, "econ", 3],
  [/政治|政府|法律|法院|法官|陪审|犯罪|警察|监狱|选举|投票|民主|政策|外交|行政|国会|议会|立法|宪法|主权|公民|市政|官员|大臣|总统|国王|女王|政权|革命|改革|权利|义务|司法|诉讼|原告|被告|判决|刑罚|监狱|逮捕|律师|法规|条例|法令|违法|合法|主权|领土|外交|大使|条约|联合国|党派|竞选|投票|政权|统治|治理|官僚|公务|公共|福利|税收制度|治安|罪犯|盗窃|谋杀|贪污|腐败|受贿|司法|法庭|起诉|辩护|证人|证词|监禁|假释|罚款|制裁/, "law", 3],
  [/科学|技术|信息|计算机|软件|数据|网络|电子|机械|工程|实验|理论|化学|物理|生物|基因|原子|分子|细胞|能源|电力|电池|机器人|互联网|程序|算法|卫星|雷达|激光|光学|数学|统计|研究|发明|创新|设备|仪器|机器|发动机|引擎|燃料|石油|核能|太阳能|通信|电话|无线电|电视信号|芯片|数据库|网站|密码|病毒|细菌学|实验室|假设|定理|公式|方程式|天文|行星|宇宙|星系|重力|磁场|电流|电压|电路|导体|绝缘/, "tech", 3],
  [/教育|学术|学校|大学|学生|教师|课堂|课程|考试|学位|图书馆|论文|教授|奖学金|识字|认知|哲学|词汇|语法|翻译|教材|讲座|毕业|入学|学费|学科|学者|博学|智力|创造力/, "edu", 3],
  [/环境|自然|地理|气候|天气|森林|树木|动物|植物|昆虫|生态|污染|土壤|沙漠|岛屿|大陆|火山|地震|太阳|月亮|星星|季节|农业|庄稼|种子|矿物|岩石|野生|栖息|灭绝|物种|进化|遗传|氧气|二氧化碳|大气|气温|洪水|干旱|飓风|潮汐|海岸|港口|码头|航海|航行|海洋|河流|山脉|平原|高原|峡谷|冰川|山谷|龙卷风|风暴|雨水|下雪|云层/, "nature", 3],
  [/健康|医疗|身体|疾病|医院|医生|药物|治疗|手术|症状|疼痛|血液|心脏|肌肉|神经|癌症|细菌|疫苗|营养|卫生|残疾|受伤|伤口|骨折|发烧|咳嗽|过敏|麻醉|诊断|处方|康复|护理|病人|患者|器官|口腔|怀孕|生育|婴儿|死亡|尸体|解剖|生理|免疫|感染|传染|流行病|保健|疾病|医药|外科/, "health", 3],
  [/情感|心理|性格|情绪|愤怒|恐惧|悲伤|快乐|焦虑|抑郁|爱|恨|嫉妒|羞耻|骄傲|勇气|胆小|乐观|悲观|个性|脾气|态度|心情|热情|冷漠|同情|怜悯|孤独|幸福|痛苦|烦恼|激动|平静|紧张|放松|自信|自卑|欲望|冲动|本能|潜意识|人格|气质|性情|温和|暴躁|善良|残忍|自私|慷慨的性格/, "psych", 3],
  [/社会|人际|家庭|婚姻|父母|孩子|亲戚|朋友|邻居|社区|人口|种族|性别|阶级|移民|传统|习俗|礼仪|道德|伦理|宗教|教会|上帝|祈祷|信仰|仪式|节日|社会的|群体|公众|舆论|名声|名誉|耻辱|隐私|社交|交往|合作|冲突以外|婚姻|配偶|丈夫|妻子|子女|祖先|后代|遗产继承|氏族|部落|民族|公民社会|福利社会|慈善|志愿|歧视|平等|自由社会/, "social", 2],
  [/文化|艺术|传媒|文学|诗歌|小说|戏剧|音乐|绘画|雕塑|电影|报纸|杂志|记者|广播|电视|广告艺术|博物馆|展览|舞蹈|歌曲|乐器|画家|作家|诗人|演员|观众|媒体|新闻|出版|印刷|摄影|设计|风格|审美|美学|传说|神话|民间|遗产文化|语言|方言|字母|书籍|图书馆文化|剧院|舞台|表演|节目/, "culture", 3],
  [/战争|冲突|安全|军队|武器|战斗|攻击|防御|和平|条约军事|士兵|将军|炸弹|枪|剑|入侵|占领|胜利|失败战争|间谍|恐怖|暴力|谋杀战争|军事|海军|空军|陆军|战场|战役|战略|战术|敌人|盟友|俘虏|投降|停火|军备|核武器|导弹|坦克|要塞|堡垒|巡逻|警戒|袭击|轰炸|伤亡|退伍|征兵|军衔|上尉|上校|元帅/, "war", 3],
  [/食物|水果|蔬菜|面包|咖啡|衣服|鞋子|房屋|房间|厨房|家具|桌子|椅子|道路|旅行|旅馆|烹饪|味道|早餐|午餐|晚餐|苹果|香蕉|葡萄|牛奶|奶酪|餐厅|菜单|厨师|饥饿|口渴|衬衫|裙子|帽子|外套|羊毛|皮革|住宅|公寓|卧室|浴室|宠物|玩具|购物/, "daily", 3],
  [/时间|空间|数量|程度|速度|频率|距离|长度|宽度|高度|深度|重量|数目|数字|百分比|比例|倍数|逐渐|过度|极端|平均|总计|顺序|遥远|以前|以后|期间|暂时|永久|时刻|小时|分钟|星期|月份|年份|世纪|时代|古代|现代|当代|准时|同时|尺寸|体积|面积|容量|剂量|范围|界限|边界/, "measure", 2],
  [/应该|应当|值得|可能|适当|合适|重要|必要|正确|错误|公平|公正|合理|荒谬|优秀|糟糕|显著|明显|可疑|确定|积极|消极|批评|赞美|赞成|反对的态度|判断|评价|观点|看法|意见|主张|值得|必须|可以认为|似乎|好像|显然的判断|可疑的|可靠|不可靠|合法的评价|道德上|正当|不正当|优点|缺点|利益评价|有害的判断|有益|无用|有用|有效|无效|成功的评价|失败的评价/, "eval", 2],
  [/使得|变为|变成|移动|扩大|缩小|转换|停止|继续|重复|产生|导致|引起|给予|失去|保持|放置/, "action", 2],
];

const EN = {
  daily: "apple pear peach grape banana orange lemon fruit bread rice meat beef pork chicken milk cheese butter sugar salt meal breakfast dinner lunch tea coffee wine beer cake biscuit chocolate vegetable potato tomato onion cabbage kitchen cook hungry thirsty shirt coat hat shoe dress cloth cotton silk wool leather bed chair table door window room house kitchen apartment hotel luggage ticket bus train bicycle car taxi street garden pet dog cat toy soap towel cup plate bowl fork knife spoon",
  nature: "river mountain ocean sea lake forest tree bird fish insect rain snow wind cloud sun moon star desert island volcano earthquake flood drought tide coast cliff glacier mineral rock soil seed crop wheat rice-plant flower grass leaf root branch climate weather storm thunder lightning fog mist rainbow planet earth globe map compass north south east west",
  health: "heart lung blood bone muscle nerve brain eye ear skin tooth liver kidney stomach cancer fever cough pain wound doctor hospital medicine drug surgery patient nurse disease illness virus bacteria vaccine organ pulse breath skeleton skull limb arm leg hand foot finger toe pregnancy birth death corpse anatomy immune infection epidemic hygiene therapy diagnose prescription recover ambulance clinic",
  war: "army soldier weapon gun sword bomb missile tank battle war enemy ally prisoner surrender ceasefire navy army troop colonel captain general marshal fortress patrol raid bomb casualty veteran recruit rifle pistol cannon armor shield arrow spear",
  econ: "bank money cash tax wage salary profit price market trade export import budget debt loan interest capital stock bond fund shop store customer consumer brand auction invoice account deposit bankrupt mortgage rent tariff subsidy monopoly retail wholesale commerce economy finance",
  law: "court judge jury crime police prison law lawyer plaintiff defendant verdict sentence arrest trial jury illegal legal constitution parliament election vote democracy government official minister president king queen diplomat ambassador treaty congress senate",
  tech: "computer software data network electron machine engine fuel atom molecule cell gene energy battery robot internet program satellite radar laser laboratory theory experiment chemistry physics biology mathematics statistic invention device instrument circuit voltage current conductor",
  edu: "school university student teacher class course exam degree library scholarship grammar vocabulary lecture graduate academic scholar knowledge study learn read write book textbook philosophy logic concept",
  culture: "poem novel drama music paint sculpture film newspaper magazine journalist museum dance song instrument painter writer poet actor audience theatre stage media news publish print photograph design myth legend language dialect alphabet",
  psych: "anger fear joy grief anxiety love hate jealousy shame pride courage mood emotion personality temper passion sympathy pity lonely happy sad worry calm tense relax confident desire instinct",
  social: "family marriage parent child relative friend neighbor community population race gender class immigrant custom tradition moral ethics religion church god prayer faith ritual festival society public reputation privacy charity volunteer discrimination equality",
};

function scoreWord(w) {
  const scores = {};
  const firstHits = new Set();
  const add = (field, n, first) => {
    scores[field] = (scores[field] || 0) + n;
    if (first) firstHits.add(field);
  };
  const lines = String(w.m || "").split(/\n/);
  const firstLine = lines[0] || "";
  const firstClause = firstLine.split(/[；;]/)[0] || "";
  const chunks = [[firstClause, 3, true], [firstLine.slice(firstClause.length), 1, false], [lines.slice(1).join(" "), 1, false]];
  for (const [text, mult, first] of chunks) {
    if (!text) continue;
    for (const [re, field, weight] of RULES) {
      if (re.test(text)) add(field, weight * mult, first);
    }
  }
  const head = w.w.toLowerCase();
  for (const [field, list] of Object.entries(EN)) {
    if (list.split(/\s+/).includes(head)) add(field, 5, true);
  }
  return { scores, firstHits };
}

const OVERRIDES = {
  // gloss is thin or misleading; placed by the ordinary sense of the headword
  "cell-phone": ["daily"],
  enable: ["action"],
  express: ["daily"],
  wing: ["nature"],
  "cliché": ["culture"],
  apple: ["daily"],
  pink: ["daily"],
  dew: ["nature"],
  hectare: ["measure"],
  hyphen: ["culture"],
  gospel: ["culture"],
  waterproof: ["daily"],
  badminton: ["daily"],
  jeep: ["daily"],
  brandy: ["daily"],
  necklace: ["daily"],
  underwear: ["daily"],
  bakery: ["daily"],
  omelette: ["daily"],
  dime: ["measure"],
  waist: ["health"],
  urine: ["health"],
  pesticide: ["nature"],
  smog: ["nature"],
  algebra: ["edu"],
  petroleum: ["tech"],
  Buddhism: ["social"],
  colonel: ["war"],
  bridegroom: ["social"],
  county: ["law"],
  committee: ["law"],
  smartphone: ["tech"],
  upload: ["tech"],
  delete: ["tech"],
  infrastructure: ["econ"],
  hemisphere: ["nature"],
  diagnosis: ["health"],
  encyclopaedia: ["edu"],
  crocodile: ["nature"],
  plaintiff: ["law"],
  mayor: ["law"],
  patriot: ["law"],
  superstition: ["social"],
  fireplace: ["daily"],
  beverage: ["daily"],
  density: ["tech"],
  knowhow: ["edu"],
};

function choose(w) {
  if (OVERRIDES[w.w]) {
    const [p, s] = OVERRIDES[w.w];
    return { p, s: s || null };
  }
  const { scores, firstHits } = scoreWord(w);
  let bestC = null;
  let secondC = null;
  let bestA = null;
  for (const [field, n] of Object.entries(scores)) {
    if (CONCRETE.has(field)) {
      if (!bestC || n > bestC.n) { secondC = bestC; bestC = { field, n }; }
      else if (!secondC || n > secondC.n) secondC = { field, n };
    } else if (!bestA || n > bestA.n) bestA = { field, n };
  }
  const concreteWins = bestC && bestC.n >= 3 && (!bestA || bestC.n > bestA.n || (bestC.n === bestA.n && firstHits.has(bestC.field) && !firstHits.has(bestA.field)));
  if (concreteWins) {
    const s = secondC && secondC.n >= 3 && secondC.n >= bestC.n * 0.66 ? secondC.field : null;
    return { p: bestC.field, s };
  }
  if (bestA && bestA.n >= 2) {
    const s = bestC && bestC.n >= 3 && bestC.n >= bestA.n * 0.66 ? bestC.field : null;
    return { p: bestA.field, s };
  }
  const tags = posSet(w);
  const gloss = w.m || "";
  if (bestA && bestA.n >= 2) return { p: bestA.field, s: null };
  const first = gloss.split("\n")[0];
  if (/的人|人们|人物|人士/.test(first)) return { p: "social", s: null };
  if (/比例|数目|次数|时期|时刻|年代|程度|范围/.test(first)) return { p: "measure", s: null };
  if (/情绪|心情|性格|脾气|心理|感情/.test(first)) return { p: "psych", s: null };
  if (tags.has("vt") || tags.has("vi") || tags.has("v")) return { p: "action", s: null };
  if (tags.has("adv")) return { p: "measure", s: null };
  if (tags.has("adj")) return { p: "eval", s: null };
  if (/食物|衣|住|房屋|房间|车|路|餐|酒|茶|水果|穿|戴/.test(gloss)) return { p: "daily", s: null };
  if (tags.has("n")) return { p: "eval", s: null };
  return { p: "eval", s: null };
}

const primaryCount = {};
const eligible = {};
for (const [id] of FIELDS) { primaryCount[id] = 0; eligible[id] = []; }
const assignment = words.map((w, i) => {
  const c = choose(w);
  primaryCount[c.p] += 1;
  eligible[c.p].push(i);
  if (c.s) eligible[c.s].push(i);
  return c;
});

const missingPrimary = assignment.filter((a) => !a.p).length;
if (missingPrimary) throw new Error("missing primary " + missingPrimary);
const covered = new Set();
words.forEach((_, i) => {
  if (![...pos.n, ...pos.v, ...pos.adj, ...pos.other].includes(i)) throw new Error("pos gap " + words[i].w);
});
if (!pos.n.includes(byWord.get("cell-phone"))) throw new Error("cell-phone");
if (!pos.n.includes(byWord.get("cliché"))) throw new Error("cliché");

for (const g of synGroups) {
  if (g.idx.length < 6 || g.idx.length > 10) throw new Error("group size " + g.name);
}
for (const b of synBoards) {
  if (b.length < 2 || b.length > 4) throw new Error("board groups " + b.length);
}

const data = {
  pos: {
    n: { name: "名词", idx: pos.n },
    v: { name: "动词", idx: pos.v },
    adj: { name: "形容词", idx: pos.adj },
    other: { name: "其他词性", idx: pos.other },
  },
  syn: synBoards.map((groups, i) => ({
    id: "s" + i,
    name: groups.map((g) => g.name).join(" · "),
    groups: groups.map((g) => ({ name: g.name, idx: g.idx })),
    idx: [...new Set(groups.flatMap((g) => g.idx))],
  })),
  fields: FIELDS.map(([id, name]) => ({ id, name, idx: eligible[id] })),
};

let body = "window.CET6_CLASS=" + JSON.stringify(data) + ";\n";
fs.writeFileSync(new URL("../classifications.js", import.meta.url), body);

const synWords = new Set(synGroups.flatMap((g) => g.idx));
console.log("POS", {
  n: pos.n.length,
  v: pos.v.length,
  adj: pos.adj.length,
  other: pos.other.length,
});
console.log("SYN groups", synGroups.length, "words", synWords.size, "boards", synBoards.length);
console.log("dropped groups", SYN.length - synGroups.length);
for (const [id, name] of FIELDS) console.log(name, "primary", primaryCount[id], "eligible", eligible[id].length);
console.log("bytes", body.length);

function sample(id, n = 8) {
  const arr = [];
  words.forEach((w, i) => { if (assignment[i].p === id) arr.push(w.w + ":" + w.m.split("\n")[0].slice(0, 28)); });
  return arr.slice(0, n).join(" | ");
}
for (const [id, name] of FIELDS) console.log(name, primaryCount[id]);
