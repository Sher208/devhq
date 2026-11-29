import { validateRepository } from "./issues.js";
import type { Priority, ProjectFields } from "./project-fields.js";

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid GitHub response");
  return value as Record<string, unknown>;
}
function identifier(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 200 || /[\x00-\x20]/.test(value)) throw new Error("Invalid GitHub identifier");
  return value;
}

/** Calls are deliberately independent: an interrupted update must be reconciled by reading GitHub. */
export class GitHubProjectItems {
  constructor(private readonly token: string, private readonly request: typeof fetch = fetch) {
    if (!token || /[\r\n]/.test(token)) throw new Error("Invalid GitHub credential");
  }
  private async graphql(query: string, variables: object): Promise<Record<string, unknown>> {
    const response = await this.request("https://api.github.com/graphql", { method: "POST", redirect: "error", headers: {
      Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}`, "Content-Type": "application/json", "User-Agent": "DevHQ",
    }, body: JSON.stringify({ query, variables }) });
    if (!response.ok) throw new Error(`GitHub Project request failed (${response.status})`);
    const body = object(await response.json());
    if (body.errors !== undefined) throw new Error("GitHub Project request failed");
    return object(body.data);
  }
  async issueId(owner: string, repo: string, number: number): Promise<string> {
    validateRepository(owner, repo);
    if (!Number.isSafeInteger(number) || number < 1) throw new Error("Invalid issue number");
    const result = await this.graphql(`query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){issue(number:$number){id}}}`, { owner, repo, number });
    return identifier(object(object(result.repository).issue).id);
  }
  async find(projectId: string, issueId: string): Promise<string | null> {
    identifier(projectId); identifier(issueId);
    let cursor: string | null = null;
    const seen = new Set<string>();
    for (let page = 0; page < 100; page++) {
      const result = await this.graphql(`query($issue:ID!,$cursor:String){node(id:$issue){... on Issue{id projectItems(first:100,after:$cursor){nodes{id project{id}} pageInfo{hasNextPage endCursor}}}}}`, { issue: issueId, cursor });
      const issue = object(result.node);
      if (identifier(issue.id) !== issueId) throw new Error("Unexpected GitHub issue");
      const items = object(issue.projectItems);
      if (!Array.isArray(items.nodes)) throw new Error("Invalid GitHub response");
      for (const value of items.nodes) {
        const item = object(value);
        if (identifier(object(item.project).id) === projectId) return identifier(item.id);
      }
      const info = object(items.pageInfo);
      if (typeof info.hasNextPage !== "boolean") throw new Error("Invalid GitHub response");
      if (!info.hasNextPage) return null;
      cursor = identifier(info.endCursor);
      if (seen.has(cursor)) throw new Error("GitHub pagination cycle");
      seen.add(cursor);
    }
    throw new Error("GitHub pagination limit reached");
  }
  async add(projectId: string, issueId: string): Promise<string> {
    const result = await this.graphql(`mutation($project:ID!,$content:ID!){addProjectV2ItemById(input:{projectId:$project,contentId:$content}){item{id}}}`, { project: identifier(projectId), content: identifier(issueId) });
    return identifier(object(object(result.addProjectV2ItemById).item).id);
  }
  async setPriority(fields: ProjectFields, itemId: string, priority: Priority): Promise<void> {
    if (!Object.hasOwn(fields.priorities, priority)) throw new Error("Invalid priority");
    const result = await this.graphql(`mutation($project:ID!,$item:ID!,$field:ID!,$option:String!){updateProjectV2ItemFieldValue(input:{projectId:$project,itemId:$item,fieldId:$field,value:{singleSelectOptionId:$option}}){projectV2Item{id}}}`, {
      project: identifier(fields.projectId), item: identifier(itemId), field: identifier(fields.priorityFieldId), option: identifier(fields.priorities[priority]),
    });
    if (identifier(object(object(result.updateProjectV2ItemFieldValue).projectV2Item).id) !== itemId) throw new Error("Unexpected GitHub Project item");
  }
  async writeField(projectId: string, itemId: string, fieldId: string, value: { text: string } | { number: number } | { singleSelectOptionId: string }): Promise<void> {
    const result = await this.graphql(`mutation($project:ID!,$item:ID!,$field:ID!,$value:ProjectV2FieldValue!){updateProjectV2ItemFieldValue(input:{projectId:$project,itemId:$item,fieldId:$field,value:$value}){projectV2Item{id}}}`, { project: identifier(projectId), item: identifier(itemId), field: identifier(fieldId), value });
    if (identifier(object(object(result.updateProjectV2ItemFieldValue).projectV2Item).id) !== itemId) throw new Error("Unexpected GitHub Project item");
  }
  async readField(projectId: string, itemId: string, fieldName: string, type: "TEXT" | "NUMBER" | "SINGLE_SELECT"): Promise<string | number | null> {
    const result = await this.graphql(`query($item:ID!,$name:String!){node(id:$item){... on ProjectV2Item{id project{id} fieldValueByName(name:$name){... on ProjectV2ItemFieldTextValue{text} ... on ProjectV2ItemFieldNumberValue{number} ... on ProjectV2ItemFieldSingleSelectValue{optionId}}}}}`, { item: identifier(itemId), name: fieldName });
    const item = object(result.node);
    if (identifier(item.id) !== itemId || identifier(object(item.project).id) !== identifier(projectId)) throw new Error("Unexpected GitHub Project item");
    if (item.fieldValueByName === null) return null;
    const value = object(item.fieldValueByName)[type === "TEXT" ? "text" : type === "NUMBER" ? "number" : "optionId"];
    if (type === "NUMBER" ? typeof value !== "number" || !Number.isFinite(value) : typeof value !== "string") throw new Error("Invalid Project field value");
    return value as string | number;
  }
  async readMetadata(itemId: string, projectId: string): Promise<Record<string, string | number | null>> {
    const result = await this.graphql(`query($item:ID!){node(id:$item){... on ProjectV2Item{id project{id}
      category:fieldValueByName(name:"Category"){... on ProjectV2ItemFieldTextValue{text}}
      complexity:fieldValueByName(name:"Complexity"){... on ProjectV2ItemFieldTextValue{text}}
      agent:fieldValueByName(name:"Agent preference"){... on ProjectV2ItemFieldTextValue{text}}
      mode:fieldValueByName(name:"Execution mode"){... on ProjectV2ItemFieldTextValue{text}}
      ordering:fieldValueByName(name:"Backlog order"){... on ProjectV2ItemFieldNumberValue{number}}
    }}}`, { item: identifier(itemId) });
    const item = object(result.node);
    if (identifier(item.id) !== itemId || identifier(object(item.project).id) !== identifier(projectId)) throw new Error("Unexpected GitHub Project item");
    const metadata: Record<string, string | number | null> = {};
    for (const key of ["category", "complexity", "agent", "mode", "ordering"]) {
      if (item[key] === null) { metadata[key] = null; continue; }
      const value = object(item[key])[key === "ordering" ? "number" : "text"];
      if (key === "ordering" ? typeof value !== "number" || !Number.isFinite(value) : typeof value !== "string" || value.length > 1000) throw new Error("Invalid Project metadata");
      metadata[key] = value as string | number;
    }
    return metadata;
  }
  async readStatus(itemId: string, projectId: string): Promise<string | null> {
    const result = await this.graphql(`query($item:ID!){node(id:$item){... on ProjectV2Item{id project{id} fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{name}}}}}`, { item: identifier(itemId) });
    const item = object(result.node);
    if (identifier(item.id) !== itemId || identifier(object(item.project).id) !== identifier(projectId)) throw new Error("Unexpected GitHub Project item");
    if (item.fieldValueByName === null) return null;
    const name = object(item.fieldValueByName).name;
    if (typeof name !== "string" || !name.trim() || name.length > 200 || /[\x00-\x1f]/.test(name)) throw new Error("Invalid status");
    return name;
  }
  async readPriority(itemId: string, fields: ProjectFields): Promise<Priority | null> {
    const result = await this.graphql(`query($item:ID!){node(id:$item){... on ProjectV2Item{id project{id} fieldValueByName(name:"Priority"){... on ProjectV2ItemFieldSingleSelectValue{optionId}}}}}`, { item: identifier(itemId) });
    const item = object(result.node);
    if (identifier(item.id) !== itemId || identifier(object(item.project).id) !== fields.projectId) throw new Error("Unexpected GitHub Project item");
    if (item.fieldValueByName === null) return null;
    const option = identifier(object(item.fieldValueByName).optionId);
    const priority = (Object.keys(fields.priorities) as Priority[]).find(key => fields.priorities[key] === option);
    if (!priority) throw new Error("Unrecognized priority option");
    return priority;
  }
}
