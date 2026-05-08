/**
 * Static seed data for hero (5) and public_kol (50) creators.
 * Plausible Chinese names + categories. Demo data, not impersonating real
 * accounts. The UI surfaces the `source` field so judges can see provenance.
 */

export type SeedCreator = {
  handle: string;
  douyin_uid: string;
  category: string;
  followers: number;
  engagement_rate: number;
  posts_30d: number;
  ad_posts_30d: number;
  notes?: string;
};

export const HERO_CREATORS: SeedCreator[] = [
  {
    handle: "美妆实验室·小柚",
    douyin_uid: "demo_hero_001",
    category: "美妆",
    followers: 1_240_000,
    engagement_rate: 0.058,
    posts_30d: 18,
    ad_posts_30d: 4,
    notes: "Hero 案例：彩妆评测账号，CSV 数据已导入",
  },
  {
    handle: "数码老张说",
    douyin_uid: "demo_hero_002",
    category: "数码",
    followers: 860_000,
    engagement_rate: 0.072,
    posts_30d: 12,
    ad_posts_30d: 5,
    notes: "Hero 案例：3C 测评，最近 3 周互动率掉了 18%",
  },
  {
    handle: "厨房一分钟",
    douyin_uid: "demo_hero_003",
    category: "美食",
    followers: 2_100_000,
    engagement_rate: 0.091,
    posts_30d: 25,
    ad_posts_30d: 3,
    notes: "Hero 案例：快手菜短视频，绿榜稳定",
  },
  {
    handle: "野生旅行家阿木",
    douyin_uid: "demo_hero_004",
    category: "旅行",
    followers: 530_000,
    engagement_rate: 0.044,
    posts_30d: 8,
    ad_posts_30d: 1,
    notes: "Hero 案例：户外 vlog，季节性强",
  },
  {
    handle: "硬核健身阿凯",
    douyin_uid: "demo_hero_005",
    category: "健身",
    followers: 720_000,
    engagement_rate: 0.063,
    posts_30d: 22,
    ad_posts_30d: 8,
    notes: "Hero 案例：广告占比已超 35% 阈值",
  },
];

const PUBLIC_KOL_HANDLES = [
  // 美妆 / 时尚
  "彩虹妆研社", "口红收纳盒", "护肤品猎人圈", "穿搭笔记本子", "复古妆容档案馆",
  "时尚博主小满", "包包鉴定师阿凯", "球鞋测评小白", "饰品小铺主理人", "国风穿搭实录",
  // 美食
  "深夜厨房日记", "成都火锅地图", "便当美学家", "烘焙小教室", "广东早茶图鉴",
  // 数码 / 科技
  "评测室阿强", "极客工房", "Mac 手册编辑部", "AI 工具箱小郑", "极简办公笔记",
  // vlog / 生活
  "上海打工日记", "北漂生活档案", "小镇青年观察", "周末出门 vlog", "极简生活实验室",
  // 健身 / 运动
  "瑜伽老师小米", "撸铁妹子日常", "马拉松日记本", "户外攀岩工坊", "晨跑打卡君",
  // 教育 / 知识
  "高分学姐说", "考研老李", "英语口语小猫", "财商课堂阿东", "历史段子君",
  // 母婴
  "新手妈妈手册", "宝宝辅食研究所", "亲子阅读时光", "二胎家庭日记",
  // 旅行
  "西藏自驾日记", "日本街头实录", "云南慢生活", "城市漫步图鉴",
  // 三农 / 户外
  "山里的小余", "自家果园日记", "钓鱼老余记", "海边阿婆的店",
  // 剧情 / 搞笑
  "办公室剧本社", "出租车后座聊", "邻居张叔系列",
];

const PUBLIC_KOL_CATEGORIES = [
  "美妆", "美妆", "美妆", "时尚", "时尚",
  "时尚", "时尚", "时尚", "时尚", "时尚",
  "美食", "美食", "美食", "美食", "美食",
  "数码", "数码", "数码", "数码", "数码",
  "vlog", "vlog", "vlog", "vlog", "vlog",
  "健身", "健身", "健身", "健身", "健身",
  "教育", "教育", "教育", "教育", "教育",
  "母婴", "母婴", "母婴", "母婴",
  "旅行", "旅行", "旅行", "旅行",
  "三农", "三农", "三农", "三农",
  "剧情", "剧情", "剧情",
];

export function buildPublicKols(): SeedCreator[] {
  return PUBLIC_KOL_HANDLES.map((handle, i) => ({
    handle,
    douyin_uid: `demo_public_${(i + 1).toString().padStart(3, "0")}`,
    category: PUBLIC_KOL_CATEGORIES[i] ?? "其他",
    followers: 50_000 + Math.floor(seedRand(i, 1) * 4_000_000),
    engagement_rate: 0.02 + seedRand(i, 2) * 0.09,
    posts_30d: 6 + Math.floor(seedRand(i, 3) * 25),
    ad_posts_30d: Math.floor(seedRand(i, 4) * 12),
  }));
}

const SYN_FAMILY_NAMES = [
  "李", "王", "张", "陈", "刘", "杨", "黄", "赵", "周", "吴",
  "徐", "孙", "马", "朱", "胡", "林", "郭", "何", "高", "罗",
];

const SYN_GIVEN_POOL = [
  "小满", "小辰", "小雨", "小美", "小斌", "小可", "小棠", "小诺", "阿俊", "阿娇",
  "莉莉", "阳阳", "西西", "tt", "晓晓", "皓子", "小杨", "豆豆", "南南", "圆圆",
];

const SYN_TAGS = [
  "工作室", "日记", "实验室", "小铺", "频道", "vlog", "笔记", "档案", "评测", "图鉴",
];

const SYN_CATEGORY_DIST: { name: string; weight: number }[] = [
  { name: "美妆", weight: 12 },
  { name: "时尚", weight: 10 },
  { name: "美食", weight: 14 },
  { name: "数码", weight: 8 },
  { name: "vlog", weight: 18 },
  { name: "健身", weight: 7 },
  { name: "教育", weight: 8 },
  { name: "母婴", weight: 6 },
  { name: "旅行", weight: 6 },
  { name: "三农", weight: 4 },
  { name: "剧情", weight: 5 },
  { name: "汽车", weight: 2 },
];

function seedRand(a: number, b: number): number {
  // Tiny deterministic hash → [0, 1). Good enough for demo data; not crypto.
  let x = (a * 374761393 + b * 668265263) | 0;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return ((x >>> 0) % 1_000_000) / 1_000_000;
}

function pickWeighted(items: { name: string; weight: number }[], r: number): string {
  const total = items.reduce((a, b) => a + b.weight, 0);
  let acc = 0;
  const t = r * total;
  for (const it of items) {
    acc += it.weight;
    if (t < acc) return it.name;
  }
  return items[items.length - 1]!.name;
}

export function buildSynthetic(count: number): SeedCreator[] {
  const out: SeedCreator[] = [];
  for (let i = 0; i < count; i++) {
    const family = SYN_FAMILY_NAMES[Math.floor(seedRand(i, 11) * SYN_FAMILY_NAMES.length)]!;
    const given = SYN_GIVEN_POOL[Math.floor(seedRand(i, 12) * SYN_GIVEN_POOL.length)]!;
    const tag = SYN_TAGS[Math.floor(seedRand(i, 13) * SYN_TAGS.length)]!;
    const category = pickWeighted(SYN_CATEGORY_DIST, seedRand(i, 14));
    const handle = `${family}${given}的${tag}`;

    // Followers: log-normal-ish so most are mid-tier, few are large.
    const r = seedRand(i, 15);
    let followers: number;
    if (r < 0.6) followers = 20_000 + Math.floor(seedRand(i, 16) * 200_000);
    else if (r < 0.9) followers = 200_000 + Math.floor(seedRand(i, 17) * 800_000);
    else followers = 1_000_000 + Math.floor(seedRand(i, 18) * 3_000_000);

    out.push({
      handle,
      douyin_uid: `demo_syn_${(i + 1).toString().padStart(4, "0")}`,
      category,
      followers,
      engagement_rate: 0.015 + seedRand(i, 19) * 0.085,
      posts_30d: 4 + Math.floor(seedRand(i, 20) * 30),
      ad_posts_30d: Math.floor(seedRand(i, 21) * 10),
    });
  }
  return out;
}
