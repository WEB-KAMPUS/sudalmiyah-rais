import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDbAsync, logSecurityEvent, saveDbField } from "@/lib/db";
import { checkRateLimit, sanitizeString } from "@/lib/security";
import { FacilityBooking } from "@/lib/types";

const DEFAULT_PAK_DODI_WA = "628122684688";

function formatPakDodiNotificationMessage(booking: FacilityBooking): string {
  return [
    "*NOTIFIKASI PEMINJAMAN RUANG / FASILITAS MASJID UMS*",
    "Assalamu'alaikum Pak Dodi, ada pengajuan peminjaman baru di Portal Resmi Masjid Kampus UMS:",
    "",
    `• Penanggung Jawab: ${booking.applicantName}`,
    `• NIM: ${booking.nim}`,
    `• No. WhatsApp Peminjam: ${booking.applicantPhone}`,
    `• Organisasi / Lembaga: ${booking.organization}`,
    `• Masjid: ${booking.mosqueName || "Masjid Hj. Sudalmiyah Rais"}`,
    `• Ruang / Fasilitas / Barang: ${booking.facilityName}`,
    `• Nama Agenda: ${booking.eventTitle}`,
    `• Jadwal: ${booking.eventDate} (${booking.startTime} - ${booking.endTime} WIB)`,
    ...(booking.letterUrl ? [`• Tautan Surat: ${booking.letterUrl}`] : []),
    ...(booking.notes ? [`• Catatan: ${booking.notes}`] : []),
    "",
    "Status saat ini: PENDING (Menunggu Verifikasi / ACC).",
  ].join("\n");
}

async function sendAutoWhatsappNotification(
  booking: FacilityBooking
): Promise<{ sent: boolean; channel?: string }> {
  const targetWa = (process.env.PAK_DODI_WA_NUMBER || DEFAULT_PAK_DODI_WA).replace(/[^0-9]/g, "");
  const message = formatPakDodiNotificationMessage(booking);

  const fonnteToken = process.env.FONNTE_TOKEN?.trim();
  if (fonnteToken) {
    try {
      const res = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          Authorization: fonnteToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ target: targetWa, message }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) return { sent: true, channel: "fonnte" };
    } catch (err) {
      console.warn("Fonnte WhatsApp notification error:", err);
    }
  }

  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: targetWa, phone: targetWa, message, booking }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) return { sent: true, channel: "webhook" };
    } catch (err) {
      console.warn("WhatsApp webhook notification error:", err);
    }
  }

  const callMeBotKey = process.env.CALLMEBOT_APIKEY?.trim();
  if (callMeBotKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        targetWa
      )}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(callMeBotKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (res.ok) return { sent: true, channel: "callmebot" };
    } catch (err) {
      console.warn("CallMeBot WhatsApp notification error:", err);
    }
  }

  return { sent: false };
}

const bookingSchema = z.object({
  applicantName: z.string().min(3).max(80),
  organization: z.string().min(3).max(100),
  applicantPhone: z.string().min(10).max(16),
  nim: z.string().min(6).max(20),
  mosqueName: z.string().max(100).optional().or(z.literal("")),
  facilityName: z.string().min(2).max(100),
  eventTitle: z.string().min(5).max(150),
  eventDate: z.string().min(10).max(10),
  startTime: z.string().min(4).max(10),
  endTime: z.string().min(4).max(10),
  letterUrl: z.string().max(400).optional().or(z.literal("")),
  notes: z.string().max(400).optional().or(z.literal("")),
});

export async function GET() {
  const db = await getDbAsync();
  return NextResponse.json({ bookings: db.facilityBookings });
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "127.0.0.1";

  const rateLimitResult = checkRateLimit(`booking-${ip}`, 5, 60 * 1000);
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak pengajuan. Silakan tunggu beberapa menit." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parseResult = bookingSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Data pengajuan tidak valid", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    const db = await getDbAsync({ fresh: true });

    const newBooking: FacilityBooking = {
      id: `bkg-${Date.now().toString(36)}`,
      applicantName: sanitizeString(data.applicantName),
      organization: sanitizeString(data.organization),
      applicantPhone: sanitizeString(data.applicantPhone),
      nim: sanitizeString(data.nim).toUpperCase(),
      mosqueName: data.mosqueName ? sanitizeString(data.mosqueName) : "Masjid Hj. Sudalmiyah Rais",
      facilityName: sanitizeString(data.facilityName),
      eventTitle: sanitizeString(data.eventTitle),
      eventDate: data.eventDate,
      startTime: data.startTime,
      endTime: data.endTime,
      letterUrl: data.letterUrl ? sanitizeString(data.letterUrl) : undefined,
      notes: data.notes ? sanitizeString(data.notes) : undefined,
      status: "PENDING",
      submittedAt: new Date().toISOString(),
    };

    db.facilityBookings.unshift(newBooking);
    await saveDbField("facilityBookings", db.facilityBookings);

    const waDispatch = await sendAutoWhatsappNotification(newBooking);

    logSecurityEvent(
      "FACILITY_BOOKING_SUBMITTED",
      newBooking.nim,
      ip,
      "SUCCESS",
      `Permohonan izin ruang/fasilitas: ${newBooking.facilityName} (${newBooking.mosqueName || "Masjid Kampus"}) oleh ${newBooking.organization}${waDispatch.sent ? ` [WA Auto via ${waDispatch.channel}]` : ""}`
    );

    return NextResponse.json(
      {
        success: true,
        message: "Permohonan peminjaman ruang berhasil diajukan dan sedang menunggu verifikasi takmir.",
        booking: newBooking,
        autoWaNotified: waDispatch.sent,
        notificationChannel: waDispatch.channel,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Booking Submit Error:", error);
    return NextResponse.json({ error: "Gagal memproses permohonan peminjaman." }, { status: 500 });
  }
}
