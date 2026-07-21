import "dotenv/config";
import bcrypt from "bcryptjs";
import { createScriptPrisma } from "./script-prisma";

const prisma = createScriptPrisma();

async function main() {
  await prisma.pointEvent.deleteMany();
  await prisma.scan.deleteMany();
  await prisma.like.deleteMany();
  await prisma.review.deleteMany();
  await prisma.smokingPlace.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("password", 10);

  const demo = await prisma.user.create({
    data: {
      name: "デモ太郎",
      email: "demo@ashmap.local",
      passwordHash,
      points: 20,
    },
  });

  const alice = await prisma.user.create({
    data: {
      name: "アリス",
      email: "alice@ashmap.local",
      passwordHash,
      points: 5,
    },
  });

  // Sample places around Tokyo Station
  const samples = [
    {
      title: "丸の内口脇スペース",
      description: "屋根なし。灰皿あり。朝は空いていることが多い。",
      latitude: 35.6817,
      longitude: 139.7671,
      address: "東京都千代田区丸の内",
      placeType: "outdoor",
      authorId: demo.id,
      rating: 4,
    },
    {
      title: "八重洲地下連絡通路付近",
      description: "屋内寄り。狭いが雨の日は助かる。",
      latitude: 35.6804,
      longitude: 139.7692,
      address: "東京都中央区八重洲",
      placeType: "station",
      authorId: alice.id,
      rating: 3,
    },
    {
      title: "皇居外苑沿いベンチ裏",
      description: "風通し良い。観光客多め。",
      latitude: 35.6825,
      longitude: 139.7595,
      address: "東京都千代田区皇居外苑",
      placeType: "outdoor",
      authorId: alice.id,
      rating: 5,
    },
    {
      title: "有楽町ガード下",
      description: "夜はにぎやか。灰皿は少なめ。",
      latitude: 35.6751,
      longitude: 139.7633,
      address: "東京都千代田区有楽町",
      placeType: "outdoor",
      authorId: demo.id,
      rating: 2,
    },
  ];

  for (const s of samples) {
    const { rating, ...placeData } = s;
    const place = await prisma.smokingPlace.create({ data: placeData });
    await prisma.review.create({
      data: {
        placeId: place.id,
        userId: placeData.authorId === demo.id ? alice.id : demo.id,
        rating,
        comment: rating >= 4 ? "使いやすい" : "まあ普通",
      },
    });
    if (rating >= 4) {
      await prisma.like.create({
        data: {
          placeId: place.id,
          userId: placeData.authorId === demo.id ? alice.id : demo.id,
        },
      });
    }
  }

  console.log("Seeded demo users and sample smoking places.");
  console.log("  demo@ashmap.local / password");
  console.log("  alice@ashmap.local / password");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
