import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import type { GitHubCommit } from "@/types";

interface GitHubEvent {
  type: string;
  created_at: string;
  repo: { name: string };
  payload: {
    // PushEvent
    commits?: Array<{ sha: string; message: string; url: string }>;
    // PullRequestEvent
    action?: string;
    pull_request?: {
      merged: boolean;
      number: number;
      merge_commit_sha: string | null;
      title: string;
      html_url: string;
      commits: number; // total commit count on the PR
    };
  };
}

interface GitHubPRCommit {
  sha: string;
  commit: { message: string };
  html_url: string;
}

export async function GET(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const { searchParams } = new URL(request.url);
  const weekStart = searchParams.get("weekStart");
  const weekEnd = searchParams.get("weekEnd");

  if (!weekStart || !weekEnd) {
    return NextResponse.json(
      { error: "weekStart and weekEnd query params are required" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: userData, error: userError } = await supabase
    .from("users")
    .select("github_username, github_pat")
    .eq("id", auth.user.id)
    .single();

  if (userError || !userData) {
    const detail = userError?.message ?? "no row returned";
    const hint =
      detail.includes("column") || detail.includes("does not exist")
        ? " Run supabase/migrations/002_github_credentials.sql in your Supabase SQL Editor first."
        : "";
    return NextResponse.json(
      { error: `Failed to load user data: ${detail}.${hint}` },
      { status: 500 }
    );
  }

  const { github_username, github_pat } = userData as {
    github_username: string | null;
    github_pat: string | null;
  };

  if (!github_username || !github_pat) {
    return NextResponse.json(
      {
        error:
          "GitHub credentials not configured. Add your GitHub username and PAT in Settings.",
      },
      { status: 422 }
    );
  }

  const ghHeaders: HeadersInit = {
    Authorization: `Bearer ${github_pat}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  const rangeStart = new Date(`${weekStart}T00:00:00Z`);
  const rangeEnd = new Date(`${weekEnd}T23:59:59Z`);

  const allCommits: GitHubCommit[] = [];
  // Track seen SHAs to avoid duplicates (a push + PR merge may overlap)
  const seenShas = new Set<string>();
  let page = 1;
  let reachedBeforeRange = false;

  while (page <= 10 && !reachedBeforeRange) {
    const url = `https://api.github.com/users/${encodeURIComponent(github_username)}/events?per_page=30&page=${page}`;
    const ghResponse = await fetch(url, { headers: ghHeaders });

    if (ghResponse.status === 404) {
      return NextResponse.json(
        {
          error: `GitHub user "${github_username}" not found. Check your username in Settings.`,
        },
        { status: 422 }
      );
    }

    if (!ghResponse.ok) {
      const body = await ghResponse.json().catch(() => ({}));
      const message = (body as { message?: string }).message ?? ghResponse.statusText;
      return NextResponse.json(
        { error: `GitHub API error: ${message}` },
        { status: ghResponse.status >= 500 ? 502 : ghResponse.status }
      );
    }

    const events = (await ghResponse.json()) as GitHubEvent[];
    if (!Array.isArray(events) || events.length === 0) break;

    for (const event of events) {
      const eventDate = new Date(event.created_at);

      if (eventDate < rangeStart) {
        reachedBeforeRange = true;
        break;
      }

      if (eventDate > rangeEnd) continue;

      const dateStr = event.created_at.slice(0, 10);
      const repoName = event.repo.name;

      // ── PushEvent: direct commits ──────────────────────────────────────────
      if (event.type === "PushEvent" && event.payload.commits) {
        for (const commit of event.payload.commits) {
          if (seenShas.has(commit.sha)) continue;
          seenShas.add(commit.sha);

          const htmlUrl = commit.url
            .replace("https://api.github.com/repos/", "https://github.com/")
            .replace("/commits/", "/commit/");

          allCommits.push({
            sha: commit.sha.slice(0, 7),
            repo: repoName,
            message: commit.message.trim(),
            date: dateStr,
            url: htmlUrl,
          });
        }
      }

      // ── PullRequestEvent: merged PR → fetch its commits ───────────────────
      if (
        event.type === "PullRequestEvent" &&
        (event.payload.action === "merged" ||
          (event.payload.action === "closed" && event.payload.pull_request?.merged === true))
      ) {
        const pr = event.payload.pull_request;
        if (!pr) continue;
        const [owner, repo] = repoName.split("/");

        // Fetch all commits on this PR (up to 100; PRs with >100 commits are rare)
        const prCommitsUrl = `https://api.github.com/repos/${owner}/${repo}/pulls/${pr.number}/commits?per_page=100`;
        const prRes = await fetch(prCommitsUrl, { headers: ghHeaders });

        if (prRes.ok) {
          const prCommits = (await prRes.json()) as GitHubPRCommit[];

          for (const commit of prCommits) {
            if (seenShas.has(commit.sha)) continue;
            seenShas.add(commit.sha);

            allCommits.push({
              sha: commit.sha.slice(0, 7),
              repo: repoName,
              message: commit.commit.message.trim(),
              date: dateStr,
              url: commit.html_url,
            });
          }
        }
      }
    }

    page++;
  }

  allCommits.sort((a, b) => b.date.localeCompare(a.date));

  return NextResponse.json({ commits: allCommits, total: allCommits.length });
}
