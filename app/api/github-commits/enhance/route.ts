import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import { getSupabaseAdmin } from "@/lib/supabase";

interface EnhanceRequest {
  commit_message: string;
  repo: string;
  date: string;
}

export async function POST(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const body = (await request.json()) as EnhanceRequest;

  if (!body.commit_message || !body.date) {
    return NextResponse.json(
      { error: "commit_message and date are required" },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured" },
      { status: 500 }
    );
  }

  // Load user context for better output
  const supabase = getSupabaseAdmin();
  const { data: userData } = await supabase
    .from("users")
    .select("full_name, role")
    .eq("id", auth.user.id)
    .single();

  const role = userData?.role ?? "developer";

  const ai = new GoogleGenAI({ apiKey });

  const systemPrompt = `You are a professional work journal assistant for a ${role}.
You receive a raw git commit message and repository name, and produce a polished daily work entry
that is useful for:
- A 5-15 weekly progress report to a manager
- A timesheet entry

Rules:
- short_title: one concise sentence (max 10 words) describing what was done, written as a past-tense professional statement. No technical jargon unless necessary.
- work_done: 2-4 sentences expanding on what was done, why it matters, and any notable details from the commit message. Write in first person, past tense. Be specific but readable by a non-technical manager.
- Do NOT invent details not present in the commit message.
- Do NOT include the repo name or SHA in the output.
- Return JSON only: { "short_title": string, "work_done": string }`;

  const userPrompt = `Repository: ${body.repo}
Commit message:
${body.commit_message}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    });

    const raw = response.text;
    if (!raw) throw new Error("Empty AI response");

    const parsed = JSON.parse(raw) as { short_title?: string; work_done?: string };

    if (!parsed.short_title || !parsed.work_done) {
      throw new Error("Invalid AI response shape");
    }

    return NextResponse.json({
      short_title: parsed.short_title.trim(),
      work_done: parsed.work_done.trim(),
      entry_date: body.date,
    });
  } catch (err) {
    // Fallback: use the first line as title and full message as work_done
    const firstLine = body.commit_message.split("\n")[0].trim();
    return NextResponse.json({
      short_title: firstLine.slice(0, 100),
      work_done: body.commit_message.trim(),
      entry_date: body.date,
      fallback: true,
      error: err instanceof Error ? err.message : "AI enhancement failed",
    });
  }
}
