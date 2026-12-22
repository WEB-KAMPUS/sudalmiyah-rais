export type UserRole = "ADMIN_TAKMIR" | "PENGURUS_AGENDA" | "JAMAAH_MAHASISWA" | "JAMAAH_UMUM";

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  nim?: string;
  faculty?: string;
  phone?: string;
  createdAt: string;
}

export interface PrayerTime {
  name: "Subuh" | "Terbit" | "Dzuhur" | "Ashar" | "Maghrib" | "Isya";
  time: string;
  isNext?: boolean;
}

export interface DailySchedule {
  date: string;
  hijri: string;
  times: {
    Imsak: string;
    Subuh: string;
    Terbit: string;
    Dhuha: string;
    Dzuhur: string;
    Ashar: string;
    Maghrib: string;
    Isya: string;
  };
}

export type AgendaCategory = "SHALAT_JUMAT" | "KAJIAN_MAHASISWA" | "TABLIGH_AKBAR" | "TAHSIN" | "SOSIAL";

export interface Agenda {
  id: string;
  title: string;
  category: AgendaCategory;
  speaker: string;
  speakerRole: string;
  date: string;
  time: string;
  location: string;
  description: string;
  quota: number;
  registeredCount: number;
  isOpen: boolean;
  requiresRegistration: boolean;
  bannerUrl?: string;
  targetAudience?: string;
  createdAt: string;
  isCompleted?: boolean;
  completedAt?: string;
  actualAttendees?: number | null;
  documentationPhotos?: string[];
  summaryNote?: string;
}

export interface FridayOfficerSchedule {
  id: string;
  mosqueId?: string;
  mosqueName?: string;
  mosqueLocation?: string;
  date: string;
  hijriDate: string;
  khatibName: string;
  khatibTitle: string;
  khatibPhotoUrl: string;
  khutbahTheme: string;
  imamName: string;
  imamRole: string;
  muadzinName: string;
  muadzinRole: string;
  time: string;
  notes?: string;
  updatedAt: string;
  infaqAmount?: number | null;
  infaqPeriod?: string;
  infaqNotes?: string;
  monthlyInfaqPrevAmount?: number | null;
  monthlyInfaqPrevPeriod?: string;
  monthlyInfaqPrevNotes?: string;
  monthlyInfaqCurrAmount?: number | null;
  monthlyInfaqCurrPeriod?: string;
  monthlyInfaqCurrNotes?: string;
}


export interface Registration {
  id: string;
  agendaId: string;
  agendaTitle: string;
  fullName: string;
  email: string;
  phone: string;
  isUmsStudent: boolean;
  nim?: string;
  faculty?: string;
  ticketCode?: string;
  status: "CONFIRMED" | "ATTENDED" | "CANCELLED";
  registeredAt: string;
  attendedAt?: string;
  checkInMethod?: "QR_DYNAMIC" | "MANUAL_ADMIN" | "PRE_REGISTER";
  participantRole?: "MAHASISWA" | "DOSEN_KARYAWAN" | "UMUM";
  locationVerified?: boolean;
  photoUrl?: string;
}

export type PrayerName = "SUBUH" | "DZUHUR" | "ASHAR" | "MAGHRIB" | "ISYA";

export interface PrayerAttendance {
  id: string;
  prayerName: PrayerName;
  mosqueId: string;
  mosqueName: string;
  mosqueLocation?: string;
  fullName: string;
  participantRole: "MAHASISWA" | "DOSEN_KARYAWAN" | "UMUM";
  nim?: string;
  faculty?: string;
  phone?: string;
  email?: string;
  photoUrl: string;
  ticketCode: string;
  attendedAt: string;
  date: string;
  userLat: number;
  userLng: number;
  locationVerified: boolean;
  distanceMeters?: number;
  gpsAccuracyMeters?: number;
  marbotPresent?: boolean;
  marbotName?: string;
  marbotSignatureUrl?: string;
  marbotNotes?: string;
  marbotVerifiedBy?: string;
  marbotVerifiedAt?: string;
}

export interface PopupBanner {
  id: string;
  imageUrl: string;
  title: string;
  targetUrl: string;
  detectedCategory?: string;
  aiReasoning?: string;
  isActive: boolean;
  updatedAt: string;
  startDate?: string;
  expiresAt?: string | null;
  durationDays?: number | null;
  linkedAgendaId?: string;
  linkedAgendaTitle?: string;
}

export function isPopupExpired(popup: { expiresAt?: string | null } | null | undefined): boolean {
  if (!popup || !popup.expiresAt) return false;
  const expiryTime = new Date(popup.expiresAt).getTime();
  if (isNaN(expiryTime)) return false;
  return Date.now() > expiryTime;
}

export function getPopupRemainingTime(popup: { expiresAt?: string | null } | null | undefined): {
  isExpired: boolean;
  isUnlimited: boolean;
  label: string;
  shortLabel: string;
  days: number;
  hours: number;
  minutes: number;
} {
  if (!popup || !popup.expiresAt) {
    return {
      isExpired: false,
      isUnlimited: true,
      label: "Tayang tanpa batas waktu",
      shortLabel: "Tanpa Batas",
      days: 0,
      hours: 0,
      minutes: 0,
    };
  }

  const expiryTime = new Date(popup.expiresAt).getTime();
  if (isNaN(expiryTime)) {
    return {
      isExpired: false,
      isUnlimited: true,
      label: "Tayang tanpa batas waktu",
      shortLabel: "Tanpa Batas",
      days: 0,
      hours: 0,
      minutes: 0,
    };
  }

  const diffMs = expiryTime - Date.now();
  if (diffMs <= 0) {
    return {
      isExpired: true,
      isUnlimited: false,
      label: "Masa tayang telah selesai (Kedaluwarsa)",
      shortLabel: "Kedaluwarsa",
      days: 0,
      hours: 0,
      minutes: 0,
    };
  }

  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  let timeString = "";
  if (days > 0) {
    timeString = `${days} hari ${hours} jam`;
  } else if (hours > 0) {
    timeString = `${hours} jam ${minutes} menit`;
  } else {
    timeString = `${Math.max(1, minutes)} menit`;
  }

  return {
    isExpired: false,
    isUnlimited: false,
    label: `Sisa waktu: ${timeString}`,
    shortLabel: `${timeString} lagi`,
    days,
    hours,
    minutes,
  };
}

export type TransactionType = "INCOME" | "EXPENSE";

export type FinancialCategory =
  | "INFAQ_JUMAT"
  | "SEDEKAH_SUBUH"
  | "WAKAF_RENOVASI"
  | "PEMBANGUNAN"
  | "OPERASIONAL"
  | "HONORARIUM"
  | "KEGIATAN_SOSIAL"
  | "LAINNYA";

export interface FinancialRecord {
  id: string;
  title: string;
  type: TransactionType;
  category: FinancialCategory;
  amount: number;
  date: string;
  mosqueName?: string;
  donorName?: string;
  proofUrl?: string;
  description: string;
  isVerified: boolean;
  verifiedBy?: string;
  updatedAt?: string;
}

export interface DonationCampaign {
  id: string;
  title: string;
  targetAmount: number;
  collectedAmount: number;
  deadline: string;
  description: string;
  isActive: boolean;
}

export interface FacilityBooking {
  id: string;
  applicantName: string;
  organization: string;
  applicantPhone: string;
  nim: string;
  mosqueName?: string;
  facilityName: string;
  eventTitle: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  letterUrl?: string;
  notes?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
}

export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  ipAddress: string;
  action: string;
  actor: string;
  status: "SUCCESS" | "WARNING" | "BLOCKED";
  details: string;
}

export interface QrisSettings {
  id: string;
  imageUrl: string;
  secondaryImageUrl?: string;
  merchantName: string;
  secondaryMerchantName?: string;
  nmid: string;
  secondaryNmid?: string;
  institution: string;
  updatedAt: string;
}

export interface MosqueBankInfo {
  mosqueId: string;
  mosqueName: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  qrisImageUrl: string;
  qrisMerchantName?: string;
  qrisNmid?: string;
  notes?: string;
  virtualBankUrl?: string;
  description?: string;
  tagline?: string;
  isActive: boolean;
  updatedAt: string;
}

export type FeedbackCategory =
  | "IDARAH"
  | "IMARAH"
  | "RIAYAH"
  | "RAMAH_DIFABEL"
  | "ECO_MOSQUE"
  | "KEAMANAN"
  | "LAINNYA";

export type FeedbackStatus = "BARU" | "DITINJAU" | "DITINDAKLANJUTI" | "DIARSIPKAN";

export interface MosqueFeedback {
  id: string;
  name: string;
  isAnonymous: boolean;
  contact?: string;
  targetMosque: string;
  category: FeedbackCategory;
  rating: number;
  message: string;
  status: FeedbackStatus;
  adminResponse?: string;
  respondedAt?: string;
  respondedBy?: string;
  createdAt: string;
}

export type DocumentCategory =
  | "TARJIH_FIQIH"
  | "IDEOLOGI"
  | "KEMUHAMMADIYAHAN"
  | "DOKUMEN_MUKTAMAR"
  | "PANDUAN_MASJID"
  | "UMUM";

export interface DownloadDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  categoryLabel?: string;
  description: string;
  author: string;
  fileUrl: string;
  fileName: string;
  fileSize?: string;
  fileFormat: string;
  downloadCount: number;
  publishedYear?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ManualNewsItem {
  id: string;
  title: string;
  excerpt: string;
  content: string[];
  imageUrl: string;
  publishedAt: string;
  badge: string;
  badgeClass?: string;
  sourceDomain?: string;
  sourceUrl?: string;
  author?: string;
  createdAt: string;
  updatedAt?: string;
  isPublished?: boolean;
}

export interface KhutbahItem {
  id: string;
  title: string;
  slug: string;
  theme?: string;
  source: "SUARA_MUHAMMADIYAH" | "TAKMIR_MASJID";
  author: string;
  date: string;
  summary: string;
  firstKhutbah: string;
  secondKhutbah: string;
  fullContent?: string;
  fileUrl?: string;
  fileName?: string;
  sourceUrl?: string;
  isPublished?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface InfaqHadith {
  id: number;
  theme: string;
  themeEn?: string;
  arabic: string;
  translation: string;
  translationEn?: string;
  source: string;
  fadhilah: string;
  fadhilahEn?: string;
  isActive?: boolean;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface TakmirStructureSection {
  roleTitle: string;
  leaderLabel?: string;
  leaderName?: string;
  members?: string[];
}

export interface TakmirDecree {
  id: string;
  mosqueId: string;
  mosqueName: string;
  title: string;
  docNumber: string;
  period: string;
  issuer: string;
  date: string;
  category: string;
  description: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: string;
  isFeatured?: boolean;
  isPublished?: boolean;
  sections?: TakmirStructureSection[];
  createdAt: string;
  updatedAt?: string;
}
