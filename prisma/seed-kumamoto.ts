import "dotenv/config";
import { createScriptPrisma } from "./script-prisma";

const prisma = createScriptPrisma();

/** 東横INN熊本空港（大津町室）付近のコンビニ — デモ喫煙所 */
const KUMAMOTO_CONVINI = [
  {
    title: "セブンイレブン熊本大津室店",
    description: "デモ。東横イン熊本空港から徒歩圏。駐車場脇想定。",
    latitude: 32.8867979,
    longitude: 130.8547403,
    address: "熊本県菊池郡大津町大字室",
    placeType: "outdoor",
    rating: 4,
  },
  {
    title: "ファミリーマート大津室店",
    description: "デモ。ホテル東側。灰皿あり想定。",
    latitude: 32.887346,
    longitude: 130.8649749,
    address: "熊本県菊池郡大津町大字大津",
    placeType: "outdoor",
    rating: 3,
  },
  {
    title: "デイリーヤマザキ熊本大津室店",
    description: "デモ。肥後大津駅方面。屋根なし想定。",
    latitude: 32.8742642,
    longitude: 130.8655536,
    address: "熊本県菊池郡大津町室247-1",
    placeType: "outdoor",
    rating: 5,
  },
  {
    title: "ローソン肥後大津駅南店",
    description: "デモ。駅南。夜でも使いやすい想定。",
    latitude: 32.8758388,
    longitude: 130.8653567,
    address: "熊本県菊池郡大津町大字室215-26",
    placeType: "outdoor",
    rating: 4,
  },
  {
    title: "ローソン菊池大津町杉水店",
    description: "デモ。ホテル北側・空港寄り。",
    latitude: 32.8989914,
    longitude: 130.853728,
    address: "熊本県菊池郡大津町杉水",
    placeType: "outdoor",
    rating: 2,
  },
] as const;

async function main() {
  let demo = await prisma.user.findUnique({
    where: { email: "demo@ashmap.local" },
  });
  let alice = await prisma.user.findUnique({
    where: { email: "alice@ashmap.local" },
  });

  if (!demo || !alice) {
    throw new Error("デモユーザーがありません。先に npm run db:seed を実行してください。");
  }

  // 同名デモが既にあれば削除して入れ直し
  const titles = KUMAMOTO_CONVINI.map((c) => c.title);
  const existing = await prisma.smokingPlace.findMany({
    where: { title: { in: [...titles] } },
    select: { id: true },
  });
  if (existing.length > 0) {
    const ids = existing.map((e) => e.id);
    await prisma.like.deleteMany({ where: { placeId: { in: ids } } });
    await prisma.review.deleteMany({ where: { placeId: { in: ids } } });
    await prisma.scan.deleteMany({ where: { placeId: { in: ids } } });
    await prisma.smokingPlace.deleteMany({ where: { id: { in: ids } } });
  }

  for (let i = 0; i < KUMAMOTO_CONVINI.length; i++) {
    const s = KUMAMOTO_CONVINI[i];
    const authorId = i % 2 === 0 ? demo.id : alice.id;
    const place = await prisma.smokingPlace.create({
      data: {
        title: s.title,
        description: s.description,
        latitude: s.latitude,
        longitude: s.longitude,
        address: s.address,
        placeType: s.placeType,
        authorId,
      },
    });
    await prisma.review.create({
      data: {
        placeId: place.id,
        userId: authorId === demo.id ? alice.id : demo.id,
        rating: s.rating,
        comment: "デモデータ（東横イン熊本空港付近）",
      },
    });
    if (s.rating >= 4) {
      await prisma.like.create({
        data: {
          placeId: place.id,
          userId: authorId === demo.id ? alice.id : demo.id,
        },
      });
    }
  }

  console.log(`Added ${KUMAMOTO_CONVINI.length} convenience-store demos near Toyoko Inn Kumamoto Airport.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
