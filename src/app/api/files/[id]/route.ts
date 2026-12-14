import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStoredFileForOwner } from "@/lib/mongodb/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const doc = await getStoredFileForOwner(id, user.id);
  if (!doc) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const binary = Buffer.from(doc.data_base64, "base64");
  return new NextResponse(binary, {
    status: 200,
    headers: {
      "Content-Type": doc.content_type,
      "Content-Length": String(binary.length),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
