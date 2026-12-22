import { NextResponse, connection } from "next/server";
import { getDbAsync, getDefaultTakmirDecrees } from "@/lib/db";
import { TakmirDecree } from "@/lib/types";

export async function GET() {
  await connection();
  try {
    const db = await getDbAsync();
    const list: TakmirDecree[] =
      Array.isArray(db.skTakmirList) && db.skTakmirList.length > 0
        ? db.skTakmirList
        : getDefaultTakmirDecrees();

    const published = list
      .filter((item) => item.isPublished !== false)
      .sort((a, b) => {
        if (Boolean(a.isFeatured) !== Boolean(b.isFeatured)) {
          return a.isFeatured ? -1 : 1;
        }
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });

    return NextResponse.json(
      {
        success: true,
        decrees: published,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/takmir-sk error:", error);
    return NextResponse.json({
      success: true,
      decrees: getDefaultTakmirDecrees(),
    });
  }
}
