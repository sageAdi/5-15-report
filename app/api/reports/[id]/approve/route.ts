import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createOutlookDraft } from "@/lib/graph-outlook";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import { isOutlookEnabled } from "@/lib/outlook-config";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const { id } = await context.params;
  const body = (await request.json()) as { approved_body?: string };
  const supabase = getSupabaseAdmin();
  const outlookEnabled = isOutlookEnabled();

  const { data: report, error: fetchError } = await supabase
    .from("weekly_reports")
    .select("*")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }
  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  const approvedBody = body.approved_body ?? report.edited_body ?? report.generated_body ?? "";

  // Default: save as approved without Graph. Outlook draft stays available behind the flag.
  if (!(outlookEnabled && auth.accessToken)) {
    const { data: updated, error: updateError } = await supabase
      .from("weekly_reports")
      .update({
        approved_body: approvedBody,
        status: "approved",
      })
      .eq("id", report.id)
      .select("*")
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      report: updated,
      outlookEnabled: false,
    });
  }

  await supabase
    .from("outlook_drafts")
    .update({ superseded: true })
    .eq("weekly_report_id", report.id)
    .eq("superseded", false);

  let draft;
  try {
    draft = await createOutlookDraft(
      auth.accessToken,
      auth.user,
      report.week_start,
      report.week_end,
      approvedBody
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Outlook draft creation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  await supabase.from("outlook_drafts").insert({
    weekly_report_id: report.id,
    graph_draft_id: draft.graphDraftId,
    draft_link: draft.draftLink,
    superseded: false,
  });

  const { data: updated } = await supabase
    .from("weekly_reports")
    .update({
      approved_body: approvedBody,
      status: "draft_created",
    })
    .eq("id", report.id)
    .select("*")
    .single();

  return NextResponse.json({
    report: updated,
    draftLink: draft.draftLink,
    outlookEnabled: true,
  });
}
