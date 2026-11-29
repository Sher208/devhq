/** Read-only GitHub issue access. Mutations require durable reconciliation first. */
export type GitHubIssue = { number: number; title: string; url: string; state: "open" | "closed" };
export type IssuePage = { issues: GitHubIssue[]; nextPage: number | null };

export function validateRepository(owner: string, repo: string): void {
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner) ||
      !/^[A-Za-z0-9_.-]{1,100}$/.test(repo) || repo === "." || repo === "..") {
    throw new Error("Invalid GitHub repository");
  }
}

export class GitHubIssues {
  constructor(private readonly token: string, private readonly request: typeof fetch = fetch) {
    if (!token || /[\r\n]/.test(token)) throw new Error("Invalid GitHub credential");
  }

  async list(owner: string, repo: string, page = 1): Promise<IssuePage> {
    validateRepository(owner, repo);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000) throw new Error("Invalid page");
    const url = new URL(`https://api.github.com/repos/${owner}/${repo}/issues`);
    url.searchParams.set("state", "all");
    url.searchParams.set("per_page", "100");
    url.searchParams.set("page", String(page));
    const response = await this.request(url, { headers: {
      Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}`,
      "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "DevHQ",
    }, redirect: "error" });
    if (!response.ok) throw new Error(`GitHub issue listing failed (${response.status})`);
    const body: unknown = await response.json();
    if (!Array.isArray(body)) throw new Error("Invalid GitHub issue response");
    const issues: GitHubIssue[] = [];
    for (const value of body) {
      if (!value || typeof value !== "object") throw new Error("Invalid GitHub issue response");
      const item = value as Record<string, unknown>;
      if ("pull_request" in item) continue;
      if (!Number.isSafeInteger(item.number) || (item.number as number) < 1 ||
          typeof item.title !== "string" || typeof item.html_url !== "string" ||
          (item.state !== "open" && item.state !== "closed")) throw new Error("Invalid GitHub issue response");
      const issueUrl = new URL(item.html_url);
      if (issueUrl.protocol !== "https:" || issueUrl.hostname !== "github.com" || issueUrl.username || issueUrl.password || issueUrl.port || issueUrl.search || issueUrl.hash ||
          issueUrl.pathname.toLowerCase() !== `/${owner}/${repo}/issues/${item.number}`.toLowerCase()) {
        throw new Error("Invalid GitHub issue URL");
      }
      issues.push({ number: item.number as number, title: item.title, url: item.html_url, state: item.state });
    }
    // GitHub provides a rel="next" link; only its presence is used, never its URL.
    const hasNext = /(?:^|,)\s*<[^>]+>\s*;\s*rel="next"(?:\s*[,;]|\s*$)/i.test(response.headers.get("link") ?? "");
    if (hasNext && page === 10000) throw new Error("GitHub pagination limit reached");
    return { issues, nextPage: hasNext ? page + 1 : null };
  }
  async dependencies(owner: string, repo: string, number: number, page = 1): Promise<IssuePage> {
    validateRepository(owner, repo);
    if (!Number.isSafeInteger(number) || number < 1 || !Number.isSafeInteger(page) || page < 1 || page > 10000) throw new Error("Invalid dependency request");
    const url = new URL(`https://api.github.com/repos/${owner}/${repo}/issues/${number}/dependencies/blocked_by`);
    url.searchParams.set("per_page", "100"); url.searchParams.set("page", String(page));
    const response = await this.request(url, { headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}`, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "DevHQ" }, redirect: "error" });
    if (!response.ok) throw new Error(`GitHub dependency listing failed (${response.status})`);
    const body: unknown = await response.json();
    if (!Array.isArray(body)) throw new Error("Invalid dependency response");
    const issues: GitHubIssue[] = body.map((value: unknown) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid dependency response");
      const item = value as Record<string, unknown>;
      if (!Number.isSafeInteger(item.number) || (item.number as number) < 1 || typeof item.title !== "string" || typeof item.html_url !== "string" || (item.state !== "open" && item.state !== "closed") || "pull_request" in item) throw new Error("Invalid dependency response");
      const issueUrl = new URL(item.html_url);
      if (issueUrl.protocol !== "https:" || issueUrl.hostname !== "github.com" || issueUrl.username || issueUrl.password || issueUrl.port || issueUrl.search || issueUrl.hash || !/^\/[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/issues\/[1-9][0-9]*$/.test(issueUrl.pathname) || !issueUrl.pathname.endsWith(`/issues/${item.number}`)) throw new Error("Invalid dependency URL");
      return { number: item.number as number, title: item.title as string, url: item.html_url as string, state: item.state as "open" | "closed" };
    });
    const hasNext = /(?:^|,)\s*<[^>]+>\s*;\s*rel="next"(?:\s*[,;]|\s*$)/i.test(response.headers.get("link") ?? "");
    if (hasNext && page === 10000) throw new Error("GitHub pagination limit reached");
    return { issues, nextPage: hasNext ? page + 1 : null };
  }

}
