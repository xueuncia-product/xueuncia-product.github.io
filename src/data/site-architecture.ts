export type ThemeKey = 'sky' | 'cosmos' | 'ink';

export interface NavItem {
  key: 'works' | 'blog' | 'notes' | 'about';
  name: string;
  en: string;
  href: string;
}

export interface SeriesShowcaseItem {
  slug: string;
  title: string;
  en: string;
  tagline: string;
  featuredTitle: string;
  featuredSummary: string;
  featuredCover: string;
  featuredHref: string;
  seriesHref: string;
  countLabel: string;
}

export interface InteractiveShowcaseItem {
  key: string;
  eyebrow: string;
  title: string;
  summary: string;
  href: string;
  cta: string;
  cover?: string;
}

export interface CuratedEssayItem {
  id: string;
  category: string;
  title: string;
  summary: string;
  href: string;
}

export const SITE_META = {
  brandZh: '雪豹',
  brandEn: 'Uncia',
  brandFull: '雪豹 Uncia',
  headline: '学 AI，想问题，做点东西。',
  description:
    '把历史画进地图，把方法写成流程，把思考做成影片。这里只收打磨过的代表作与深度文章，日常想法另归随记。',
  themes: {
    sky: {
      key: 'sky' as ThemeKey,
      name: '云端',
      styleName: '晴空云端画廊',
      subline: '云上观世，把想法慢慢做成作品。',
    },
    cosmos: {
      key: 'cosmos' as ThemeKey,
      name: '太极',
      styleName: '深空星轨观象台',
      subline: '在星空与坐标里，寻找结构与规律。',
    },
    ink: {
      key: 'ink' as ThemeKey,
      name: '水墨',
      styleName: '宋画青绿册页',
      subline: '左页看山，右页读题，留白处见思考。',
    },
  },
} as const;

export const PRIMARY_NAV = (base: string): NavItem[] => [
  { key: 'works', name: '作品', en: 'Works', href: `${base}/works/` },
  { key: 'blog', name: '文章', en: 'Essays', href: `${base}/blog/` },
  { key: 'notes', name: '随记', en: 'Notes', href: `${base}/notes/` },
  { key: 'about', name: '关于', en: 'About', href: `${base}/about/` },
];

export const EXTERNAL_LINKS = [
  { name: '哔哩哔哩', short: 'B 站', href: 'https://space.bilibili.com/23674499' },
  { name: 'GitHub', short: 'GitHub', href: 'https://github.com/xueuncia-product' },
] as const;

/** 四大固定视频系列（作品页与首页共用同一数据源） */
export const SERIES_SHOWCASE = (base: string): SeriesShowcaseItem[] => [
  {
    slug: 'world-history',
    title: '世界历史年表',
    en: 'WORLD HISTORY',
    tagline: '一张地图、一条时间轴，看中国与世界同时发生的事。',
    featuredTitle: '古埃及篇：尼罗河畔的三千年文明',
    featuredSummary: '用代码可视化把古埃及与同期华夏文明放进同一历史坐标系对照看。',
    featuredCover: `${base}/media/world-history/egypt.png`,
    featuredHref: `${base}/p/world-history-egypt/`,
    seriesHref: `${base}/series/world-history/`,
    countLabel: '3 部横版长片',
  },
  {
    slug: 'ai-thinking',
    title: 'AI 时代思考',
    en: 'AI THINKING',
    tagline: '拒绝营销，拒绝焦虑，独立思考，拥抱 AI。',
    featuredTitle: '看懂 xQc：你删掉的废话，可能才是 AI 最需要的',
    featuredSummary: '反直觉拆解人机上下文的真正瓶颈，附完整讨论演进与逐字稿。',
    featuredCover: `${base}/media/ai-thinking/ep05-xqc-prompt.jpg`,
    featuredHref: `${base}/p/ai-thinking-ep05-xqc-prompt/`,
    seriesHref: `${base}/series/ai-thinking/`,
    countLabel: '6 期深度对谈',
  },
  {
    slug: 'vibe-knowledge',
    title: 'Vibe 知识大赏',
    en: 'VIBE KNOWLEDGE',
    tagline: '2–5 分钟跨学科反常识科普，把抽象概念做成动画。',
    featuredTitle: '人类为何爱分类？',
    featuredSummary: '从亚里士多德、林奈到门捷列夫的元素周期表，看分类如何推动认知跃迁。',
    featuredCover: `${base}/media/vibe-knowledge/ep07-classification.jpg`,
    featuredHref: `${base}/p/vibe-knowledge-ep07-classification/`,
    seriesHref: `${base}/series/vibe-knowledge/`,
    countLabel: '5 期动画科普',
  },
  {
    slug: 'ai-lab',
    title: 'AI 创作实验室',
    en: 'AI LAB',
    tagline: '纯代码短片、AI 音乐影像与工作流实战记录。',
    featuredTitle: '《鲸游》Lyria 4 × GPT 6.3 Astra',
    featuredSummary: '把代码动画、AI 作曲与分镜实验接成一支完整短片，记录幕后迭代。',
    featuredCover: `${base}/media/ai-lab/ep08-jingyou.jpg`,
    featuredHref: `${base}/p/ai-lab-ep08-jingyou/`,
    seriesHref: `${base}/series/ai-lab/`,
    countLabel: '4 项创作实验',
  },
];

/** 首页 L3：交互实验与旅行影像（固定 2 项） */
export const INTERACTIVE_SHOWCASE = (base: string): InteractiveShowcaseItem[] => [
  {
    key: 'multi-agent',
    eyebrow: '交互架构演示',
    title: '多 Agent 协作架构',
    summary: '入口指令、主 Agent 规划与四路并行执行的动态拆解，点击节点查看分工与边界。',
    href: `${base}/multi-agent/`,
    cta: '打开互动演示 →',
  },
  {
    key: 'new-zealand',
    eyebrow: '旅行影像 · 实拍',
    title: '新西兰南岛 · 九天自驾',
    summary: '两段峡湾瀑布原声实拍短片、城市路线地图与行程手记工具。',
    href: `${base}/new-zealand/#films`,
    cta: '看影像与路线 →',
    cover: `${base}/media/new-zealand/fjord-original-sound.jpg`,
  },
];

/** 首页 L4：精选常青长文（固定 4 篇，绝不混入每日随记） */
export const CURATED_ESSAYS = (base: string): CuratedEssayItem[] => [
  {
    id: 'ai-start',
    category: 'AI 学习 · 入门',
    title: 'AI 入门：从聊天走向共创',
    summary: '跳过碎片提示词，从已有材料出发拆问题、出初稿，再用验收标准把协作接起来。',
    href: `${base}/p/ai-start/`,
  },
  {
    id: 'ai-workflows',
    category: '工作方法论',
    title: 'AI 进阶：把工具连成可验收的工作流',
    summary: '画图、纪要、数据核验与自动化：六种高频工作流都从清晰的输入与完成条件开始。',
    href: `${base}/p/ai-workflows/`,
  },
  {
    id: 'when-making-is-no-longer-the-problem',
    category: '哲学思考',
    title: '当「做出来」不再是问题，人类该思考什么？',
    summary: '执行成本塌陷之后，定义问题、建立反例与审美判断成为真正的护城河。',
    href: `${base}/p/when-making-is-no-longer-the-problem/`,
  },
  {
    id: 'my-cycle-view',
    category: '周期与选择',
    title: '我的周期观',
    summary: '把个人积累、行业周期与时代节奏放在同一张坐标系里看长期选择。',
    href: `${base}/p/my-cycle-view/`,
  },
];

/** 随记固定 7 大话题标签（单源控制，确保列表筛选与详情页一致） */
export const NOTE_TOPICS = [
  'AI协作',
  '产品与组织',
  '视频创作',
  '模型实测',
  '职场与教育',
  '行业观察',
  '生活随笔',
] as const;

export const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;
