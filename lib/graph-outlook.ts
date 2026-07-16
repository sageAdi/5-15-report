import type { User } from "@/types";
import { buildEmailSubject } from "./ai-report";

interface DraftResult {
  graphDraftId: string;
  draftLink: string | null;
}

export async function createOutlookDraft(
  accessToken: string,
  user: User,
  weekStart: string,
  weekEnd: string,
  body: string
): Promise<DraftResult> {
  const toRecipients = user.manager_email
    ? [{ emailAddress: { address: user.manager_email } }]
    : [];

  const ccRecipients = (user.cc_list ?? []).map((address) => ({
    emailAddress: { address },
  }));

  const payload = {
    subject: buildEmailSubject(user, weekStart, weekEnd),
    body: { contentType: "Text", content: body },
    toRecipients,
    ccRecipients,
  };

  const response = await fetch("https://graph.microsoft.com/v1.0/me/messages", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Graph API draft creation failed: ${detail}`);
  }

  const data = (await response.json()) as { id: string; webLink?: string };

  return {
    graphDraftId: data.id,
    draftLink: data.webLink ?? null,
  };
}
