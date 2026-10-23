import { NextResponse } from "next/server";
import { candidateBelongsToCompany, removeTag } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string; tag: string }>;
}

function decodeTag(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function DELETE(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id, tag } = await params;
  const companyId = request.headers.get("x-auth-company-id") ?? "";

  if (!(await candidateBelongsToCompany(companyId, id))) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  await removeTag(companyId, id, decodeTag(tag).trim());
  return new NextResponse(null, { status: 204 });
}
