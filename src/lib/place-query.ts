/** Shared Prisma include for place detail / list DTOs */
export const placeDetailInclude = {
  author: { select: { id: true, name: true } },
  reviews: {
    select: {
      rating: true,
      userId: true,
      comment: true,
      createdAt: true,
      user: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" as const },
    take: 30,
  },
  likes: { select: { userId: true } },
  checkIns: {
    select: { userId: true, createdAt: true },
    orderBy: { createdAt: "desc" as const },
    take: 50,
  },
  closureReports: { select: { userId: true } },
  memory: {
    select: {
      id: true,
      imageUrl: true,
      createdAt: true,
      userId: true,
      user: { select: { name: true } },
    },
  },
  _count: {
    select: {
      likes: true,
      reviews: true,
      scans: true,
      checkIns: true,
      closureReports: true,
    },
  },
} as const;
