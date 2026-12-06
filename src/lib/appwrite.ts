import {
  Account,
  Client,
  ID,
  Permission,
  Role,
  TablesDB,
} from "appwrite";

export const APPWRITE_ENDPOINT =
  process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT ?? "https://sgp.cloud.appwrite.io/v1";
export const APPWRITE_PROJECT_ID =
  process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID ?? "6b13c19a003d7f427539";
export const APPWRITE_DATABASE_ID =
  process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID ?? "atox_db";
export const APPWRITE_USERS_TABLE_ID =
  process.env.NEXT_PUBLIC_APPWRITE_USERS_TABLE_ID ?? "users";

const RAW_ALLOWED_DOMAINS =
  process.env.NEXT_PUBLIC_ALLOWED_STUDENT_DOMAINS ?? ".edu.my,.edu";

export const ALLOWED_STUDENT_SUFFIXES = RAW_ALLOWED_DOMAINS.split(",")
  .map((item) => item.trim().toLowerCase())
  .filter(Boolean);

export interface StudentProfile {
  userId: string;
  email: string;
  name: string;
  university: string;
  studentDomain: string;
  isDemo: boolean;
  lastLoginAt: string;
}

let cachedClient: Client | null = null;

export function getAppwriteClient(): Client {
  if (!cachedClient) {
    cachedClient = new Client()
      .setEndpoint(APPWRITE_ENDPOINT)
      .setProject(APPWRITE_PROJECT_ID);
  }
  return cachedClient;
}

export function getAppwriteServices() {
  const client = getAppwriteClient();
  return {
    account: new Account(client),
    tablesDB: new TablesDB(client),
  };
}

export function extractEmailDomain(email: string): string {
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 ? parts[1] : "";
}

export function inferUniversityFromDomain(domain: string): string {
  if (domain.includes("apu.edu.my")) {
    return "Asia Pacific University (APU)";
  }
  if (domain.endsWith(".edu.my")) {
    return `Malaysian University (${domain})`;
  }
  if (domain.endsWith(".edu")) {
    return `University (${domain})`;
  }
  return domain || "Verified Campus";
}

export function validateStudentEmail(email: string): {
  valid: boolean;
  normalized: string;
  domain: string;
  reason?: string;
} {
  const normalized = email.trim().toLowerCase();
  const basicFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!basicFormat.test(normalized)) {
    return {
      valid: false,
      normalized,
      domain: "",
      reason: "Please enter a valid email address.",
    };
  }

  const domain = extractEmailDomain(normalized);
  const matchesSuffix = ALLOWED_STUDENT_SUFFIXES.some((suffix) =>
    domain.endsWith(suffix.startsWith(".") ? suffix : `.${suffix}`) ||
    domain === suffix.replace(/^\./, "")
  );

  if (!matchesSuffix) {
    return {
      valid: false,
      normalized,
      domain,
      reason: `Use a student email ending in ${ALLOWED_STUDENT_SUFFIXES.join(" or ")} (e.g. name@mail.apu.edu.my).`,
    };
  }

  return { valid: true, normalized, domain };
}

export async function sendStudentEmailOtp(email: string): Promise<{
  userId: string;
  email: string;
}> {
  const check = validateStudentEmail(email);
  if (!check.valid) {
    throw new Error(check.reason ?? "Invalid student email.");
  }

  const { account } = getAppwriteServices();
  const token = await account.createEmailToken({
    userId: ID.unique(),
    email: check.normalized,
  });

  return {
    userId: token.userId,
    email: check.normalized,
  };
}

export async function verifyStudentOtpAndSync(params: {
  userId: string;
  otp: string;
  email: string;
  name?: string;
  university?: string;
}): Promise<StudentProfile> {
  const { account, tablesDB } = getAppwriteServices();
  const cleanOtp = params.otp.trim();
  if (!cleanOtp) {
    throw new Error("Please enter the 6-digit verification code from your email.");
  }

  // Replace any stale session cleanly before creating a new one.
  try {
    await account.deleteSession({ sessionId: "current" });
  } catch {
    // No active session; continue.
  }

  await account.createSession({
    userId: params.userId,
    secret: cleanOtp,
  });

  const user = await account.get();
  const normalizedEmail = (user.email || params.email).trim().toLowerCase();
  const domain = extractEmailDomain(normalizedEmail);
  const displayName =
    params.name?.trim() ||
    user.name?.trim() ||
    normalizedEmail.split("@")[0] ||
    "Student";
  const university =
    params.university?.trim() || inferUniversityFromDomain(domain);
  const nowIso = new Date().toISOString();

  if (!user.name && displayName) {
    try {
      await account.updateName({ name: displayName });
    } catch {
      // Non-fatal if profile name update is skipped.
    }
  }

  const rowData: StudentProfile = {
    userId: user.$id,
    email: normalizedEmail,
    name: displayName,
    university,
    studentDomain: domain,
    isDemo: false,
    lastLoginAt: nowIso,
  };

  await tablesDB.upsertRow({
    databaseId: APPWRITE_DATABASE_ID,
    tableId: APPWRITE_USERS_TABLE_ID,
    rowId: user.$id,
    data: rowData,
    permissions: [
      Permission.read(Role.user(user.$id)),
      Permission.update(Role.user(user.$id)),
    ],
  });

  return rowData;
}

export async function loadCurrentStudentProfile(): Promise<StudentProfile | null> {
  try {
    const { account, tablesDB } = getAppwriteServices();
    const user = await account.get();
    const domain = extractEmailDomain(user.email);

    try {
      const row = await tablesDB.getRow({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: APPWRITE_USERS_TABLE_ID,
        rowId: user.$id,
      });
      return {
        userId: String(row.userId ?? user.$id),
        email: String(row.email ?? user.email),
        name: String(row.name ?? user.name ?? user.email.split("@")[0]),
        university: String(row.university ?? inferUniversityFromDomain(domain)),
        studentDomain: String(row.studentDomain ?? domain),
        isDemo: Boolean(row.isDemo ?? false),
        lastLoginAt: String(row.lastLoginAt ?? new Date().toISOString()),
      };
    } catch {
      return {
        userId: user.$id,
        email: user.email,
        name: user.name || user.email.split("@")[0],
        university: inferUniversityFromDomain(domain),
        studentDomain: domain,
        isDemo: false,
        lastLoginAt: new Date().toISOString(),
      };
    }
  } catch {
    return null;
  }
}

export async function signOutStudent(): Promise<void> {
  try {
    const { account } = getAppwriteServices();
    await account.deleteSession({ sessionId: "current" });
  } catch {
    // Ignore if already signed out or demo mode.
  }
}
