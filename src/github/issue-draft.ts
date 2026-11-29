/** Normalize a structured issue before any GitHub mutation is attempted. */
export type IssueDraft = { title: string; problem: string; requirements: string; constraints: string; dependencies: string; acceptance: string; tests: string };

export function formatIssueDraft(input: IssueDraft): { title: string; body: string } {
  if (!input || typeof input !== "object") throw new Error("Invalid issue draft");
  const read = (value: unknown, required: boolean, limit: number): string => {
    if (typeof value !== "string") throw new Error("Invalid issue draft");
    const text = value.trim();
    if ((required && !text) || text.length > limit || text.includes("\0")) throw new Error("Invalid issue draft");
    return text;
  };
  const title = read(input.title, true, 256);
  if (/[\r\n]/.test(title)) throw new Error("Invalid issue draft");
  const sections: Array<[string, string]> = [
    ["Problem", read(input.problem, true, 8000)],
    ["Requirements", read(input.requirements, true, 8000)],
    ["Constraints", read(input.constraints, false, 8000)],
    ["Dependencies", read(input.dependencies, false, 8000)],
    ["Acceptance criteria", read(input.acceptance, true, 8000)],
    ["Tests", read(input.tests, true, 8000)],
  ];
  return { title, body: sections.map(([heading, value]) => `## ${heading}\n\n${value || "None specified"}`).join("\n\n") };
}
