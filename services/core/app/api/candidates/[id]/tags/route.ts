import { NextResponse } from "next/server";
import { addTag, candidateBelongsToCompany, listTags } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const MAX_TAG_LENGTH = 30;

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id") ?? "";

  if (!(await candidateBelongsToCompany(companyId, id))) {
    return errorResponse(404, "NOT_FOUND", "candidate not found");
  }
  return NextResponse.json({ tags: await listTags(companyId, id) });
}

export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id") ?? "";
  const body = (await request.json().catch(() => ({}))) as { tag?: unknown };

  if (typeof body.tag !== "string" || body.tag.trim().length === 0) {
    return errorResponse(400, "VALIDATION", "tag is required and must be a non-empty string");
  }
  const tag = body.tag.trim();
  if (tag.length > MAX_TAG_LENGTH) {
    return errorResponse(400, "VALIDATION", `tag must be at most ${MAX_TAG_LENGTH} characters`);
  }
  if (!(await candidateBelongsToCompany(companyId, id))) {
    return errorResponse(404, "NOT_FOUND", "candidate not found");
  }

  await addTag(companyId, id, tag);
  return NextResponse.json({ tag }, { status: 201 });
}
