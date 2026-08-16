/** Convenience-store common tobacco brands (family / product line level). */

export type BrandGroup = {
  label: string;
  options: { id: string; label: string }[];
};

export const CIGARETTE_BRAND_GROUPS: BrandGroup[] = [
  {
    label: "紙巻きたばこ（定番）",
    options: [
      { id: "seven_stars", label: "セブンスター" },
      { id: "mevius", label: "メビウス" },
      { id: "marlboro", label: "マールボロ" },
      { id: "lucky_strike", label: "ラッキーストライク" },
      { id: "kent", label: "ケント" },
      { id: "camel", label: "キャメル" },
      { id: "winston", label: "ウィンストン" },
      { id: "parliament", label: "パーラメント" },
      { id: "lark", label: "ラーク" },
      { id: "peace", label: "ピース" },
      { id: "hope", label: "ホープ" },
      { id: "cabin", label: "キャビン" },
      { id: "caster", label: "キャスター" },
      { id: "pianissimo", label: "ピアニッシモ" },
      { id: "virginia_s", label: "ヴァージニア・エス" },
      { id: "hi_lite", label: "ハイライト" },
      { id: "short_hope", label: "ショートホープ" },
      { id: "american_spirit", label: "アメリカンスピリット" },
      { id: "natural_american_spirit", label: "ナチュラルアメリカンスピリット" },
      { id: "philip_morris", label: "フィリップモリス" },
      { id: "dunhill", label: "ダンヒル" },
      { id: "koukoku", label: "光国" },
    ],
  },
  {
    label: "加熱式たばこ",
    options: [
      { id: "iqos_terea", label: "IQOS（テリア）" },
      { id: "iqos_sentia", label: "IQOS（センティア）" },
      { id: "iqos_heets", label: "IQOS（ヒーツ）" },
      { id: "ploom_mevius", label: "Ploom（メビウス）" },
      { id: "ploom_with", label: "Ploom（ウィズ系）" },
      { id: "glo_neostiks", label: "glo（ネオスティック）" },
      { id: "pulze", label: "Pulze（パルス）" },
    ],
  },
  {
    label: "その他",
    options: [
      { id: "other", label: "その他の銘柄" },
      { id: "none", label: "吸っていない／未設定" },
    ],
  },
];

export const CIGARETTE_BRAND_IDS = CIGARETTE_BRAND_GROUPS.flatMap((g) =>
  g.options.map((o) => o.id),
) as [string, ...string[]];

const LABEL_BY_ID = new Map(
  CIGARETTE_BRAND_GROUPS.flatMap((g) => g.options.map((o) => [o.id, o.label] as const)),
);

export function brandLabel(id: string | null | undefined): string {
  if (!id) return "未設定";
  return LABEL_BY_ID.get(id) ?? id;
}

export function isValidBrandId(id: string): boolean {
  return LABEL_BY_ID.has(id);
}
