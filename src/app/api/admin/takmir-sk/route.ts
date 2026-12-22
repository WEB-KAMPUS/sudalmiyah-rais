import { NextRequest, NextResponse, connection } from "next/server";
import { z } from "zod";
import { getDbAsync, getDefaultTakmirDecrees, logSecurityEvent, saveDbField } from "@/lib/db";
import { sanitizeString, verifySessionToken } from "@/lib/security";
import { TakmirDecree, TakmirStructureSection } from "@/lib/types";

const sectionSchema = z.object({
  roleTitle: z.string().min(2, "Nama bagian/jabatan minimal 2 karakter").max(120),
  leaderLabel: z.string().max(60).optional().or(z.literal("")),
  leaderName: z.string().max(150).optional().or(z.literal("")),
  members: z.array(z.string().max(150)).optional(),
});

const takmirSkSchema = z.object({
  mosqueId: z.string().min(2, "Masjid wajib dipilih").max(80),
  mosqueName: z.string().min(3, "Nama masjid wajib diisi").max(150),
  title: z.string().min(3, "Judul SK / Dokumen minimal 3 karakter").max(250),
  docNumber: z.string().min(2, "Nomor SK / Surat minimal 2 karakter").max(150),
  period: z.string().max(80).optional().or(z.literal("")),
  issuer: z.string().max(200).optional().or(z.literal("")),
  date: z.string().max(100).optional().or(z.literal("")),
  category: z.string().max(150).optional().or(z.literal("")),
  description: z.string().max(1500).optional().or(z.literal("")),
  fileUrl: z.string().max(600).optional().or(z.literal("")),
  fileName: z.string().max(250).optional().or(z.literal("")),
  fileSize: z.string().max(50).optional().or(z.literal("")),
  isFeatured: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  sections: z.array(sectionSchema).optional(),
});

async function authorizeAdmin(request: NextRequest) {
  const token = request.cookies.get("sudalmiyah_session")?.value;
  if (!token) {
    return { error: NextResponse.json({ error: "Otentikasi dibutuhkan." }, { status: 401 }) };
  }
  const session = await verifySessionToken(token);
  if (!session || (session.role !== "ADMIN_TAKMIR" && session.role !== "PENGURUS_AGENDA")) {
    return { error: NextResponse.json({ error: "Akses ditolak." }, { status: 403 }) };
  }
  return { session };
}

function sanitizeSections(sections?: z.infer<typeof sectionSchema>[]): TakmirStructureSection[] | undefined {
  if (!Array.isArray(sections)) return undefined;
  const cleaned = sections
    .map((sec) => {
      const roleTitle = sanitizeString(sec.roleTitle);
      const leaderLabel = sec.leaderLabel ? sanitizeString(sec.leaderLabel) : undefined;
      const leaderName = sec.leaderName ? sanitizeString(sec.leaderName) : undefined;
      const members = Array.isArray(sec.members)
        ? sec.members.map((m) => sanitizeString(m)).filter(Boolean)
        : [];
      return {
        roleTitle,
        ...(leaderLabel ? { leaderLabel } : {}),
        ...(leaderName ? { leaderName } : {}),
        members,
      };
    })
    .filter((s) => s.roleTitle && (s.leaderName || (s.members && s.members.length > 0)));
  return cleaned.length > 0 ? cleaned : undefined;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await authorizeAdmin(request);
  if (auth.error) return auth.error;

  const db = await getDbAsync();
  const list =
    Array.isArray(db.skTakmirList) && db.skTakmirList.length > 0
      ? [...db.skTakmirList]
      : getDefaultTakmirDecrees();

  list.sort((a, b) => {
    if (Boolean(a.isFeatured) !== Boolean(b.isFeatured)) {
      return a.isFeatured ? -1 : 1;
    }
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });

  return NextResponse.json(
    {
      success: true,
      decrees: list,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  const auth = await authorizeAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = takmirSkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data SK Takmir tidak valid." },
        { status: 400 }
      );
    }

    const db = await getDbAsync({ fresh: true });
    if (!Array.isArray(db.skTakmirList) || db.skTakmirList.length === 0) {
      db.skTakmirList = getDefaultTakmirDecrees();
    }

    const d = parsed.data;
    const newDecree: TakmirDecree = {
      id: `sk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      mosqueId: sanitizeString(d.mosqueId),
      mosqueName: sanitizeString(d.mosqueName),
      title: sanitizeString(d.title),
      docNumber: sanitizeString(d.docNumber),
      period: d.period ? sanitizeString(d.period) : "2026 - 2031",
      issuer: d.issuer ? sanitizeString(d.issuer) : "LPCR-PM / Rektor Universitas Muhammadiyah Surakarta",
      date: d.date ? sanitizeString(d.date) : new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
      category: d.category ? sanitizeString(d.category) : "SK Takmir & Susunan Pengurus",
      description: d.description ? sanitizeString(d.description) : `Surat Keputusan penetapan dan susunan pengurus Takmir ${sanitizeString(d.mosqueName)}.`,
      fileUrl: d.fileUrl ? d.fileUrl.trim() : undefined,
      fileName: d.fileName ? sanitizeString(d.fileName) : undefined,
      fileSize: d.fileSize ? sanitizeString(d.fileSize) : undefined,
      isFeatured: Boolean(d.isFeatured),
      isPublished: d.isPublished !== false,
      sections: sanitizeSections(d.sections),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.skTakmirList.unshift(newDecree);
    await saveDbField("skTakmirList", db.skTakmirList);

    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    logSecurityEvent(
      "TAKMIR_SK_CREATED",
      auth.session.email || auth.session.name,
      ip,
      "SUCCESS",
      `Menambahkan SK Takmir: ${newDecree.title} (${newDecree.mosqueName})`
    );

    return NextResponse.json(
      {
        success: true,
        decree: newDecree,
        message: "SK & Susunan Takmir berhasil ditambahkan dan langsung tayang di halaman Sejarah.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/takmir-sk error:", error);
    return NextResponse.json({ error: "Gagal menyimpan SK Takmir." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await authorizeAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "ID SK Takmir wajib disertakan." }, { status: 400 });
    }

    const parsed = takmirSkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data SK Takmir tidak valid." },
        { status: 400 }
      );
    }

    const db = await getDbAsync({ fresh: true });
    if (!Array.isArray(db.skTakmirList) || db.skTakmirList.length === 0) {
      db.skTakmirList = getDefaultTakmirDecrees();
    }

    const index = db.skTakmirList.findIndex((item) => item.id === id);
    if (index === -1) {
      return NextResponse.json({ error: "SK Takmir tidak ditemukan." }, { status: 404 });
    }

    const existing = db.skTakmirList[index];
    const d = parsed.data;
    const updatedDecree: TakmirDecree = {
      ...existing,
      mosqueId: sanitizeString(d.mosqueId),
      mosqueName: sanitizeString(d.mosqueName),
      title: sanitizeString(d.title),
      docNumber: sanitizeString(d.docNumber),
      period: d.period ? sanitizeString(d.period) : existing.period,
      issuer: d.issuer ? sanitizeString(d.issuer) : existing.issuer,
      date: d.date ? sanitizeString(d.date) : existing.date,
      category: d.category ? sanitizeString(d.category) : existing.category,
      description: d.description ? sanitizeString(d.description) : existing.description,
      fileUrl: d.fileUrl !== undefined ? (d.fileUrl.trim() || undefined) : existing.fileUrl,
      fileName: d.fileName !== undefined ? (d.fileName ? sanitizeString(d.fileName) : undefined) : existing.fileName,
      fileSize: d.fileSize !== undefined ? (d.fileSize ? sanitizeString(d.fileSize) : undefined) : existing.fileSize,
      isFeatured: d.isFeatured !== undefined ? Boolean(d.isFeatured) : existing.isFeatured,
      isPublished: d.isPublished !== undefined ? Boolean(d.isPublished) : existing.isPublished,
      sections: d.sections !== undefined ? sanitizeSections(d.sections) : existing.sections,
      updatedAt: new Date().toISOString(),
    };

    db.skTakmirList[index] = updatedDecree;
    await saveDbField("skTakmirList", db.skTakmirList);

    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    logSecurityEvent(
      "TAKMIR_SK_UPDATED",
      auth.session.email || auth.session.name,
      ip,
      "SUCCESS",
      `Memperbarui SK Takmir #${id}: ${updatedDecree.title}`
    );

    return NextResponse.json({
      success: true,
      decree: updatedDecree,
      message: "SK & Susunan Takmir berhasil diperbarui.",
    });
  } catch (error) {
    console.error("PUT /api/admin/takmir-sk error:", error);
    return NextResponse.json({ error: "Gagal memperbarui SK Takmir." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authorizeAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "ID SK Takmir wajib disertakan." }, { status: 400 });
    }

    const db = await getDbAsync({ fresh: true });
    if (!Array.isArray(db.skTakmirList) || db.skTakmirList.length === 0) {
      db.skTakmirList = getDefaultTakmirDecrees();
    }

    const index = db.skTakmirList.findIndex((item) => item.id === id);
    if (index === -1) {
      return NextResponse.json({ error: "SK Takmir tidak ditemukan." }, { status: 404 });
    }

    if (body.isPublished !== undefined) {
      db.skTakmirList[index].isPublished = Boolean(body.isPublished);
    }
    if (body.isFeatured !== undefined) {
      db.skTakmirList[index].isFeatured = Boolean(body.isFeatured);
    }
    db.skTakmirList[index].updatedAt = new Date().toISOString();

    await saveDbField("skTakmirList", db.skTakmirList);

    return NextResponse.json({
      success: true,
      decree: db.skTakmirList[index],
      message: "Status SK Takmir berhasil diperbarui.",
    });
  } catch (error) {
    console.error("PATCH /api/admin/takmir-sk error:", error);
    return NextResponse.json({ error: "Gagal memperbarui status SK Takmir." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await authorizeAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim() || "";
    if (!id) {
      return NextResponse.json({ error: "ID SK Takmir tidak valid." }, { status: 400 });
    }

    const db = await getDbAsync({ fresh: true });
    if (!Array.isArray(db.skTakmirList) || db.skTakmirList.length === 0) {
      db.skTakmirList = getDefaultTakmirDecrees();
    }

    const target = db.skTakmirList.find((item) => item.id === id);
    if (!target) {
      return NextResponse.json({ error: "SK Takmir tidak ditemukan." }, { status: 404 });
    }

    db.skTakmirList = db.skTakmirList.filter((item) => item.id !== id);
    await saveDbField("skTakmirList", db.skTakmirList);

    const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";
    logSecurityEvent(
      "TAKMIR_SK_DELETED",
      auth.session.email || auth.session.name,
      ip,
      "SUCCESS",
      `Menghapus SK Takmir #${id}: ${target.title}`
    );

    return NextResponse.json({
      success: true,
      message: "SK Takmir berhasil dihapus.",
    });
  } catch (error) {
    console.error("DELETE /api/admin/takmir-sk error:", error);
    return NextResponse.json({ error: "Gagal menghapus SK Takmir." }, { status: 500 });
  }
}
