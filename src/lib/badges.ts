export type BadgeGrade = {
  level: number;
  label: string;
  threshold: number;
};

export type BadgeDef = {
  id: string;
  name: string;
  icon: string;
  description: string;
  grades: BadgeGrade[];
};

export type BadgeStatus = BadgeDef & {
  value: number;
  unlocked: boolean;
  currentGrade: BadgeGrade | null;
  nextGrade: BadgeGrade | null;
};

export type BadgeStats = {
  placesPosted: number;
  checkInsDone: number;
  closureReportsFiled: number;
  likesGiven: number;
  likesReceived: number;
  reviewsWritten: number;
  scansDone: number;
  points: number;
  placesTrustedGreen: number;
  yellowCards?: number;
  redCards?: number;
  ashSweeps?: number;
};

const G = (
  entries: [number, string][],
): BadgeGrade[] =>
  entries.map(([threshold, label], i) => ({
    level: i + 1,
    label,
    threshold,
  }));

export const BADGE_DEFS: BadgeDef[] = [
  {
    id: "poster",
    name: "投稿バッジ",
    icon: "📍",
    description: "喫煙所を投稿した回数",
    grades: G([
      [1, "ブロンズ"],
      [5, "シルバー"],
      [15, "ゴールド"],
      [40, "プラチナ"],
      [100, "レジェンド"],
    ]),
  },
  {
    id: "checkin",
    name: "チェックインバッジ",
    icon: "✅",
    description: "チェックインした回数",
    grades: G([
      [1, "ブロンズ"],
      [10, "シルバー"],
      [50, "ゴールド"],
      [150, "プラチナ"],
      [400, "レジェンド"],
    ]),
  },
  {
    id: "maintenance",
    name: "メンテナンスバッジ",
    icon: "🛠️",
    description: "閉鎖報告を出した回数",
    grades: G([
      [1, "ブロンズ"],
      [5, "シルバー"],
      [15, "ゴールド"],
      [40, "プラチナ"],
    ]),
  },
  {
    id: "likes_given",
    name: "応援バッジ",
    icon: "👍",
    description: "お気に入り登録した回数",
    grades: G([
      [1, "ブロンズ"],
      [10, "シルバー"],
      [40, "ゴールド"],
      [100, "プラチナ"],
    ]),
  },
  {
    id: "likes_received",
    name: "人気バッジ",
    icon: "⭐",
    description: "投稿がもらったお気に入り総数",
    grades: G([
      [1, "ブロンズ"],
      [10, "シルバー"],
      [50, "ゴールド"],
      [150, "プラチナ"],
    ]),
  },
  {
    id: "reviewer",
    name: "レビュアーバッジ",
    icon: "✍️",
    description: "レビューを書いた回数",
    grades: G([
      [1, "ブロンズ"],
      [5, "シルバー"],
      [20, "ゴールド"],
      [60, "プラチナ"],
    ]),
  },
  {
    id: "scanner",
    name: "スキャナーバッジ",
    icon: "📡",
    description: "付近スキャンでヒットした回数",
    grades: G([
      [1, "ブロンズ"],
      [10, "シルバー"],
      [40, "ゴールド"],
      [120, "プラチナ"],
    ]),
  },
  {
    id: "points",
    name: "ポイントバッジ",
    icon: "💎",
    description: "所持ポイント",
    grades: G([
      [10, "ブロンズ"],
      [50, "シルバー"],
      [100, "ゴールド"],
      [300, "プラチナ"],
      [1000, "レジェンド"],
    ]),
  },
  {
    id: "cartographer",
    name: "地図職人",
    icon: "🗺️",
    description: "投稿した喫煙所の数（ユニーク）",
    grades: G([
      [1, "見習い"],
      [3, "職人"],
      [10, "達人"],
      [25, "名人"],
    ]),
  },
  {
    id: "night_patrol",
    name: "巡回バッジ",
    icon: "🚶",
    description: "チェックイン回数（街を歩く）",
    grades: G([
      [3, "ブロンズ"],
      [20, "シルバー"],
      [80, "ゴールド"],
    ]),
  },
  {
    id: "guardian",
    name: "守護バッジ",
    icon: "🛡️",
    description: "閉鎖報告で地図を守った回数",
    grades: G([
      [2, "ブロンズ"],
      [8, "シルバー"],
      [25, "ゴールド"],
    ]),
  },
  {
    id: "social",
    name: "ソーシャルバッジ",
    icon: "🤝",
    description: "お気に入り＋レビューの合計",
    grades: G([
      [3, "ブロンズ"],
      [20, "シルバー"],
      [80, "ゴールド"],
    ]),
  },
];

function gradeFor(value: number, grades: BadgeGrade[]) {
  let current: BadgeGrade | null = null;
  let next: BadgeGrade | null = grades[0] ?? null;
  for (const g of grades) {
    if (value >= g.threshold) {
      current = g;
      next = null;
    } else {
      next = g;
      break;
    }
  }
  if (current && next === null) {
    const idx = grades.findIndex((g) => g.level === current!.level);
    next = grades[idx + 1] ?? null;
  }
  return { current, next };
}

export function computeBadges(stats: BadgeStats): BadgeStatus[] {
  const values: Record<string, number> = {
    poster: stats.placesPosted,
    checkin: stats.checkInsDone,
    maintenance: stats.closureReportsFiled,
    likes_given: stats.likesGiven,
    likes_received: stats.likesReceived,
    reviewer: stats.reviewsWritten,
    scanner: stats.scansDone,
    points: stats.points,
    cartographer: stats.placesPosted,
    night_patrol: stats.checkInsDone,
    guardian: stats.closureReportsFiled,
    social: stats.likesGiven + stats.reviewsWritten,
  };

  return BADGE_DEFS.map((def) => {
    const value = values[def.id] ?? 0;
    const { current, next } = gradeFor(value, def.grades);
    const unlocked = current != null;
    return {
      ...def,
      value,
      unlocked,
      currentGrade: current,
      nextGrade: next,
    };
  });
}
