import { NextResponse } from "next/server";
import { validateAttachments, validateGrabUrl } from "@/lib/domain";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      type?: "grab_link" | "attachments";
      url?: string;
      files?: Array<{ name: string; type: string; size: number }>;
    };

    if (body.type === "grab_link") {
      const check = validateGrabUrl(body.url ?? "");
      return NextResponse.json({ ok: true, ...check });
    }

    if (body.type === "attachments") {
      const check = validateAttachments(body.files ?? []);
      return NextResponse.json({ ok: check.valid, ...check }, { status: check.valid ? 200 : 400 });
    }

    return NextResponse.json({ ok: false, error: "Unsupported validation type." }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request JSON." }, { status: 400 });
  }
}
