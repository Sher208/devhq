import { formatIssueDraft, type IssueDraft } from "./issue-draft.js";
import { validateRepository } from "./issues.js";
import { IssueIntents } from "./issue-intents.js";

export type CreatedIssue = { number: number; url: string };

/** One request only. Any error has an uncertain outcome; callers must not replay it. */
export class GitHubIssueCreator {
  constructor(private readonly token: string, private readonly request: typeof fetch = fetch) {
    if (!token || /[\r\n]/.test(token)) throw new Error("Invalid GitHub credential");
  }

  async create(owner: string, repo: string, id: string, draft: IssueDraft): Promise<CreatedIssue> {
    validateRepository(owner, repo);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error("Invalid intent ID");
    const formatted = formatIssueDraft(draft);
    const dependencyText = draft.dependencies.trim();
    if (dependencyText) {
      const parts = dependencyText.split(/[,\s]+/);
      if (parts.length > 50 || parts.some(part => !/^#[1-9][0-9]*$/.test(part))) throw new Error("Dependencies must be issue numbers in this repository");
      const numbers = [...new Set(parts.map(part => Number(part.slice(1))))];
      if (numbers.some(number => !Number.isSafeInteger(number))) throw new Error("Invalid dependency");
      for (const number of numbers) {
        const check = await this.request(`https://api.github.com/repos/${owner}/${repo}/issues/${number}`, { redirect: "error", headers: {
          Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}`, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "DevHQ",
        } });
        if (!check.ok) throw new Error("Dependency unavailable");
        const value: unknown = await check.json();
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid dependency");
        const issue = value as Record<string, unknown>;
        if (issue.number !== number || "pull_request" in issue || typeof issue.html_url !== "string" ||
            issue.html_url.toLowerCase() !== `https://github.com/${owner}/${repo}/issues/${number}`.toLowerCase()) throw new Error("Invalid dependency");
      }
    }
    const response = await this.request(`https://api.github.com/repos/${owner}/${repo}/issues`, {
      method: "POST", redirect: "error", headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}`,
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "DevHQ", "Content-Type": "application/json" },
      body: JSON.stringify({ title: formatted.title, body: `${formatted.body}\n\n<!-- devhq-create-intent:${id.toLowerCase()} -->` }),
    });
    if (response.status !== 201) throw new Error(`GitHub issue create outcome uncertain (${response.status})`);
    const data: unknown = await response.json();
    if (!data || typeof data !== "object") throw new Error("Invalid GitHub create response");
    const issue = data as Record<string, unknown>;
    if (!Number.isSafeInteger(issue.number) || (issue.number as number) < 1 ||
      typeof issue.html_url !== "string" || issue.html_url.toLowerCase() !== `https://github.com/${owner}/${repo}/issues/${issue.number}`.toLowerCase()) {
      throw new Error("Invalid GitHub create response");
    }
    return { number: issue.number as number, url: issue.html_url };
  }
}

/** Caller authenticates the actor; database membership and request identity are checked again. */
export class IssueCreationService {
  constructor(private readonly intents: IssueIntents, private readonly github: GitHubIssueCreator) {}
  async create(id: string, spaceId: string, repositoryId: string, actorId: string, draft: IssueDraft): Promise<CreatedIssue> {
    const intent = await this.intents.prepare(id, spaceId, repositoryId, actorId, draft);
    if (intent.state === "created" && intent.issue_number && intent.issue_url) return { number: intent.issue_number, url: intent.issue_url };
    const target = await this.intents.claimForCreate(id, spaceId, repositoryId, actorId, draft);
    if (!target) throw new Error("Issue create already claimed or requires reconciliation");
    try {
      const issue = await this.github.create(target.owner, target.name, id, draft);
      await this.intents.recordCreated(id, issue.number, issue.url, actorId);
      return issue;
    } catch {
      // A database failure can occur after GitHub accepted the request. Never retry it.
      await this.intents.markUncertain(id).catch(() => undefined);
      throw new Error("Issue create outcome requires reconciliation");
    }
  }
}
