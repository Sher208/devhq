/** Read project configuration from GitHub; no project mutation is performed here. */
export type Priority = "P0" | "P1" | "P2" | "P3";
export type ProjectFields = { projectId: string; priorityFieldId: string; priorities: Record<Priority, string> };
const priorities: Priority[] = ["P0", "P1", "P2", "P3"];
const query = `query($owner:String!,$number:Int!,$cursor:String) {
  user(login:$owner) { projectV2(number:$number) { id fields(first:100,after:$cursor) {
    pageInfo { hasNextPage endCursor } nodes {
      ... on ProjectV2FieldCommon { id name dataType }
      ... on ProjectV2SingleSelectField { options { id name } }
    }
  } } }
}`;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid GitHub project response");
  return value as Record<string, unknown>;
}
function id(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 200 || /[\x00-\x20]/.test(value)) throw new Error("Invalid GitHub project identifier");
  return value;
}

export class GitHubProjectFields {
  constructor(private readonly token: string, private readonly request: typeof fetch = fetch) {
    if (!token || /[\r\n]/.test(token)) throw new Error("Invalid GitHub credential");
  }

  async field(owner: string, number: number, fieldName: string): Promise<{ projectId: string; fieldId: string; dataType: string; options: Record<string, string> }> {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner) || !Number.isSafeInteger(number) || number < 1 || !fieldName || fieldName.length > 100) throw new Error("Invalid Project reference");
    let cursor: string | null = null, projectId: string | undefined, found: Record<string, unknown> | undefined;
    const seen = new Set<string>();
    for (let page = 0; page < 100; page++) {
      const response = await this.request("https://api.github.com/graphql", { method: "POST", redirect: "error", headers: {
        Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}`, "Content-Type": "application/json", "User-Agent": "DevHQ",
      }, body: JSON.stringify({ query, variables: { owner, number, cursor } }) });
      if (!response.ok) throw new Error("GitHub project lookup failed");
      const result = record(await response.json());
      if (result.errors !== undefined) throw new Error("GitHub project lookup failed");
      const project = record(record(record(result.data).user).projectV2);
      const currentId = id(project.id);
      if (projectId && projectId !== currentId) throw new Error("GitHub project changed during lookup");
      projectId = currentId;
      const fields = record(project.fields);
      if (!Array.isArray(fields.nodes)) throw new Error("Invalid GitHub project response");
      for (const value of fields.nodes) {
        const item = record(value);
        if (item.name === fieldName) { if (found) throw new Error("Duplicate Project field"); found = item; }
      }
      const pageInfo = record(fields.pageInfo);
      if (typeof pageInfo.hasNextPage !== "boolean") throw new Error("Invalid GitHub project response");
      if (!pageInfo.hasNextPage) break;
      cursor = id(pageInfo.endCursor);
      if (seen.has(cursor)) throw new Error("GitHub pagination cycle");
      seen.add(cursor);
      if (page === 99) throw new Error("GitHub pagination limit reached");
    }
    if (!found || typeof found.dataType !== "string") throw new Error("Missing Project field");
    const options: Record<string, string> = Object.create(null) as Record<string, string>;
    if (found.dataType === "SINGLE_SELECT") {
      if (!Array.isArray(found.options)) throw new Error("Invalid Project options");
      for (const value of found.options) {
        const option = record(value), name = option.name;
        if (typeof name !== "string" || !name || Object.hasOwn(options, name)) throw new Error("Invalid Project options");
        options[name] = id(option.id);
      }
    }
    return { projectId: id(projectId), fieldId: id(found.id), dataType: found.dataType, options };
  }

  async read(owner: string, number: number): Promise<ProjectFields> {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner) || !Number.isSafeInteger(number) || number < 1) throw new Error("Invalid project reference");
    let cursor: string | null = null, projectId: string | undefined;
    const seen = new Set<string>();
    let field: Record<string, unknown> | undefined;
    for (let page = 0; page < 100; page++) {
      const response = await this.request("https://api.github.com/graphql", { method: "POST", redirect: "error", headers: {
        Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}`, "Content-Type": "application/json", "User-Agent": "DevHQ",
      }, body: JSON.stringify({ query, variables: { owner, number, cursor } }) });
      if (!response.ok) throw new Error(`GitHub project lookup failed (${response.status})`);
      const result = record(await response.json());
      if (result.errors !== undefined) throw new Error("GitHub project lookup failed");
      const project = record(record(record(result.data).user).projectV2);
      const currentId = id(project.id);
      if (projectId && projectId !== currentId) throw new Error("GitHub project changed during lookup");
      projectId = currentId;
      const fields = record(project.fields);
      if (!Array.isArray(fields.nodes)) throw new Error("Invalid GitHub project response");
      for (const value of fields.nodes) {
        const item = record(value);
        if (item.name === "Priority") {
          if (field) throw new Error("Duplicate Priority field");
          field = item;
        }
      }
      const pageInfo = record(fields.pageInfo);
      if (typeof pageInfo.hasNextPage !== "boolean") throw new Error("Invalid GitHub project response");
      if (!pageInfo.hasNextPage) break;
      cursor = id(pageInfo.endCursor);
      if (seen.has(cursor)) throw new Error("GitHub pagination cycle");
      seen.add(cursor);
      if (page === 99) throw new Error("GitHub pagination limit reached");
    }
    if (!field || field.dataType !== "SINGLE_SELECT" || !Array.isArray(field.options)) throw new Error("Missing Priority field");
    const mapped = {} as Record<Priority, string>;
    for (const option of field.options) {
      const item = record(option);
      if (priorities.includes(item.name as Priority)) {
        const name = item.name as Priority;
        if (mapped[name]) throw new Error("Duplicate priority option");
        mapped[name] = id(item.id);
      }
    }
    if (priorities.some(name => !mapped[name]) || new Set(Object.values(mapped)).size !== 4) throw new Error("Invalid priority options");
    return { projectId: id(projectId), priorityFieldId: id(field.id), priorities: mapped };
  }
}
