export type LanguageCode = "en" | "zh";
export type PlatformRole = "student" | "merchant" | "traveler" | "reviewer";

export type JoinRequestStatus = "pending" | "accepted" | "rejected" | "withdrawn" | "expired";
export type GroupLifecycleStatus =
  | "recruiting"
  | "coordinating"
  | "ready_to_book"
  | "booking_reported"
  | "completed"
  | "cancelled"
  | "expired";
export type ParticipantAgreementStatus = "not_confirmed" | "confirmed" | "needs_reconfirmation";

export type FareSource = "unknown" | "user_estimate" | "user_entered_quote";
export type RiskSeverity = "Low" | "Medium" | "High" | "Unknown";
export type ReportCategory =
  | "scam_otp"
  | "harassment"
  | "hate_discrimination"
  | "inappropriate_content"
  | "spam"
  | "impersonation"
  | "privacy_leak"
  | "trip_dispute"
  | "other";
export type ReportStatus =
  | "submitted"
  | "reviewing"
  | "awaiting_evidence"
  | "action_taken"
  | "insufficient_evidence"
  | "no_violation"
  | "withdrawn";
export type ReviewRequestStatus = "none" | "requested" | "reviewing" | "upheld" | "changed";
export type EnforcementAction =
  | "no_action"
  | "warning"
  | "remove_content"
  | "restrict_new_contacts"
  | "restrict_posting"
  | "suspend_account";

export type WhoCanMessage = "everyone" | "accepted_members" | "nobody";
export type MealMode = "Group deals" | "Shared delivery" | "Dine together";
export type DietaryTagSource = "Merchant-provided" | "Participant preference" | "Not verified";
export type FeedbackCategory = "Feature request" | "Bug" | "General";
export type FeedbackStatus = "Received" | "In review" | "Responded" | "Closed";

export interface CampusLocation {
  id: string;
  name: string;
  area: string;
  bayDetail: string;
  stepFreeNote: string;
  lat?: number;
  lng?: number;
  hasCoordinates: boolean;
}

export const CAMPUS_LOCATIONS: CampusLocation[] = [
  {
    id: "loc-apu-block-c",
    name: "APU Block C Pickup Bay",
    area: "APU · Bukit Jalil",
    bayDetail: "Ground-floor covered driveway outside Lift Core B",
    stepFreeNote: "Lift Core B → covered concourse → level curb pickup bay (vehicle access still checked in Grab).",
    lat: 3.0555,
    lng: 101.7005,
    hasCoordinates: true,
  },
  {
    id: "loc-apu-main-gate",
    name: "APU Main Gate Drop-off",
    area: "APU · Bukit Jalil",
    bayDetail: "Main guardhouse lay-by beside Technology Park Malaysia road",
    stepFreeNote: "Flat paved walkway from main foyer.",
    lat: 3.0548,
    lng: 101.6994,
    hasCoordinates: true,
  },
  {
    id: "loc-apu-block-a",
    name: "APU Block A Atrium Bay",
    area: "APU · Bukit Jalil",
    bayDetail: "East student drop-off loop",
    stepFreeNote: "Ramped atrium exit to roadside bay.",
    lat: 3.0561,
    lng: 101.7012,
    hasCoordinates: true,
  },
  {
    id: "loc-bj-lrt",
    name: "Bukit Jalil LRT",
    area: "Bukit Jalil",
    bayDetail: "Entrance A ride-hailing lay-by",
    stepFreeNote: "Station lift access available; check active status on site.",
    lat: 3.0587,
    lng: 101.6917,
    hasCoordinates: true,
  },
  {
    id: "loc-pavilion-bj",
    name: "Pavilion Bukit Jalil",
    area: "Bukit Jalil",
    bayDetail: "Main Entrance Piazza drop-off",
    stepFreeNote: "Level entrance with wide sliding doors.",
    lat: 3.0513,
    lng: 101.6717,
    hasCoordinates: true,
  },
  {
    id: "loc-sri-petaling",
    name: "Sri Petaling LRT",
    area: "Sri Petaling",
    bayDetail: "Front station pick-up lane",
    stepFreeNote: "Street-level drop-off bay.",
    lat: 3.0617,
    lng: 101.6869,
    hasCoordinates: true,
  },
  {
    id: "loc-klia",
    name: "KLIA Terminal 1",
    area: "Sepang",
    bayDetail: "Level 3 / E-hailing Door 4",
    stepFreeNote: "E-hailing designated zone via terminal lifts.",
    hasCoordinates: false,
  },
];

export function findLocationById(idOrName: string): CampusLocation | undefined {
  const needle = idOrName.trim().toLowerCase();
  return CAMPUS_LOCATIONS.find(
    (loc) => loc.id.toLowerCase() === needle || loc.name.toLowerCase() === needle
  );
}

export function normalizePlaceKey(value: string): string {
  const loc = findLocationById(value);
  if (loc) return loc.id;
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// ==========================================
// Asia/Kuala_Lumpur (UTC+8) Time Helpers
// ==========================================
export const KL_TIMEZONE = "Asia/Kuala_Lumpur";
const KL_OFFSET_MS = 8 * 60 * 60 * 1000;

export function formatKLDate(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + KL_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export function formatKLTime(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + KL_OFFSET_MS);
  return shifted.toISOString().slice(11, 16);
}

export function relativeDateKL(offsetDays: number, base: Date = new Date()): string {
  const shifted = new Date(base.getTime() + KL_OFFSET_MS + offsetDays * 86400000);
  return shifted.toISOString().slice(0, 10);
}

export function toUtcIsoKL(dateStr: string, timeStr: string): string {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : formatKLDate();
  const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : "12:00";
  const dt = new Date(`${cleanDate}T${cleanTime}:00+08:00`);
  if (Number.isNaN(dt.getTime())) {
    return new Date().toISOString();
  }
  return dt.toISOString();
}

export function getWindowBoundsUtc(
  dateStr: string,
  preferredTime: string,
  beforeMins: number,
  afterMins: number
): { startMs: number; endMs: number; centerMs: number } {
  const centerMs = new Date(toUtcIsoKL(dateStr, preferredTime)).getTime();
  return {
    startMs: centerMs - Math.max(0, beforeMins) * 60000,
    endMs: centerMs + Math.max(0, afterMins) * 60000,
    centerMs,
  };
}

export function timeWindowsOverlap(
  a: { date: string; time: string; beforeMins: number; afterMins: number },
  b: { date: string; time: string; beforeMins: number; afterMins: number }
): { overlaps: boolean; diffMinutes: number } {
  const boundsA = getWindowBoundsUtc(a.date, a.time, a.beforeMins, a.afterMins);
  const boundsB = getWindowBoundsUtc(b.date, b.time, b.beforeMins, b.afterMins);
  const overlaps = boundsA.startMs <= boundsB.endMs && boundsB.startMs <= boundsA.endMs;
  const diffMinutes = Math.round((boundsB.centerMs - boundsA.centerMs) / 60000);
  return { overlaps, diffMinutes };
}

export function isPastDepartureKL(
  dateStr: string,
  timeStr: string,
  graceMinutes: number = 0,
  now: Date = new Date()
): boolean {
  const targetMs = new Date(toUtcIsoKL(dateStr, timeStr)).getTime();
  return targetMs + graceMinutes * 60000 < now.getTime();
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// ==========================================
// Domain Entities
// ==========================================
export interface RestrictionRecord {
  id: string;
  userId: string;
  action: EnforcementAction;
  reason: string;
  reportId: string;
  startsAt: string;
  expiresAt: string | null;
  active: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  role: PlatformRole;
  university: string;
  email: string;
  emailVerified: boolean;
  bio: string;
  privacy: {
    profileVisibility: "campus" | "members_only";
    whoCanMessage: WhoCanMessage;
    showInCampusRecommendations: boolean;
  };
  blockedUserIds: string[];
  restrictions: RestrictionRecord[];
  isSynthetic: boolean;
}

export interface GroupFare {
  amount: number | null;
  currency: "MYR";
  source: FareSource;
  perPersonOrTotal: "total" | "per_person";
  splitMethod: string;
  updatedAt: string;
}

export interface GroupParticipant {
  userId: string;
  name: string;
  partySize: number;
  pickupNote: string;
  dropoffNote: string;
  agreementStatus: ParticipantAgreementStatus;
  agreedVersion: number;
  agreedAmount: number | null;
  bookingReportedConfirmed: boolean;
  joinedAt: string;
}

export interface JoinRequest {
  id: string;
  groupId: string;
  requesterId: string;
  requesterName: string;
  partySize: number;
  smallBags: number;
  largeBags: number;
  requestedPickup: string;
  requestedDropoff: string;
  note: string;
  status: JoinRequestStatus;
  waitlistedNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupAgreementChange {
  version: number;
  changedBy: string;
  summary: string;
  at: string;
}

export interface RideGroup {
  id: string;
  title: string;
  organizerId: string;
  organizerName: string;
  organizerEmailVerified: boolean;
  organizerUniversity: string;
  originArea: string;
  pickupPointId: string;
  pickupPointName: string;
  destinationId: string;
  destinationName: string;
  departureDate: string;
  preferredTime: string;
  windowMinutesBefore: number;
  windowMinutesAfter: number;
  departureUtc: string;
  departureMode: "now" | "plan_ahead";
  partyTarget: number;
  smallBags: number;
  largeBags: number;
  allowDifferentStops: boolean;
  maxExtraWaitMins: number;
  languagePreference: string;
  accessibilityNeeded: boolean;
  accessibilityNote: string;
  bookingCoordinatorId: string;
  bookingCoordinatorName: string;
  fare: GroupFare;
  lifecycle: GroupLifecycleStatus;
  agreementVersion: number;
  changeHistory: GroupAgreementChange[];
  participants: GroupParticipant[];
  joinRequests: JoinRequest[];
  grabInviteLink: string;
  grabInviteVerified: boolean;
  bookingReportedAt?: string;
  bookingReportedBy?: string;
  isSynthetic: boolean;
  scenarioTag?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  time: string;
  createdAt: string;
  translationEn?: string;
  translationZh?: string;
  translationSource?: "live_ai" | "unavailable";
  hiddenByUser?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  context: string;
  category: "Ride" | "Meal" | "Community" | "Direct";
  relatedGroupId?: string;
  participantIds: string[];
  roles: PlatformRole[];
  unread: number;
  updatedAt: string;
  messages: ChatMessage[];
  isSynthetic: boolean;
}

export interface MealDeal {
  id: string;
  mode: "Group deals";
  title: string;
  description: string;
  merchantName: string;
  pricePerPortion: number;
  currency: "MYR";
  joinedPortions: number;
  minimumPortions: number;
  cutoffTimeKL: string;
  pickupWindow: string;
  pickupLocation: string;
  belowMinimumPolicy: string;
  dietaryLabel: string;
  dietarySource: DietaryTagSource;
  status: "Recruiting" | "Awaiting merchant confirmation" | "Merchant confirmed" | "Cancelled";
  participantUserIds: string[];
  paymentNotice: "Payment handled outside AtoX";
  isSynthetic: boolean;
}

export interface MealPlanRequest {
  id: string;
  mode: "Shared delivery" | "Dine together";
  title: string;
  organizerId: string;
  organizerName: string;
  venueOrPlatform: string;
  cutoffOrTimeKL: string;
  meetingOrDropoffPoint: string;
  deliveryFeeSource?: FareSource;
  deliverySplitRule?: string;
  dietaryPreference?: string;
  dietarySource: DietaryTagSource;
  partyTarget: number;
  joinedUserIds: string[];
  paymentNotice: "Payment handled outside AtoX";
  status: "Open" | "Coordinating" | "Left" | "Closed";
  isSynthetic: boolean;
}

export interface CommunityPost {
  id: string;
  category: "Ride buddy" | "Second-hand" | "Events" | "Skills" | "Campus life";
  audience: "students" | "travelers";
  authorId: string;
  author: string;
  school: string;
  title: string;
  body: string;
  time: string;
  replies: number;
  price?: string;
  status?: string;
  isSynthetic: boolean;
}

export interface EvidenceItem {
  id: string;
  reportId: string;
  kind: "message" | "post" | "attachment";
  messageId?: string;
  label: string;
  contentOrSummary: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  verifiedByPlatform: boolean;
  submittedAt: string;
  version: number;
}

export interface ReportAIAssist {
  category: ReportCategory;
  suggestedSeverity: RiskSeverity;
  evidenceMessageIds: string[];
  evidenceQuotes: string[];
  reason: string;
  missingContext: string;
  policyReference: string;
  analysisSource: "live_ai" | "rule_fallback" | "demo_simulation" | "manual_required";
}

export interface ReviewDecision {
  id: string;
  reportId: string;
  reviewerId: string;
  reviewerName: string;
  policyVersion: string;
  outcome: "action_taken" | "insufficient_evidence" | "no_violation" | "awaiting_evidence";
  severity: RiskSeverity;
  actionScope: EnforcementAction;
  decisionReason: string;
  startsAt: string;
  expiresAt: string | null;
  previousStatus: ReportStatus;
  nextStatus: ReportStatus;
  createdAt: string;
}

export interface AppealRecord {
  id: string;
  reportId: string;
  appellantId: string;
  reason: string;
  additionalNote: string;
  status: "pending" | "upheld" | "overturned";
  reviewedBy?: string;
  resolutionReason?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: "user" | "message" | "conversation" | "post" | "ride_group" | "meal_plan";
  targetId: string;
  targetUserId: string;
  targetSummaryPublic: string;
  category: ReportCategory;
  reasonNote: string;
  consentGranted: boolean;
  status: ReportStatus;
  reviewRequestStatus: ReviewRequestStatus;
  reviewRequestNote?: string;
  riskSuggestion: RiskSeverity;
  aiAssist?: ReportAIAssist;
  evidence: EvidenceItem[];
  decisions: ReviewDecision[];
  appeals: AppealRecord[];
  timeline: Array<{ at: string; actor: string; summary: string }>;
  createdAt: string;
  updatedAt: string;
  version: number;
  isSynthetic: boolean;
}

export interface AccountNotice {
  id: string;
  userId: string;
  reportId: string;
  ruleReference: string;
  affectedCapability: string;
  action: EnforcementAction;
  reason: string;
  startsAt: string;
  expiresAt: string | null;
  status: "active" | "expired" | "overturned";
}

export interface AppNotification {
  id: string;
  userId: string;
  kind: "ride_request" | "ride_update" | "safety_report" | "appeal" | "message";
  title: string;
  body: string;
  linkSection: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  userId: string;
  category: FeedbackCategory;
  title: string;
  description: string;
  pagePath: string;
  attachmentName?: string;
  replyContact?: string;
  status: FeedbackStatus;
  storageScope: "Saved in this demo only";
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
  at: string;
}

export interface ParentShareLink {
  token: string;
  groupId: string;
  createdByUserId: string;
  summaryText: string;
  expiresAt: string;
  revoked: boolean;
}

export interface TestEvidenceLog {
  interviewedCount: string;
  completedTasks: string;
  avgTime: string;
  testDate: string;
  method: string;
  issuesFound: string[];
  interviewSummaries: Array<{ id: string; participantLabel: string; summary: string; date: string }>;
}

export interface PlatformState {
  version: number;
  currentUserId: string;
  language: LanguageCode;
  accessibilityRequired: boolean;
  users: Record<string, UserAccount>;
  rideGroups: RideGroup[];
  conversations: Conversation[];
  mealDeals: MealDeal[];
  mealPlans: MealPlanRequest[];
  posts: CommunityPost[];
  savedPostIds: string[];
  hiddenPostIds: string[];
  reports: ReportRecord[];
  accountNotices: AccountNotice[];
  notifications: AppNotification[];
  feedback: FeedbackEntry[];
  auditLog: AuditEvent[];
  parentShares: ParentShareLink[];
  testEvidence: TestEvidenceLog;
  merchantProfile: {
    storeName: string;
    pickupLocation: string;
    operatingHours: string;
    contact: string;
    description: string;
  };
}

// ==========================================
// Validation Helpers (URLs & Attachments)
// ==========================================
export const OFFICIAL_GRAB_ENTRY_URL = "https://www.grab.com/my/";
const ALLOWED_GRAB_HOSTS = ["grab.com", "www.grab.com", "r.grab.com", "s.grab.com", "share.grab.com"];

export function validateGrabUrl(rawUrl: string): {
  valid: boolean;
  verifiedHost: boolean;
  normalizedUrl: string;
  reason?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, verifiedHost: false, normalizedUrl: "", reason: "URL is empty." };
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
    return {
      valid: false,
      verifiedHost: false,
      normalizedUrl: "",
      reason: "Blocked unsafe URL scheme.",
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, verifiedHost: false, normalizedUrl: "", reason: "Invalid URL format." };
  }
  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      verifiedHost: false,
      normalizedUrl: "",
      reason: "Only https:// URLs are accepted.",
    };
  }
  const host = parsed.hostname.toLowerCase();
  const verifiedHost =
    ALLOWED_GRAB_HOSTS.includes(host) || host.endsWith(".grab.com");
  return {
    valid: verifiedHost,
    verifiedHost,
    normalizedUrl: parsed.toString(),
    reason: verifiedHost
      ? undefined
      : "Domain is not an allowlisted official Grab host; treat as unverified plain text only.",
  };
}

export const ALLOWED_ATTACHMENT_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
export const BLOCKED_ATTACHMENT_EXT = [".svg", ".html", ".htm", ".js", ".exe"];
export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export function validateAttachments(
  files: Array<{ name: string; type: string; size: number }>
): { valid: boolean; reason?: string } {
  if (files.length > MAX_ATTACHMENTS) {
    return { valid: false, reason: `Maximum ${MAX_ATTACHMENTS} attachments allowed.` };
  }
  for (const file of files) {
    const lowerName = file.name.trim().toLowerCase();
    if (BLOCKED_ATTACHMENT_EXT.some((ext) => lowerName.endsWith(ext))) {
      return { valid: false, reason: `Unsupported file extension for ${file.name}. Only JPEG, PNG, WebP, or PDF are allowed.` };
    }
    if (!ALLOWED_ATTACHMENT_MIME.has(file.type.toLowerCase())) {
      return { valid: false, reason: `Invalid file type (${file.type || "unknown"}) for ${file.name}. Only JPEG, PNG, WebP, or PDF are allowed.` };
    }
    if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
      return { valid: false, reason: `${file.name} exceeds the 5 MB limit or is empty.` };
    }
  }
  return { valid: true };
}

// ==========================================
// Helpers for Group Counts & Reasons
// ==========================================
export function getConfirmedPeopleCount(group: RideGroup): number {
  return group.participants.reduce((sum, p) => sum + Math.max(1, p.partySize), 0);
}

export function getOpenGroupPlaces(group: RideGroup): number {
  return Math.max(0, group.partyTarget - getConfirmedPeopleCount(group));
}

export function computePerPersonEstimate(group: RideGroup): {
  label: string;
  perPerson: number | null;
  roundingNote: string;
} {
  const { fare } = group;
  if (fare.amount === null || fare.source === "unknown") {
    return {
      label: "Not quoted yet",
      perPerson: null,
      roundingNote: "Confirm actual fare and split inside Grab.",
    };
  }
  const confirmed = Math.max(1, getConfirmedPeopleCount(group));
  if (fare.perPersonOrTotal === "per_person") {
    return {
      label: `RM ${fare.amount.toFixed(2)} / person (${fare.source === "user_entered_quote" ? "Organizer-entered quote" : "Organizer estimate"})`,
      perPerson: Number(fare.amount.toFixed(2)),
      roundingNote: "Actual total must be verified in Grab.",
    };
  }
  const split = Number((fare.amount / confirmed).toFixed(2));
  return {
    label: `RM ${fare.amount.toFixed(2)} total (~RM ${split.toFixed(2)}/person across ${confirmed})`,
    perPerson: split,
    roundingNote: "Even split rounded to nearest RM 0.01; segment-based splits are agreed after checking Grab.",
  };
}

// ==========================================
// Ride Matching Engine (Hard Constraints + Two Buckets)
// ==========================================
export interface RideSearchQuery {
  pickupPoint: string;
  destination: string;
  departureDate: string;
  preferredTime: string;
  windowMinutes: number;
  departureMode: "now" | "plan_ahead";
  partySize: number;
  smallBags: number;
  largeBags: number;
  allowDifferentStops: boolean;
  accessibilityNeeded: boolean;
  walkingMergeMeters?: number;
}

export interface RideMatchResult {
  group: RideGroup;
  bucket: "same_route" | "flexible_route";
  reasons: string[];
  warnings: string[];
  needsRouteConfirmation: boolean;
  timeDiffMinutes: number;
}

export interface MatchOutput {
  sameRouteMatches: RideMatchResult[];
  flexibleRouteCandidates: RideMatchResult[];
  excludedReasons: Array<{ groupId: string; reason: string }>;
}

export function isUserRestricted(
  user: UserAccount | undefined,
  action: "restrict_new_contacts" | "restrict_posting" | "suspend_account",
  now: Date = new Date()
): boolean {
  if (!user) return false;
  return user.restrictions.some((r) => {
    if (!r.active) return false;
    if (r.action !== action && r.action !== "suspend_account") return false;
    if (r.expiresAt && new Date(r.expiresAt).getTime() < now.getTime()) return false;
    return true;
  });
}

export function matchRideGroups(
  groups: RideGroup[],
  query: RideSearchQuery,
  currentUser: UserAccount,
  allUsers: Record<string, UserAccount>,
  now: Date = new Date()
): MatchOutput {
  const sameRouteMatches: RideMatchResult[] = [];
  const flexibleRouteCandidates: RideMatchResult[] = [];
  const excludedReasons: Array<{ groupId: string; reason: string }> = [];

  const queryPickupKey = normalizePlaceKey(query.pickupPoint);
  const queryDestKey = normalizePlaceKey(query.destination);
  const queryPickupLoc = findLocationById(query.pickupPoint);
  const walkThreshold = query.walkingMergeMeters ?? 350;

  for (const group of groups) {
    if (group.organizerId === currentUser.id) {
      excludedReasons.push({ groupId: group.id, reason: "Own group" });
      continue;
    }
    if (group.lifecycle !== "recruiting" && group.lifecycle !== "coordinating") {
      excludedReasons.push({ groupId: group.id, reason: `Group lifecycle is ${group.lifecycle}` });
      continue;
    }
    if (isPastDepartureKL(group.departureDate, group.preferredTime, group.windowMinutesAfter, now)) {
      excludedReasons.push({ groupId: group.id, reason: "Departure window already passed" });
      continue;
    }
    const openPlaces = getOpenGroupPlaces(group);
    if (openPlaces < Math.max(1, query.partySize)) {
      excludedReasons.push({ groupId: group.id, reason: "Insufficient group places open" });
      continue;
    }

    const organizer = allUsers[group.organizerId];
    if (
      currentUser.blockedUserIds.includes(group.organizerId) ||
      organizer?.blockedUserIds.includes(currentUser.id) ||
      isUserRestricted(organizer, "suspend_account", now) ||
      (organizer && !organizer.privacy.showInCampusRecommendations)
    ) {
      excludedReasons.push({ groupId: group.id, reason: "Blocked, suspended, or hidden from recommendations" });
      continue;
    }

    const reqBefore = query.departureMode === "now" ? 0 : query.windowMinutes;
    const reqAfter = query.windowMinutes;
    const overlap = timeWindowsOverlap(
      {
        date: query.departureDate,
        time: query.preferredTime,
        beforeMins: reqBefore,
        afterMins: reqAfter,
      },
      {
        date: group.departureDate,
        time: group.preferredTime,
        beforeMins: group.windowMinutesBefore,
        afterMins: group.windowMinutesAfter,
      }
    );

    if (!overlap.overlaps) {
      excludedReasons.push({ groupId: group.id, reason: "Departure windows do not overlap" });
      continue;
    }

    const grpPickupKey = normalizePlaceKey(group.pickupPointId || group.pickupPointName);
    const grpDestKey = normalizePlaceKey(group.destinationId || group.destinationName);
    const grpPickupLoc = findLocationById(group.pickupPointId || group.pickupPointName);

    const sameDest = queryDestKey === grpDestKey;
    let sameOrWalkablePickup = queryPickupKey === grpPickupKey;
    let walkingMergedNote = "";

    if (!sameOrWalkablePickup && queryPickupLoc?.hasCoordinates && grpPickupLoc?.hasCoordinates) {
      const dist = haversineMeters(
        queryPickupLoc.lat!,
        queryPickupLoc.lng!,
        grpPickupLoc.lat!,
        grpPickupLoc.lng!
      );
      if (dist <= walkThreshold) {
        sameOrWalkablePickup = true;
        walkingMergedNote = `Pickup bays within ~${dist} m walking range`;
      }
    }

    const reasons: string[] = [];
    const warnings: string[] = [];

    if (sameDest) reasons.push("Same destination");
    if (queryPickupKey === grpPickupKey) reasons.push("Same pickup point");
    else if (walkingMergedNote) reasons.push(walkingMergedNote);

    reasons.push("Departure windows overlap");
    if (overlap.diffMinutes !== 0) {
      reasons.push(
        overlap.diffMinutes > 0
          ? `Leaves ${overlap.diffMinutes} min later`
          : `Leaves ${Math.abs(overlap.diffMinutes)} min earlier`
      );
    }

    if (query.largeBags + group.largeBags > 0) {
      warnings.push("Large luggage declared — vehicle check needed");
    }
    if (query.accessibilityNeeded) {
      warnings.push(
        "Wheelchair/step-free vehicle suitability is not auto-verified — confirm directly in Grab before booking."
      );
    }

    if (sameDest && sameOrWalkablePickup) {
      sameRouteMatches.push({
        group,
        bucket: "same_route",
        reasons,
        warnings,
        needsRouteConfirmation: false,
        timeDiffMinutes: overlap.diffMinutes,
      });
      continue;
    }

    // Flexible-route candidates ONLY when BOTH sides explicitly accept different stops
    if (query.allowDifferentStops && group.allowDifferentStops) {
      reasons.push(
        sameDest
          ? "Different pickup bay — confirm multi-stop support in Grab"
          : "Different drop-off — confirm in Grab"
      );
      warnings.push(
        "No live routing API connected: potential shared-route group only. Confirm stop support & detour in Grab."
      );
      flexibleRouteCandidates.push({
        group,
        bucket: "flexible_route",
        reasons,
        warnings,
        needsRouteConfirmation: true,
        timeDiffMinutes: overlap.diffMinutes,
      });
    } else {
      excludedReasons.push({
        groupId: group.id,
        reason: "Different destination/pickup and flexible stops disabled",
      });
    }
  }

  return { sameRouteMatches, flexibleRouteCandidates, excludedReasons };
}

// ==========================================
// Atomic / Idempotent Group State Mutations
// ==========================================

export function requestToJoinGroup(
  state: PlatformState,
  params: {
    groupId: string;
    requesterId: string;
    partySize: number;
    smallBags: number;
    largeBags: number;
    requestedPickup: string;
    requestedDropoff: string;
    note: string;
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string; requestId?: string } {
  const requester = state.users[params.requesterId];
  if (!requester) return { state, ok: false, error: "User record not found." };
  if (isUserRestricted(requester, "suspend_account", now)) {
    return { state, ok: false, error: "Your account is currently suspended from joining groups." };
  }

  const group = state.rideGroups.find((g) => g.id === params.groupId);
  if (!group) return { state, ok: false, error: "Ride group not found." };
  if (group.organizerId === params.requesterId) {
    return { state, ok: false, error: "Organizers cannot request to join their own group." };
  }
  if (isPastDepartureKL(group.departureDate, group.preferredTime, group.windowMinutesAfter, now)) {
    return { state, ok: false, error: "Cannot request a group whose departure window has passed." };
  }
  if (group.lifecycle !== "recruiting" && group.lifecycle !== "coordinating") {
    return { state, ok: false, error: `Group is currently ${group.lifecycle} and not accepting new requests.` };
  }

  const partySize = Math.max(1, params.partySize);
  const openPlaces = getOpenGroupPlaces(group);
  if (openPlaces < partySize) {
    return { state, ok: false, error: "Not enough open places left in this group." };
  }

  // Idempotency: prevent duplicate active/pending request by same user
  const existing = group.joinRequests.find(
    (r) =>
      r.requesterId === params.requesterId &&
      (r.status === "pending" || r.status === "accepted")
  );
  if (existing) {
    return {
      state,
      ok: true,
      requestId: existing.id,
      error: "You already have an active request or confirmed place in this group.",
    };
  }

  const ts = now.toISOString();
  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const newRequest: JoinRequest = {
    id: requestId,
    groupId: group.id,
    requesterId: requester.id,
    requesterName: requester.name,
    partySize,
    smallBags: Math.max(0, params.smallBags),
    largeBags: Math.max(0, params.largeBags),
    requestedPickup: params.requestedPickup.trim() || group.pickupPointName,
    requestedDropoff: params.requestedDropoff.trim() || group.destinationName,
    note: params.note.trim(),
    status: "pending",
    createdAt: ts,
    updatedAt: ts,
  };

  const nextGroups = state.rideGroups.map((g) =>
    g.id === group.id ? { ...g, joinRequests: [newRequest, ...g.joinRequests] } : g
  );

  const notif: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: group.organizerId,
    kind: "ride_request",
    title: "New group join request",
    body: `${requester.name} (${partySize} ${partySize === 1 ? "person" : "people"}) requested to join ${group.title}.`,
    linkSection: "rides",
    relatedId: group.id,
    read: false,
    createdAt: ts,
  };

  return {
    state: {
      ...state,
      rideGroups: nextGroups,
      notifications: [notif, ...state.notifications],
    },
    ok: true,
    requestId,
  };
}

export function respondToJoinRequest(
  state: PlatformState,
  params: {
    groupId: string;
    requestId: string;
    actorId: string;
    decision: "accept" | "reject";
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const group = state.rideGroups.find((g) => g.id === params.groupId);
  if (!group) return { state, ok: false, error: "Ride group not found." };
  if (group.organizerId !== params.actorId) {
    return { state, ok: false, error: "Only the group organizer can respond to join requests." };
  }
  const req = group.joinRequests.find((r) => r.id === params.requestId);
  if (!req) return { state, ok: false, error: "Join request not found." };
  if (req.status !== "pending") {
    return { state, ok: false, error: `Request is already ${req.status}.` };
  }

  const ts = now.toISOString();
  if (params.decision === "reject") {
    const nextGroups = state.rideGroups.map((g) =>
      g.id === group.id
        ? {
            ...g,
            joinRequests: g.joinRequests.map((r) =>
              r.id === req.id ? { ...r, status: "rejected" as const, updatedAt: ts } : r
            ),
          }
        : g
    );
    const notif: AppNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: req.requesterId,
      kind: "ride_request",
      title: "Group request declined",
      body: `Your request for ${group.title} was not accepted.`,
      linkSection: "rides",
      relatedId: group.id,
      read: false,
      createdAt: ts,
    };
    return { state: { ...state, rideGroups: nextGroups, notifications: [notif, ...state.notifications] }, ok: true };
  }

  // Atomic capacity check before accepting
  const currentConfirmed = getConfirmedPeopleCount(group);
  if (currentConfirmed + req.partySize > group.partyTarget) {
    return {
      state,
      ok: false,
      error: `Cannot accept: needs ${req.partySize} places, only ${Math.max(0, group.partyTarget - currentConfirmed)} open.`,
    };
  }

  const alreadyParticipant = group.participants.some((p) => p.userId === req.requesterId);
  const newParticipant: GroupParticipant = {
    userId: req.requesterId,
    name: req.requesterName,
    partySize: req.partySize,
    pickupNote: req.requestedPickup,
    dropoffNote: req.requestedDropoff,
    agreementStatus: "not_confirmed",
    agreedVersion: 0,
    agreedAmount: null,
    bookingReportedConfirmed: false,
    joinedAt: ts,
  };

  const nextParticipants = alreadyParticipant
    ? group.participants
    : [...group.participants, newParticipant];
  const nextConfirmedCount = nextParticipants.reduce((s, p) => s + p.partySize, 0);
  const nextOpen = Math.max(0, group.partyTarget - nextConfirmedCount);

  const nextRequests = group.joinRequests.map((r) => {
    if (r.id === req.id) {
      return { ...r, status: "accepted" as const, updatedAt: ts };
    }
    if (r.status === "pending" && r.partySize > nextOpen) {
      return {
        ...r,
        waitlistedNote:
          nextOpen === 0
            ? "Group is now full — waitlisted unless a place opens."
            : `Only ${nextOpen} place open — exceeds requested party size (${r.partySize}).`,
        updatedAt: ts,
      };
    }
    return r;
  });

  const nextLifecycle: GroupLifecycleStatus =
    group.lifecycle === "recruiting" ? "coordinating" : group.lifecycle;

  const nextGroups = state.rideGroups.map((g) =>
    g.id === group.id
      ? {
          ...g,
          participants: nextParticipants,
          joinRequests: nextRequests,
          smallBags: g.smallBags + req.smallBags,
          largeBags: g.largeBags + req.largeBags,
          lifecycle: nextLifecycle,
        }
      : g
  );

  // Grant group chat access in Conversation
  const nextConvs = state.conversations.map((c) => {
    if (c.relatedGroupId !== group.id) return c;
    const participantIds = c.participantIds.includes(req.requesterId)
      ? c.participantIds
      : [...c.participantIds, req.requesterId];
    const sysMsg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      conversationId: c.id,
      senderId: "system",
      senderName: "Group update",
      text: `${req.requesterName} (${req.partySize}) joined the coordination chat. Confirm pickup point and agreement before booking in Grab.`,
      time: formatKLTime(now),
      createdAt: ts,
    };
    return {
      ...c,
      participantIds,
      messages: [...c.messages, sysMsg],
      updatedAt: "Just now",
    };
  });

  const notif: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: req.requesterId,
    kind: "ride_request",
    title: "Accepted into ride group",
    body: `You are now in ${group.title}. Review and confirm the group agreement before Grab handoff.`,
    linkSection: "rides",
    relatedId: group.id,
    read: false,
    createdAt: ts,
  };

  return {
    state: {
      ...state,
      rideGroups: nextGroups,
      conversations: nextConvs,
      notifications: [notif, ...state.notifications],
    },
    ok: true,
  };
}

export function updateGroupTerms(
  state: PlatformState,
  params: {
    groupId: string;
    actorId: string;
    preferredTime?: string;
    pickupPointName?: string;
    destinationName?: string;
    partyTarget?: number;
    fareAmount?: number | null;
    fareSource?: FareSource;
    splitMethod?: string;
    summaryNote: string;
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const group = state.rideGroups.find((g) => g.id === params.groupId);
  if (!group) return { state, ok: false, error: "Ride group not found." };
  if (group.organizerId !== params.actorId && group.bookingCoordinatorId !== params.actorId) {
    return { state, ok: false, error: "Only the organizer or coordinator can edit group terms." };
  }

  const confirmedPeople = getConfirmedPeopleCount(group);
  const nextTarget = params.partyTarget ?? group.partyTarget;
  if (nextTarget < confirmedPeople) {
    return {
      state,
      ok: false,
      error: `Target group size (${nextTarget}) cannot be smaller than already confirmed people (${confirmedPeople}).`,
    };
  }

  const ts = now.toISOString();
  const nextVersion = group.agreementVersion + 1;
  const nextTime = params.preferredTime ?? group.preferredTime;
  const nextPickup = params.pickupPointName ?? group.pickupPointName;
  const nextDest = params.destinationName ?? group.destinationName;

  const updatedGroup: RideGroup = {
    ...group,
    preferredTime: nextTime,
    departureUtc: toUtcIsoKL(group.departureDate, nextTime),
    pickupPointId: normalizePlaceKey(nextPickup),
    pickupPointName: nextPickup,
    destinationId: normalizePlaceKey(nextDest),
    destinationName: nextDest,
    partyTarget: nextTarget,
    fare: {
      ...group.fare,
      amount: params.fareAmount !== undefined ? params.fareAmount : group.fare.amount,
      source: params.fareSource ?? group.fare.source,
      splitMethod: params.splitMethod ?? group.fare.splitMethod,
      updatedAt: ts,
    },
    agreementVersion: nextVersion,
    changeHistory: [
      {
        version: nextVersion,
        changedBy: state.users[params.actorId]?.name ?? params.actorId,
        summary: params.summaryNote,
        at: ts,
      },
      ...group.changeHistory,
    ],
    // Any accepted participant must re-confirm when terms change!
    participants: group.participants.map((p) =>
      p.userId === params.actorId
        ? { ...p, agreementStatus: "confirmed", agreedVersion: nextVersion }
        : { ...p, agreementStatus: "needs_reconfirmation" }
    ),
    lifecycle:
      group.lifecycle === "ready_to_book" ? "coordinating" : group.lifecycle,
  };

  const notifs: AppNotification[] = updatedGroup.participants
    .filter((p) => p.userId !== params.actorId)
    .map((p) => ({
      id: `notif-${Date.now()}-${p.userId}-${Math.random().toString(36).slice(2, 5)}`,
      userId: p.userId,
      kind: "ride_update",
      title: "Group terms updated — re-confirmation needed",
      body: `${updatedGroup.title}: ${params.summaryNote}`,
      linkSection: "rides",
      relatedId: updatedGroup.id,
      read: false,
      createdAt: ts,
    }));

  return {
    state: {
      ...state,
      rideGroups: state.rideGroups.map((g) => (g.id === group.id ? updatedGroup : g)),
      notifications: [...notifs, ...state.notifications],
    },
    ok: true,
  };
}

export function confirmParticipantAgreement(
  state: PlatformState,
  params: {
    groupId: string;
    userId: string;
    agreedAmount?: number | null;
  }
): { state: PlatformState; ok: boolean; error?: string } {
  const group = state.rideGroups.find((g) => g.id === params.groupId);
  if (!group) return { state, ok: false, error: "Ride group not found." };
  const member = group.participants.find((p) => p.userId === params.userId);
  if (!member) return { state, ok: false, error: "Only accepted participants can confirm." };

  const updatedParticipants = group.participants.map((p) =>
    p.userId === params.userId
      ? {
          ...p,
          agreementStatus: "confirmed" as const,
          agreedVersion: group.agreementVersion,
          agreedAmount:
            group.fare.source === "unknown"
              ? null
              : params.agreedAmount ?? computePerPersonEstimate(group).perPerson,
        }
      : p
  );

  const allConfirmed =
    updatedParticipants.length > 0 &&
    updatedParticipants.every(
      (p) => p.agreementStatus === "confirmed" && p.agreedVersion === group.agreementVersion
    );

  const nextLifecycle: GroupLifecycleStatus =
    allConfirmed &&
    (group.lifecycle === "recruiting" || group.lifecycle === "coordinating")
      ? "ready_to_book"
      : group.lifecycle;

  const updatedGroup: RideGroup = {
    ...group,
    participants: updatedParticipants,
    lifecycle: nextLifecycle,
  };

  return {
    state: {
      ...state,
      rideGroups: state.rideGroups.map((g) => (g.id === group.id ? updatedGroup : g)),
    },
    ok: true,
  };
}

export function markGrabBookingReported(
  state: PlatformState,
  params: { groupId: string; actorId: string; grabInviteLink?: string },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const group = state.rideGroups.find((g) => g.id === params.groupId);
  if (!group) return { state, ok: false, error: "Ride group not found." };
  if (group.bookingCoordinatorId !== params.actorId && group.organizerId !== params.actorId) {
    return { state, ok: false, error: "Only the booking coordinator can report a Grab booking." };
  }
  if (group.lifecycle !== "ready_to_book" && group.lifecycle !== "booking_reported") {
    return { state, ok: false, error: "All participants must confirm the group agreement before booking." };
  }

  let validatedLink = group.grabInviteLink;
  let linkVerified = group.grabInviteVerified;
  if (params.grabInviteLink && params.grabInviteLink.trim()) {
    const check = validateGrabUrl(params.grabInviteLink);
    if (check.reason === "Blocked unsafe URL scheme." || check.reason === "Only https:// URLs are accepted." || check.reason === "Invalid URL format.") {
      return { state, ok: false, error: check.reason };
    }
    validatedLink = params.grabInviteLink.trim();
    linkVerified = check.verifiedHost;
  }

  const ts = now.toISOString();
  const nextGroup: RideGroup = {
    ...group,
    lifecycle: "booking_reported",
    bookingReportedAt: ts,
    bookingReportedBy: state.users[params.actorId]?.name ?? params.actorId,
    grabInviteLink: validatedLink,
    grabInviteVerified: linkVerified,
  };

  return {
    state: {
      ...state,
      rideGroups: state.rideGroups.map((g) => (g.id === group.id ? nextGroup : g)),
    },
    ok: true,
  };
}

export function cancelGroupInAtoX(
  state: PlatformState,
  params: { groupId: string; actorId: string; reason: string },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const group = state.rideGroups.find((g) => g.id === params.groupId);
  if (!group) return { state, ok: false, error: "Ride group not found." };
  if (group.organizerId !== params.actorId) {
    return { state, ok: false, error: "Only the organizer can cancel the AtoX group." };
  }
  const ts = now.toISOString();
  const nextGroup: RideGroup = {
    ...group,
    lifecycle: "cancelled",
    changeHistory: [
      {
        version: group.agreementVersion + 1,
        changedBy: state.users[params.actorId]?.name ?? params.actorId,
        summary: `Cancelled in AtoX (${params.reason}). If already booked in Grab, cancel separately inside Grab.`,
        at: ts,
      },
      ...group.changeHistory,
    ],
  };
  return {
    state: {
      ...state,
      rideGroups: state.rideGroups.map((g) => (g.id === group.id ? nextGroup : g)),
    },
    ok: true,
  };
}

export function transferCoordinatorOrLeave(
  state: PlatformState,
  params: { groupId: string; userId: string; newCoordinatorId?: string },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const group = state.rideGroups.find((g) => g.id === params.groupId);
  if (!group) return { state, ok: false, error: "Ride group not found." };
  const isMember = group.participants.some((p) => p.userId === params.userId);
  if (!isMember) return { state, ok: false, error: "User is not a participant in this group." };

  const ts = now.toISOString();
  const isCoordinator = group.bookingCoordinatorId === params.userId;

  if (isCoordinator) {
    const remaining = group.participants.filter((p) => p.userId !== params.userId);
    if (!params.newCoordinatorId || !remaining.some((p) => p.userId === params.newCoordinatorId)) {
      // Cancel group if coordinator leaves without verified transfer
      return {
        state: {
          ...state,
          rideGroups: state.rideGroups.map((g) =>
            g.id === group.id
              ? {
                  ...g,
                  lifecycle: "cancelled" as const,
                  changeHistory: [
                    {
                      version: g.agreementVersion + 1,
                      changedBy: state.users[params.userId]?.name ?? params.userId,
                      summary: "Booking coordinator left without handing over; group cancelled in AtoX.",
                      at: ts,
                    },
                    ...g.changeHistory,
                  ],
                }
              : g
          ),
        },
        ok: true,
      };
    }
    const nextCoord = remaining.find((p) => p.userId === params.newCoordinatorId)!;
    const nextVersion = group.agreementVersion + 1;
    return {
      state: {
        ...state,
        rideGroups: state.rideGroups.map((g) =>
          g.id === group.id
            ? {
                ...g,
                bookingCoordinatorId: nextCoord.userId,
                bookingCoordinatorName: nextCoord.name,
                participants: remaining.map((p) => ({
                  ...p,
                  agreementStatus: "needs_reconfirmation" as const,
                })),
                agreementVersion: nextVersion,
                lifecycle: g.lifecycle === "ready_to_book" ? "coordinating" : g.lifecycle,
              }
            : g
        ),
      },
      ok: true,
    };
  }

  // Regular participant leaving frees places and requests reconfirmation if fare split changed
  const remaining = group.participants.filter((p) => p.userId !== params.userId);
  const nextVersion = group.agreementVersion + 1;
  return {
    state: {
      ...state,
      rideGroups: state.rideGroups.map((g) =>
        g.id === group.id
          ? {
              ...g,
              participants: remaining.map((p) =>
                p.userId === g.organizerId
                  ? p
                  : { ...p, agreementStatus: "needs_reconfirmation" as const }
              ),
              agreementVersion: nextVersion,
              lifecycle: g.lifecycle === "ready_to_book" ? "coordinating" : g.lifecycle,
              changeHistory: [
                {
                  version: nextVersion,
                  changedBy: state.users[params.userId]?.name ?? params.userId,
                  summary: "Participant left group; open places and cost share updated.",
                  at: ts,
                },
                ...g.changeHistory,
              ],
            }
          : g
      ),
    },
    ok: true,
  };
}

// ==========================================
// Messaging Privacy & Blocking Enforcement
// ==========================================
export function canSendMessage(
  state: PlatformState,
  senderId: string,
  recipientIds: string[],
  conversation?: Conversation,
  now: Date = new Date()
): { allowed: boolean; reason?: string } {
  const sender = state.users[senderId];
  if (!sender) return { allowed: false, reason: "Sender profile not found." };
  if (isUserRestricted(sender, "suspend_account", now)) {
    return { allowed: false, reason: "Account is suspended." };
  }

  for (const rid of recipientIds) {
    if (rid === senderId || rid === "system") continue;
    const recipient = state.users[rid];
    if (!recipient) continue;
    if (sender.blockedUserIds.includes(rid) || recipient.blockedUserIds.includes(senderId)) {
      return { allowed: false, reason: "Messaging unavailable because one account has blocked the other." };
    }
    if (isUserRestricted(sender, "restrict_new_contacts", now) && !conversation?.relatedGroupId) {
      return { allowed: false, reason: "Active restriction on initiating new direct contacts." };
    }
    if (recipient.privacy.whoCanMessage === "nobody") {
      return { allowed: false, reason: `${recipient.name} does not accept messages right now.` };
    }
    if (recipient.privacy.whoCanMessage === "accepted_members") {
      const sharesAcceptedGroup = state.rideGroups.some(
        (g) =>
          g.participants.some((p) => p.userId === senderId) &&
          g.participants.some((p) => p.userId === rid)
      );
      if (!sharesAcceptedGroup) {
        return {
          allowed: false,
          reason: `${recipient.name} only accepts messages from accepted ride group members.`,
        };
      }
    }
  }
  return { allowed: true };
}

export function blockUser(state: PlatformState, actorId: string, targetUserId: string): PlatformState {
  if (actorId === targetUserId) return state;
  const actor = state.users[actorId];
  if (!actor) return state;
  if (actor.blockedUserIds.includes(targetUserId)) return state;
  return {
    ...state,
    users: {
      ...state.users,
      [actorId]: {
        ...actor,
        blockedUserIds: [...actor.blockedUserIds, targetUserId],
      },
    },
  };
}

export function unblockUser(state: PlatformState, actorId: string, targetUserId: string): PlatformState {
  const actor = state.users[actorId];
  if (!actor) return state;
  return {
    ...state,
    users: {
      ...state.users,
      [actorId]: {
        ...actor,
        blockedUserIds: actor.blockedUserIds.filter((id) => id !== targetUserId),
      },
    },
  };
}

// ==========================================
// Reporting, Moderation, Appeals & Permissions
// ==========================================
export function canViewReport(viewer: UserAccount, report: ReportRecord): boolean {
  if (viewer.id === report.reporterId) return true;
  if (viewer.role === "reviewer") {
    // Reviewer demo can ONLY inspect synthetic cases and NEVER their own case
    if (viewer.id === report.reporterId || viewer.id === report.targetUserId) return false;
    return report.isSynthetic;
  }
  return false;
}

export function submitReport(
  state: PlatformState,
  params: {
    reporterId: string;
    targetType: ReportRecord["targetType"];
    targetId: string;
    targetUserId: string;
    targetSummaryPublic: string;
    category: ReportCategory;
    reasonNote: string;
    consentGranted: boolean;
    evidenceItems: Array<Omit<EvidenceItem, "id" | "reportId" | "submittedAt" | "version">>;
    aiAssist?: ReportAIAssist;
    isSynthetic?: boolean;
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string; report?: ReportRecord; mergedIntoExisting?: boolean } {
  if (!params.consentGranted) {
    return {
      state,
      ok: false,
      error: "Consent is required before sharing selected messages or attachments with the review team.",
    };
  }
  if (params.evidenceItems.length === 0 && params.reasonNote.trim().length < 5) {
    return { state, ok: false, error: "Select evidence or provide details for review." };
  }

  const ts = now.toISOString();
  // Check if submitter already has an open report against the same target -> append evidence instead of duplicating
  const existingOpen = state.reports.find(
    (r) =>
      r.reporterId === params.reporterId &&
      r.targetId === params.targetId &&
      (r.status === "submitted" || r.status === "reviewing" || r.status === "awaiting_evidence")
  );

  if (existingOpen) {
    const res = addReportEvidence(state, {
      reportId: existingOpen.id,
      actorId: params.reporterId,
      note: params.reasonNote,
      evidenceItems: params.evidenceItems,
    }, now);
    return {
      state: res.state,
      ok: res.ok,
      error: res.error,
      report: res.state.reports.find((r) => r.id === existingOpen.id),
      mergedIntoExisting: true,
    };
  }

  const reportId = `RPT-${Date.now().toString().slice(-6)}`;
  const items: EvidenceItem[] = params.evidenceItems.map((item, idx) => ({
    ...item,
    id: `ev-${Date.now()}-${idx}`,
    reportId,
    submittedAt: ts,
    version: 1,
  }));

  const reporter = state.users[params.reporterId];
  const report: ReportRecord = {
    id: reportId,
    reporterId: params.reporterId,
    reporterName: reporter?.name ?? params.reporterId,
    targetType: params.targetType,
    targetId: params.targetId,
    targetUserId: params.targetUserId,
    targetSummaryPublic: params.targetSummaryPublic,
    category: params.category,
    reasonNote: params.reasonNote.trim(),
    consentGranted: true,
    status: "submitted",
    reviewRequestStatus: "none",
    riskSuggestion: params.aiAssist?.suggestedSeverity ?? "Unknown",
    aiAssist: params.aiAssist,
    evidence: items,
    decisions: [],
    appeals: [],
    timeline: [
      {
        at: ts,
        actor: "Reporter",
        summary: "Report submitted with authorized evidence. We will review as soon as possible.",
      },
    ],
    createdAt: ts,
    updatedAt: ts,
    version: 1,
    isSynthetic: params.isSynthetic ?? true,
  };

  return {
    state: {
      ...state,
      reports: [report, ...state.reports],
      auditLog: [
        {
          id: `aud-${Date.now()}`,
          actorId: params.reporterId,
          action: "report_submitted",
          entityType: "report",
          entityId: reportId,
          detail: `Category ${params.category}`,
          at: ts,
        },
        ...state.auditLog,
      ],
    },
    ok: true,
    report,
  };
}

export function addReportEvidence(
  state: PlatformState,
  params: {
    reportId: string;
    actorId: string;
    note: string;
    evidenceItems: Array<Omit<EvidenceItem, "id" | "reportId" | "submittedAt" | "version">>;
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const report = state.reports.find((r) => r.id === params.reportId);
  if (!report) return { state, ok: false, error: "Report not found." };
  if (report.reporterId !== params.actorId) {
    return { state, ok: false, error: "Only the original reporter can add evidence to this report." };
  }
  const ts = now.toISOString();
  const nextVersion = report.version + 1;
  const appended: EvidenceItem[] = params.evidenceItems.map((item, idx) => ({
    ...item,
    id: `ev-${Date.now()}-${idx}`,
    reportId: report.id,
    submittedAt: ts,
    version: nextVersion,
  }));

  const nextStatus: ReportStatus =
    report.status === "awaiting_evidence" ? "reviewing" : report.status;

  const updated: ReportRecord = {
    ...report,
    evidence: [...report.evidence, ...appended],
    status: nextStatus,
    timeline: [
      {
        at: ts,
        actor: "Reporter",
        summary: `Added ${appended.length} evidence item(s) (v${nextVersion}): ${params.note || "Supplemental context"}`,
      },
      ...report.timeline,
    ],
    updatedAt: ts,
    version: nextVersion,
  };

  return {
    state: {
      ...state,
      reports: state.reports.map((r) => (r.id === report.id ? updated : r)),
    },
    ok: true,
  };
}

export function withdrawReport(
  state: PlatformState,
  params: { reportId: string; actorId: string },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const report = state.reports.find((r) => r.id === params.reportId);
  if (!report) return { state, ok: false, error: "Report not found." };
  if (report.reporterId !== params.actorId) {
    return { state, ok: false, error: "Unauthorized to withdraw this report." };
  }
  if (
    report.status !== "submitted" &&
    report.status !== "reviewing" &&
    report.status !== "awaiting_evidence"
  ) {
    return { state, ok: false, error: "Cannot withdraw a report after a review decision has been issued." };
  }

  const ts = now.toISOString();
  const updated: ReportRecord = {
    ...report,
    status: "withdrawn",
    timeline: [
      {
        at: ts,
        actor: "Reporter",
        summary: "Withdrawn by reporter. History retained; serious safety risks may still be reviewed.",
      },
      ...report.timeline,
    ],
    updatedAt: ts,
    version: report.version + 1,
  };

  return {
    state: {
      ...state,
      reports: state.reports.map((r) => (r.id === report.id ? updated : r)),
    },
    ok: true,
  };
}

export function requestReportReview(
  state: PlatformState,
  params: { reportId: string; actorId: string; reason: string },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const report = state.reports.find((r) => r.id === params.reportId);
  if (!report) return { state, ok: false, error: "Report not found." };
  if (report.reporterId !== params.actorId) {
    return { state, ok: false, error: "Unauthorized to request review." };
  }
  if (report.reviewRequestStatus !== "none") {
    return { state, ok: false, error: "A secondary review request has already been submitted for this decision." };
  }
  if (
    report.status !== "action_taken" &&
    report.status !== "insufficient_evidence" &&
    report.status !== "no_violation"
  ) {
    return { state, ok: false, error: "Review requests are available after a formal outcome is recorded." };
  }
  const ts = now.toISOString();
  const updated: ReportRecord = {
    ...report,
    reviewRequestStatus: "requested",
    reviewRequestNote: params.reason.trim(),
    timeline: [
      {
        at: ts,
        actor: "Reporter",
        summary: `Requested follow-up review: ${params.reason.trim() || "Added context"}`,
      },
      ...report.timeline,
    ],
    updatedAt: ts,
    version: report.version + 1,
  };

  return {
    state: {
      ...state,
      reports: state.reports.map((r) => (r.id === report.id ? updated : r)),
    },
    ok: true,
  };
}

export function transitionReviewerState(
  state: PlatformState,
  params: {
    reportId: string;
    reviewerId: string;
    expectedVersion: number;
    action: "start_review" | "request_more_info";
    note?: string;
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const reviewer = state.users[params.reviewerId];
  if (!reviewer || reviewer.role !== "reviewer") {
    return { state, ok: false, error: "Only authorized reviewers can perform review actions." };
  }
  const report = state.reports.find((r) => r.id === params.reportId);
  if (!report) return { state, ok: false, error: "Report not found." };
  if (report.reporterId === reviewer.id || report.targetUserId === reviewer.id) {
    return { state, ok: false, error: "Reviewers cannot adjudicate cases involving themselves." };
  }
  if (!report.isSynthetic) {
    return { state, ok: false, error: "Demo reviewer cannot access live non-synthetic cases." };
  }
  if (report.version !== params.expectedVersion) {
    return { state, ok: false, error: "Case version conflict — refresh queue before saving." };
  }

  const ts = now.toISOString();
  const nextStatus: ReportStatus = params.action === "start_review" ? "reviewing" : "awaiting_evidence";
  const summary =
    params.action === "start_review"
      ? `Review started by ${reviewer.name}.`
      : `Reviewer requested more information: ${params.note || "Provide clearer context."}`;

  const updated: ReportRecord = {
    ...report,
    status: nextStatus,
    timeline: [{ at: ts, actor: reviewer.name, summary }, ...report.timeline],
    updatedAt: ts,
    version: report.version + 1,
  };

  const notif: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    userId: report.reporterId,
    kind: "safety_report",
    title:
      nextStatus === "awaiting_evidence"
        ? "More information needed for your report"
        : "Your report is under review",
    body: summary,
    linkSection: "profile",
    relatedId: report.id,
    read: false,
    createdAt: ts,
  };

  return {
    state: {
      ...state,
      reports: state.reports.map((r) => (r.id === report.id ? updated : r)),
      notifications: [notif, ...state.notifications],
    },
    ok: true,
  };
}

export function submitReviewDecision(
  state: PlatformState,
  params: {
    reportId: string;
    reviewerId: string;
    expectedVersion: number;
    outcome: "action_taken" | "insufficient_evidence" | "no_violation";
    severity: RiskSeverity;
    actionScope: EnforcementAction;
    decisionReason: string;
    durationHours?: number | null;
    policyVersion?: string;
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const reviewer = state.users[params.reviewerId];
  if (!reviewer || reviewer.role !== "reviewer") {
    return { state, ok: false, error: "Only authorized reviewers can submit decisions." };
  }
  const report = state.reports.find((r) => r.id === params.reportId);
  if (!report) return { state, ok: false, error: "Report not found." };
  if (report.reporterId === reviewer.id || report.targetUserId === reviewer.id) {
    return { state, ok: false, error: "Reviewers cannot decide cases where they are reporter or target." };
  }
  if (!report.isSynthetic) {
    return { state, ok: false, error: "Demo reviewer cannot decide live non-synthetic cases." };
  }
  if (report.version !== params.expectedVersion) {
    return { state, ok: false, error: "Stale case version detected; reload the case first." };
  }
  if (!params.decisionReason.trim()) {
    return { state, ok: false, error: "A user-facing decision reason is required." };
  }

  const ts = now.toISOString();
  const expiresAt =
    params.durationHours && params.durationHours > 0
      ? new Date(now.getTime() + params.durationHours * 3600000).toISOString()
      : null;

  const decision: ReviewDecision = {
    id: `dec-${Date.now()}`,
    reportId: report.id,
    reviewerId: reviewer.id,
    reviewerName: reviewer.name,
    policyVersion: params.policyVersion ?? "AtoX-Safety-2026.1",
    outcome: params.outcome,
    severity: params.severity,
    actionScope: params.outcome === "action_taken" ? params.actionScope : "no_action",
    decisionReason: params.decisionReason.trim(),
    startsAt: ts,
    expiresAt,
    previousStatus: report.status,
    nextStatus: params.outcome,
    createdAt: ts,
  };

  let nextUsers = state.users;
  let nextNotices = state.accountNotices;
  const notifs: AppNotification[] = [
    {
      id: `notif-rep-${Date.now()}`,
      userId: report.reporterId,
      kind: "safety_report",
      title: `Report ${report.id} updated`,
      body: `Outcome: ${params.outcome.replace(/_/g, " ")}. ${params.decisionReason.trim()}`,
      linkSection: "profile",
      relatedId: report.id,
      read: false,
      createdAt: ts,
    },
  ];

  if (params.outcome === "action_taken" && params.actionScope !== "no_action") {
    const targetUser = state.users[report.targetUserId];
    if (targetUser) {
      const restriction: RestrictionRecord = {
        id: `rest-${Date.now()}`,
        userId: targetUser.id,
        action: params.actionScope,
        reason: params.decisionReason.trim(),
        reportId: report.id,
        startsAt: ts,
        expiresAt,
        active: true,
      };
      nextUsers = {
        ...nextUsers,
        [targetUser.id]: {
          ...targetUser,
          restrictions: [restriction, ...targetUser.restrictions],
        },
      };
      const notice: AccountNotice = {
        id: `not-${Date.now()}`,
        userId: targetUser.id,
        reportId: report.id,
        ruleReference: decision.policyVersion,
        affectedCapability: params.actionScope,
        action: params.actionScope,
        reason: params.decisionReason.trim(),
        startsAt: ts,
        expiresAt,
        status: "active",
      };
      nextNotices = [notice, ...nextNotices];
      notifs.push({
        id: `notif-tgt-${Date.now()}`,
        userId: targetUser.id,
        kind: "safety_report",
        title: "Account safety notice",
        body: `Measure applied (${params.actionScope.replace(/_/g, " ")}): ${params.decisionReason.trim()}`,
        linkSection: "profile",
        relatedId: notice.id,
        read: false,
        createdAt: ts,
      });
    }
  }

  const updatedReport: ReportRecord = {
    ...report,
    status: params.outcome,
    riskSuggestion: params.severity,
    reviewRequestStatus:
      report.reviewRequestStatus === "requested" || report.reviewRequestStatus === "reviewing"
        ? "changed"
        : report.reviewRequestStatus,
    decisions: [decision, ...report.decisions],
    timeline: [
      {
        at: ts,
        actor: reviewer.name,
        summary: `Decision recorded: ${params.outcome} (${decision.actionScope}) — ${params.decisionReason.trim()}`,
      },
      ...report.timeline,
    ],
    updatedAt: ts,
    version: report.version + 1,
  };

  return {
    state: {
      ...state,
      users: nextUsers,
      reports: state.reports.map((r) => (r.id === report.id ? updatedReport : r)),
      accountNotices: nextNotices,
      notifications: [...notifs, ...state.notifications],
      auditLog: [
        {
          id: `aud-${Date.now()}`,
          actorId: reviewer.id,
          action: "decision_submitted",
          entityType: "report",
          entityId: report.id,
          detail: `${params.outcome} / ${decision.actionScope}`,
          at: ts,
        },
        ...state.auditLog,
      ],
    },
    ok: true,
  };
}

export function submitAppeal(
  state: PlatformState,
  params: { reportId: string; appellantId: string; reason: string; additionalNote: string },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const report = state.reports.find((r) => r.id === params.reportId);
  if (!report) return { state, ok: false, error: "Related case not found." };
  if (report.targetUserId !== params.appellantId) {
    return { state, ok: false, error: "Only the noticed account can file an appeal." };
  }
  const ts = now.toISOString();
  const appeal: AppealRecord = {
    id: `app-${Date.now()}`,
    reportId: report.id,
    appellantId: params.appellantId,
    reason: params.reason.trim(),
    additionalNote: params.additionalNote.trim(),
    status: "pending",
    createdAt: ts,
  };

  const updatedReport: ReportRecord = {
    ...report,
    appeals: [appeal, ...report.appeals],
    timeline: [
      {
        at: ts,
        actor: "Appellant",
        summary: `Appeal filed: ${params.reason.trim()}`,
      },
      ...report.timeline,
    ],
    updatedAt: ts,
  };

  return {
    state: {
      ...state,
      reports: state.reports.map((r) => (r.id === report.id ? updatedReport : r)),
    },
    ok: true,
  };
}

export function resolveAppeal(
  state: PlatformState,
  params: {
    reportId: string;
    appealId: string;
    reviewerId: string;
    outcome: "upheld" | "overturned";
    resolutionReason: string;
  },
  now: Date = new Date()
): { state: PlatformState; ok: boolean; error?: string } {
  const reviewer = state.users[params.reviewerId];
  if (!reviewer || reviewer.role !== "reviewer") {
    return { state, ok: false, error: "Reviewer permission required." };
  }
  const report = state.reports.find((r) => r.id === params.reportId);
  if (!report) return { state, ok: false, error: "Report not found." };
  if (report.targetUserId === params.reviewerId || report.reporterId === params.reviewerId) {
    return { state, ok: false, error: "Conflict of interest: cannot resolve appeal on own case." };
  }

  const ts = now.toISOString();
  let nextUsers = state.users;
  let nextNotices = state.accountNotices;

  if (params.outcome === "overturned") {
    const targetUser = state.users[report.targetUserId];
    if (targetUser) {
      nextUsers = {
        ...nextUsers,
        [targetUser.id]: {
          ...targetUser,
          restrictions: targetUser.restrictions.map((r) =>
            r.reportId === report.id ? { ...r, active: false } : r
          ),
        },
      };
    }
    nextNotices = nextNotices.map((n) =>
      n.reportId === report.id ? { ...n, status: "overturned" as const } : n
    );
  }

  const updatedReport: ReportRecord = {
    ...report,
    appeals: report.appeals.map((a) =>
      a.id === params.appealId
        ? {
            ...a,
            status: params.outcome,
            reviewedBy: reviewer.id,
            resolutionReason: params.resolutionReason.trim(),
            resolvedAt: ts,
          }
        : a
    ),
    timeline: [
      {
        at: ts,
        actor: reviewer.name,
        summary: `Appeal ${params.outcome}: ${params.resolutionReason.trim()}`,
      },
      ...report.timeline,
    ],
    updatedAt: ts,
  };

  return {
    state: {
      ...state,
      users: nextUsers,
      accountNotices: nextNotices,
      reports: state.reports.map((r) => (r.id === report.id ? updatedReport : r)),
    },
    ok: true,
  };
}

// ==========================================
// Meal Deals & Feedback State Helpers
// ==========================================
export function joinMealDeal(
  state: PlatformState,
  dealId: string,
  userId: string
): { state: PlatformState; ok: boolean; error?: string } {
  const deal = state.mealDeals.find((d) => d.id === dealId);
  if (!deal) return { state, ok: false, error: "Deal not found." };
  if (deal.participantUserIds.includes(userId)) {
    return { state, ok: true, error: "Already joined this deal." };
  }
  const nextJoined = deal.joinedPortions + 1;
  // IMPORTANT: Reaching minimum NEVER jumps straight to Confirmed — stays Awaiting merchant confirmation!
  const nextStatus: MealDeal["status"] =
    deal.status === "Merchant confirmed"
      ? "Merchant confirmed"
      : nextJoined >= deal.minimumPortions
        ? "Awaiting merchant confirmation"
        : "Recruiting";

  return {
    state: {
      ...state,
      mealDeals: state.mealDeals.map((d) =>
        d.id === dealId
          ? {
              ...d,
              joinedPortions: nextJoined,
              status: nextStatus,
              participantUserIds: [...d.participantUserIds, userId],
            }
          : d
      ),
    },
    ok: true,
  };
}

export function merchantConfirmDeal(
  state: PlatformState,
  dealId: string,
  actorRole: PlatformRole
): { state: PlatformState; ok: boolean; error?: string } {
  if (actorRole !== "merchant") {
    return { state, ok: false, error: "Only the merchant demo workspace can confirm batches." };
  }
  return {
    state: {
      ...state,
      mealDeals: state.mealDeals.map((d) =>
        d.id === dealId ? { ...d, status: "Merchant confirmed" as const } : d
      ),
    },
    ok: true,
  };
}

export function submitFeedback(
  state: PlatformState,
  params: {
    userId: string;
    category: FeedbackCategory;
    title: string;
    description: string;
    pagePath: string;
    attachmentName?: string;
    replyContact?: string;
  },
  now: Date = new Date()
): { state: PlatformState; entry: FeedbackEntry } {
  const entry: FeedbackEntry = {
    id: `FB-${Date.now().toString().slice(-5)}`,
    userId: params.userId,
    category: params.category,
    title: params.title.trim(),
    description: params.description.trim(),
    pagePath: params.pagePath || "/",
    attachmentName: params.attachmentName,
    replyContact: params.replyContact?.trim() || undefined,
    status: "Received",
    storageScope: "Saved in this demo only",
    createdAt: now.toISOString(),
  };
  return {
    state: {
      ...state,
      feedback: [entry, ...state.feedback],
    },
    entry,
  };
}

// ==========================================
// Demo Data Seeding (Relative KL Dates, Resettable)
// ==========================================
export type DemoScenarioKey = "default" | "A_same_route" | "B_flexible_route" | "C_otp_scam_report" | "D_insufficient_evidence";

export function buildDemoPlatformState(scenario: DemoScenarioKey = "default", now: Date = new Date()): PlatformState {
  const today = relativeDateKL(0, now);
  const tomorrow = relativeDateKL(1, now);
  const ts = now.toISOString();

  const users: Record<string, UserAccount> = {
    "user-student-you": {
      id: "user-student-you",
      name: "Demo Student",
      role: "student",
      university: "Asia Pacific University (APU)",
      email: "demo.student@mail.apu.edu.my",
      emailVerified: false,
      bio: "APU computing student · looking for reliable LRT and KLIA ride buddies.",
      privacy: {
        profileVisibility: "campus",
        whoCanMessage: "everyone",
        showInCampusRecommendations: true,
      },
      blockedUserIds: [],
      restrictions: [],
      isSynthetic: true,
    },
    "user-aisha": {
      id: "user-aisha",
      name: "Aisha R.",
      role: "student",
      university: "Asia Pacific University (APU)",
      email: "aisha.demo@mail.apu.edu.my",
      emailVerified: true,
      bio: "Design student · Block C commuter.",
      privacy: {
        profileVisibility: "campus",
        whoCanMessage: "everyone",
        showInCampusRecommendations: true,
      },
      blockedUserIds: [],
      restrictions: [],
      isSynthetic: true,
    },
    "user-danial": {
      id: "user-danial",
      name: "Danial T.",
      role: "student",
      university: "Asia Pacific University (APU)",
      email: "danial.demo@mail.apu.edu.my",
      emailVerified: false,
      bio: "Heading toward Pavilion & KLIA on weekends.",
      privacy: {
        profileVisibility: "campus",
        whoCanMessage: "everyone",
        showInCampusRecommendations: true,
      },
      blockedUserIds: [],
      restrictions: [],
      isSynthetic: true,
    },
    "user-mei": {
      id: "user-mei",
      name: "Mei L.",
      role: "student",
      university: "Asia Pacific University (APU)",
      email: "mei.demo@mail.apu.edu.my",
      emailVerified: true,
      bio: "Uses EN/ZH coordination.",
      privacy: {
        profileVisibility: "campus",
        whoCanMessage: "accepted_members",
        showInCampusRecommendations: true,
      },
      blockedUserIds: [],
      restrictions: [],
      isSynthetic: true,
    },
    "user-otp-suspect": {
      id: "user-otp-suspect",
      name: "Unverified Contact (Demo)",
      role: "student",
      university: "Demo external profile",
      email: "contact.demo@mail.apu.edu.my",
      emailVerified: false,
      bio: "Synthetic account used for Safety Scenario C.",
      privacy: {
        profileVisibility: "campus",
        whoCanMessage: "everyone",
        showInCampusRecommendations: true,
      },
      blockedUserIds: [],
      restrictions: [],
      isSynthetic: true,
    },
    "user-merchant-demo": {
      id: "user-merchant-demo",
      name: "Campus Lunch Partner",
      role: "merchant",
      university: "APU Food Court Partner · Demo",
      email: "merchant.demo@example.invalid",
      emailVerified: false,
      bio: "Demo food partner account.",
      privacy: {
        profileVisibility: "campus",
        whoCanMessage: "everyone",
        showInCampusRecommendations: true,
      },
      blockedUserIds: [],
      restrictions: [],
      isSynthetic: true,
    },
    "user-reviewer-demo": {
      id: "user-reviewer-demo",
      name: "Safety Reviewer · Demo",
      role: "reviewer",
      university: "AtoX Moderation Demo",
      email: "reviewer.demo@example.invalid",
      emailVerified: false,
      bio: "Synthetic moderation role — operates on synthetic reports only.",
      privacy: {
        profileVisibility: "members_only",
        whoCanMessage: "nobody",
        showInCampusRecommendations: false,
      },
      blockedUserIds: [],
      restrictions: [],
      isSynthetic: true,
    },
  };

  const rideGroups: RideGroup[] = [
    {
      id: "grp-bj-lrt-1",
      title: "APU Block C → Bukit Jalil LRT",
      organizerId: "user-aisha",
      organizerName: "Aisha R.",
      organizerEmailVerified: true,
      organizerUniversity: "APU",
      originArea: "Block C · Level 9",
      pickupPointId: "loc-apu-block-c",
      pickupPointName: "APU Block C Pickup Bay",
      destinationId: "loc-bj-lrt",
      destinationName: "Bukit Jalil LRT",
      departureDate: tomorrow,
      preferredTime: "18:05",
      windowMinutesBefore: 15,
      windowMinutesAfter: 20,
      departureUtc: toUtcIsoKL(tomorrow, "18:05"),
      departureMode: "plan_ahead",
      partyTarget: 4,
      smallBags: 2,
      largeBags: 1,
      allowDifferentStops: false,
      maxExtraWaitMins: 10,
      languagePreference: "English / 简体中文",
      accessibilityNeeded: false,
      accessibilityNote: "Level concourse pickup bay via Lift Core B.",
      bookingCoordinatorId: "user-aisha",
      bookingCoordinatorName: "Aisha R.",
      fare: {
        amount: 12,
        currency: "MYR",
        source: "user_estimate",
        perPersonOrTotal: "total",
        splitMethod: "Even split across confirmed participants",
        updatedAt: ts,
      },
      lifecycle: "recruiting",
      agreementVersion: 1,
      changeHistory: [],
      participants: [
        {
          userId: "user-aisha",
          name: "Aisha R.",
          partySize: 2,
          pickupNote: "APU Block C Pickup Bay",
          dropoffNote: "Bukit Jalil LRT",
          agreementStatus: "confirmed",
          agreedVersion: 1,
          agreedAmount: 6,
          bookingReportedConfirmed: false,
          joinedAt: ts,
        },
      ],
      joinRequests: [],
      grabInviteLink: "",
      grabInviteVerified: false,
      isSynthetic: true,
      scenarioTag: "A",
    },
    {
      id: "grp-pavilion-flex",
      title: "APU Main Gate → Pavilion Bukit Jalil",
      organizerId: "user-danial",
      organizerName: "Danial T.",
      organizerEmailVerified: false,
      organizerUniversity: "APU",
      originArea: "Block B Study Lounge",
      pickupPointId: "loc-apu-main-gate",
      pickupPointName: "APU Main Gate Drop-off",
      destinationId: "loc-pavilion-bj",
      destinationName: "Pavilion Bukit Jalil",
      departureDate: tomorrow,
      preferredTime: "18:10",
      windowMinutesBefore: 15,
      windowMinutesAfter: 20,
      departureUtc: toUtcIsoKL(tomorrow, "18:10"),
      departureMode: "plan_ahead",
      partyTarget: 4,
      smallBags: 1,
      largeBags: 0,
      allowDifferentStops: true,
      maxExtraWaitMins: 10,
      languagePreference: "English",
      accessibilityNeeded: false,
      accessibilityNote: "",
      bookingCoordinatorId: "user-danial",
      bookingCoordinatorName: "Danial T.",
      fare: {
        amount: null,
        currency: "MYR",
        source: "unknown",
        perPersonOrTotal: "total",
        splitMethod: "Check Grab multi-stop / Group Ride quote first",
        updatedAt: ts,
      },
      lifecycle: "recruiting",
      agreementVersion: 1,
      changeHistory: [],
      participants: [
        {
          userId: "user-danial",
          name: "Danial T.",
          partySize: 1,
          pickupNote: "APU Main Gate Drop-off",
          dropoffNote: "Pavilion Bukit Jalil",
          agreementStatus: "confirmed",
          agreedVersion: 1,
          agreedAmount: null,
          bookingReportedConfirmed: false,
          joinedAt: ts,
        },
      ],
      joinRequests: [],
      grabInviteLink: "",
      grabInviteVerified: false,
      isSynthetic: true,
      scenarioTag: "B",
    },
    {
      id: "grp-sri-petaling",
      title: "APU Block A → Sri Petaling LRT",
      organizerId: "user-mei",
      organizerName: "Mei L.",
      organizerEmailVerified: true,
      organizerUniversity: "APU",
      originArea: "Block A Atrium",
      pickupPointId: "loc-apu-block-a",
      pickupPointName: "APU Block A Atrium Bay",
      destinationId: "loc-sri-petaling",
      destinationName: "Sri Petaling LRT",
      departureDate: today,
      preferredTime: "20:30",
      windowMinutesBefore: 15,
      windowMinutesAfter: 15,
      departureUtc: toUtcIsoKL(today, "20:30"),
      departureMode: "now",
      partyTarget: 4,
      smallBags: 1,
      largeBags: 0,
      allowDifferentStops: false,
      maxExtraWaitMins: 5,
      languagePreference: "简体中文 / English",
      accessibilityNeeded: false,
      accessibilityNote: "",
      bookingCoordinatorId: "user-mei",
      bookingCoordinatorName: "Mei L.",
      fare: {
        amount: 14,
        currency: "MYR",
        source: "user_estimate",
        perPersonOrTotal: "total",
        splitMethod: "Even split",
        updatedAt: ts,
      },
      lifecycle: "recruiting",
      agreementVersion: 1,
      changeHistory: [],
      participants: [
        {
          userId: "user-mei",
          name: "Mei L.",
          partySize: 1,
          pickupNote: "APU Block A Atrium Bay",
          dropoffNote: "Sri Petaling LRT",
          agreementStatus: "confirmed",
          agreedVersion: 1,
          agreedAmount: 14,
          bookingReportedConfirmed: false,
          joinedAt: ts,
        },
      ],
      joinRequests: [],
      grabInviteLink: "",
      grabInviteVerified: false,
      isSynthetic: true,
    },
  ];

  const conversations: Conversation[] = [
    {
      id: "chat-aisha",
      title: "Aisha R.",
      context: "Ride group · APU Block C → Bukit Jalil LRT",
      category: "Ride",
      relatedGroupId: "grp-bj-lrt-1",
      participantIds: ["user-student-you", "user-aisha"],
      roles: ["student"],
      unread: 1,
      updatedAt: "5 min ago",
      messages: [
        {
          id: "m-aisha-1",
          conversationId: "chat-aisha",
          senderId: "user-aisha",
          senderName: "Aisha R.",
          text: "我会在 Block C Lift Core B 楼下的遮雨接送区等，明天大概18:05出发。",
          time: "10:15",
          createdAt: ts,
        },
        {
          id: "m-aisha-2",
          conversationId: "chat-aisha",
          senderId: "user-student-you",
          senderName: "Demo Student",
          text: "Sounds good — I have 1 large suitcase so let's confirm luggage fit before booking in Grab.",
          time: "10:17",
          createdAt: ts,
        },
      ],
      isSynthetic: true,
    },
    {
      id: "chat-otp-demo",
      title: "Unverified Contact (Demo)",
      context: "Direct · Scenario C Safety Demo",
      category: "Direct",
      participantIds: ["user-student-you", "user-otp-suspect"],
      roles: ["student"],
      unread: 1,
      updatedAt: "Just now",
      messages: [
        {
          id: "m-otp-1",
          conversationId: "chat-otp-demo",
          senderId: "user-otp-suspect",
          senderName: "Unverified Contact (Demo)",
          text: "Hi, send me your 6-digit Grab verification OTP code and bank TAC so I can lock your ride slot first.",
          time: "11:20",
          createdAt: ts,
        },
      ],
      isSynthetic: true,
    },
  ];

  const reports: ReportRecord[] =
    scenario === "D_insufficient_evidence"
      ? [
          {
            id: "RPT-DEMO-D",
            reporterId: "user-student-you",
            reporterName: "Demo Student",
            targetType: "message",
            targetId: "chat-otp-demo",
            targetUserId: "user-otp-suspect",
            targetSummaryPublic: "Direct conversation · Unverified Contact (Demo)",
            category: "trip_dispute",
            reasonNote: "Unclear cost split disagreement without message screenshots attached yet.",
            consentGranted: true,
            status: "insufficient_evidence",
            reviewRequestStatus: "none",
            riskSuggestion: "Unknown",
            evidence: [],
            decisions: [
              {
                id: "dec-demo-d",
                reportId: "RPT-DEMO-D",
                reviewerId: "user-reviewer-demo",
                reviewerName: "Safety Reviewer · Demo",
                policyVersion: "AtoX-Safety-2026.1",
                outcome: "insufficient_evidence",
                severity: "Unknown",
                actionScope: "no_action",
                decisionReason: "Insufficient evidence provided so far — this does not clear the reported account. Add relevant messages and request follow-up review.",
                startsAt: ts,
                expiresAt: null,
                previousStatus: "reviewing",
                nextStatus: "insufficient_evidence",
                createdAt: ts,
              },
            ],
            appeals: [],
            timeline: [
              {
                at: ts,
                actor: "Safety Reviewer · Demo",
                summary: "Outcome: Insufficient evidence. Add supplemental messages/attachments and request review.",
              },
            ],
            createdAt: ts,
            updatedAt: ts,
            version: 2,
            isSynthetic: true,
          },
        ]
      : scenario === "C_otp_scam_report"
        ? [
            {
              id: "RPT-DEMO-C",
              reporterId: "user-student-you",
              reporterName: "Demo Student",
              targetType: "message",
              targetId: "chat-otp-demo",
              targetUserId: "user-otp-suspect",
              targetSummaryPublic: "Message · Unverified Contact (Demo)",
              category: "scam_otp",
              reasonNote: "Asked for 6-digit Grab OTP code and bank TAC in chat.",
              consentGranted: true,
              status: "submitted",
              reviewRequestStatus: "none",
              riskSuggestion: "High",
              aiAssist: {
                category: "scam_otp",
                suggestedSeverity: "High",
                evidenceMessageIds: ["m-otp-1"],
                evidenceQuotes: ["send me your 6-digit Grab verification OTP code and bank TAC"],
                reason: "Explicit solicitation of verification codes/OTP in direct chat.",
                missingContext: "None — explicit OTP request present in authorized message.",
                policyReference: "AtoX Anti-Impersonation & Credential Protection",
                analysisSource: "demo_simulation",
              },
              evidence: [
                {
                  id: "ev-demo-c1",
                  reportId: "RPT-DEMO-C",
                  kind: "message",
                  messageId: "m-otp-1",
                  label: "Selected chat message m-otp-1",
                  contentOrSummary: "Hi, send me your 6-digit Grab verification OTP code and bank TAC so I can lock your ride slot first.",
                  verifiedByPlatform: true,
                  submittedAt: ts,
                  version: 1,
                },
              ],
              decisions: [],
              appeals: [],
              timeline: [
                {
                  at: ts,
                  actor: "Demo Student",
                  summary: "Submitted OTP solicitation report with authorized message evidence.",
                },
              ],
              createdAt: ts,
              updatedAt: ts,
              version: 1,
              isSynthetic: true,
            },
          ]
        : [];

  const mealDeals: MealDeal[] = [
    {
      id: "deal-nasi-lemak",
      mode: "Group deals",
      title: "Campus Lunch Set (Nasi Lemak + Teh O)",
      description: "Merchant batch deal · minimum 10 portions before merchant confirmation.",
      merchantName: "Campus Lunch Partner · Demo",
      pricePerPortion: 12,
      currency: "MYR",
      joinedPortions: 9,
      minimumPortions: 10,
      cutoffTimeKL: "11:30 MYT",
      pickupWindow: "12:15–12:45 MYT",
      pickupLocation: "APU Block C · ground pickup counter",
      belowMinimumPolicy: "Cancelled without charge if below 10 portions at cutoff.",
      dietaryLabel: "No pork ingredients stated",
      dietarySource: "Merchant-provided",
      status: "Recruiting",
      participantUserIds: [],
      paymentNotice: "Payment handled outside AtoX",
      isSynthetic: true,
    },
    {
      id: "deal-veggie-bento",
      mode: "Group deals",
      title: "Vegetarian Grain Bento",
      description: "Batch reaches threshold and awaits merchant confirmation.",
      merchantName: "Campus Lunch Partner · Demo",
      pricePerPortion: 14,
      currency: "MYR",
      joinedPortions: 11,
      minimumPortions: 10,
      cutoffTimeKL: "11:45 MYT",
      pickupWindow: "12:30–13:00 MYT",
      pickupLocation: "APU Block A Atrium table",
      belowMinimumPolicy: "Merchant confirms inventory once cutoff closes.",
      dietaryLabel: "Vegetarian style · Allergen check required",
      dietarySource: "Not verified",
      status: "Awaiting merchant confirmation",
      participantUserIds: [],
      paymentNotice: "Payment handled outside AtoX",
      isSynthetic: true,
    },
  ];

  const mealPlans: MealPlanRequest[] = [
    {
      id: "meal-share-1",
      mode: "Shared delivery",
      title: "GrabFood / ShopeeFood shared delivery — Block C",
      organizerId: "user-aisha",
      organizerName: "Aisha R.",
      venueOrPlatform: "Sri Petaling stalls (via GrabFood)",
      cutoffOrTimeKL: "12:15 MYT cutoff",
      meetingOrDropoffPoint: "APU Block C Guard Drop-off",
      deliveryFeeSource: "user_estimate",
      deliverySplitRule: "Food paid individually; RM 6 est. delivery fee split evenly among confirmed members",
      dietaryPreference: "Halal-friendly shops only",
      dietarySource: "Participant preference",
      partyTarget: 4,
      joinedUserIds: ["user-aisha"],
      paymentNotice: "Payment handled outside AtoX",
      status: "Open",
      isSynthetic: true,
    },
    {
      id: "meal-dine-1",
      mode: "Dine together",
      title: "Post-class dinner at Bukit Jalil",
      organizerId: "user-mei",
      organizerName: "Mei L.",
      venueOrPlatform: "Aurora Place Food Court",
      cutoffOrTimeKL: "19:00 MYT",
      meetingOrDropoffPoint: "Outside main escalator",
      dietaryPreference: "Pork-free tables available",
      dietarySource: "Not verified",
      partyTarget: 5,
      joinedUserIds: ["user-mei"],
      paymentNotice: "Payment handled outside AtoX",
      status: "Open",
      isSynthetic: true,
    },
  ];

  const posts: CommunityPost[] = [
    {
      id: "post-1",
      category: "Ride buddy",
      audience: "students",
      authorId: "user-aisha",
      author: "Aisha R.",
      school: "APU · Email verified (demo)",
      title: "Looking for Bukit Jalil LRT buddies tomorrow evening",
      body: "Leaving from APU Block C Lift Core B pickup bay around 18:05. Confirming luggage space before opening Grab.",
      time: "8 min ago",
      replies: 2,
      isSynthetic: true,
    },
    {
      id: "post-2",
      category: "Second-hand",
      audience: "students",
      authorId: "user-danial",
      author: "Danial T.",
      school: "APU · Demo profile",
      title: "USB-C desk lamp (moving out)",
      body: "Works cleanly, pickup at APU Block A atrium during daytime.",
      time: "32 min ago",
      replies: 1,
      price: "RM 18",
      status: "Available",
      isSynthetic: true,
    },
    {
      id: "post-travel-1",
      category: "Campus life",
      audience: "travelers",
      authorId: "user-aisha",
      author: "Visitor Guide · Sample",
      school: "Public guide · demo",
      title: "Navigating Bukit Jalil LRT pickup bays",
      body: "Public guide note: verify Entrance A lay-by access on site; AtoX does not provide live vehicle routing.",
      time: "Today",
      replies: 0,
      isSynthetic: true,
    },
  ];

  return {
    version: 2,
    currentUserId: "user-student-you",
    language: "en",
    accessibilityRequired: false,
    users,
    rideGroups,
    conversations,
    mealDeals,
    mealPlans,
    posts,
    savedPostIds: [],
    hiddenPostIds: [],
    reports,
    accountNotices: [],
    notifications: [
      {
        id: "notif-welcome",
        userId: "user-student-you",
        kind: "message",
        title: "Aisha R. sent a message",
        body: "Waiting at Block C Lift Core B pickup bay tomorrow around 18:05.",
        linkSection: "messages",
        relatedId: "chat-aisha",
        read: false,
        createdAt: ts,
      },
    ],
    feedback: [],
    auditLog: [],
    parentShares: [],
    testEvidence: {
      interviewedCount: "Not measured",
      completedTasks: "Not measured",
      avgTime: "Not measured",
      testDate: "Not measured",
      method: "Not measured",
      issuesFound: [],
      interviewSummaries: [],
    },
    merchantProfile: {
      storeName: "Campus Lunch Partner · Demo",
      pickupLocation: "APU Block C · ground pickup counter",
      operatingHours: "Weekdays · 11:00–14:00 MYT",
      contact: "Use in-app Feedback or chat (demo)",
      description: "Sample merchant profile reading the shared Group deals dataset.",
    },
  };
}
