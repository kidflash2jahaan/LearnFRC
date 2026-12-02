import "server-only";
import { rateLimitKey } from "@/lib/rate-limit";
import { toIso } from "@/lib/app/format";
import { fail, type AppClients, type AppUser, type Result } from "@/lib/app/result";
import {
  MAX_SCENARIOS_PER_TOOL,
  SCENARIO_SENTENCES,
  asRecord,
  checkScenarioInputs,
  checkScenarioName,
  isToolSlug,
  type ScenarioInputs,
} from "@/lib/app/tool-scenario-rules";

/**
 * Saved calculator scenarios: list, save, rename and delete, for the "Save
 * scenario" control on the six /tools calculators.
 *
 * The website's Server Actions (src/app/actions/tool-scenarios.ts) are the
 * only door today; an /api/app route would call these same functions. The
 * pure checks (slugs, names, inputs, the cap's number) are in
 * ./tool-scenario-rules.ts, which the calculators share.
 *
 * Every read and write goes through the caller's own client, so RLS keeps it
 * to their rows (supabase/migrations/20261201130000_tool_scenarios.sql). The
 * user_id filters below say the same thing again.
 */

/** One saved scenario, as a calculator lists and loads it. */
export type ToolScenario = {
  id: string;
  name: string;
  inputs: ScenarioInputs;
  createdAt: string | null;
  updatedAt: string | null;
};

type Clients = Pick<AppClients, "supabase">;

type Row = {
  id: string;
  name: string;
  inputs: unknown;
  created_at: string | null;
  updated_at: string | null;
};

const COLUMNS = "id, name, inputs, created_at, updated_at";

/** Saves and renames, per account. Far past honest use. */
const WRITE_MAX = 120;
const WRITE_WINDOW = 3600;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// a row as the calculators see it
function toScenario(row: Row): ToolScenario {
  return {
    id: row.id,
    name: row.name,
    inputs: (asRecord(row.inputs) ?? {}) as ScenarioInputs,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

// the database's own refusals, in the calculators' words
function writeFailure(error: { code?: string; message?: string }, fallback: string) {
  if (error.message?.includes("tool_scenarios_cap")) return fail("conflict", SCENARIO_SENTENCES.full);
  if (error.code === "23514") return fail("validation", SCENARIO_SENTENCES.tooBig);
  console.error("tool scenarios:", error.message);
  return fail("server", fallback);
}

/** The caller's saved scenarios for one calculator, newest first. */
export async function listToolScenarios(
  user: AppUser,
  { supabase }: Clients,
  input: { tool: unknown }
): Promise<Result<{ scenarios: ToolScenario[] }>> {
  if (!isToolSlug(input.tool)) return fail("validation", SCENARIO_SENTENCES.tool);
  const { data, error } = await supabase
    .from("tool_scenarios")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .eq("tool", input.tool)
    .order("created_at", { ascending: false })
    .limit(MAX_SCENARIOS_PER_TOOL);
  if (error) {
    console.error("listToolScenarios:", error.message);
    return fail("server", SCENARIO_SENTENCES.list);
  }
  return { ok: true, scenarios: ((data ?? []) as Row[]).map(toScenario) };
}

/** Saves a new scenario: up to 25 per calculator, then delete one first. */
export async function saveToolScenario(
  user: AppUser,
  { supabase }: Clients,
  input: { tool: unknown; name: unknown; inputs: unknown }
): Promise<Result<{ scenario: ToolScenario }>> {
  if (!isToolSlug(input.tool)) return fail("validation", SCENARIO_SENTENCES.tool);
  const name = checkScenarioName(input.name);
  if (!name.ok) return { ...fail("validation", name.error), field: "name" };
  const inputs = checkScenarioInputs(input.inputs);
  if (!inputs.ok) return fail("validation", inputs.error);

  if (!(await rateLimitKey("tool-scenario-write", WRITE_MAX, WRITE_WINDOW, user.id))) {
    return fail("rate_limited", SCENARIO_SENTENCES.rate, WRITE_WINDOW);
  }

  // The friendly early answer. The table's cap trigger is the real limit.
  const { count, error: countError } = await supabase
    .from("tool_scenarios")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("tool", input.tool);
  if (countError) return writeFailure(countError, SCENARIO_SENTENCES.save);
  if ((count ?? 0) >= MAX_SCENARIOS_PER_TOOL) return fail("conflict", SCENARIO_SENTENCES.full);

  const { data, error } = await supabase
    .from("tool_scenarios")
    .insert({ user_id: user.id, tool: input.tool, name: name.value, inputs: inputs.value })
    .select(COLUMNS)
    .single();
  if (error || !data) return writeFailure(error ?? {}, SCENARIO_SENTENCES.save);
  return { ok: true, scenario: toScenario(data as Row) };
}

/** Renames one of the caller's scenarios. */
export async function renameToolScenario(
  user: AppUser,
  { supabase }: Clients,
  input: { id: unknown; name: unknown }
): Promise<Result<{ scenario: ToolScenario }>> {
  if (typeof input.id !== "string" || !UUID_RE.test(input.id)) {
    return fail("not_found", SCENARIO_SENTENCES.notFound);
  }
  const name = checkScenarioName(input.name);
  if (!name.ok) return { ...fail("validation", name.error), field: "name" };

  if (!(await rateLimitKey("tool-scenario-write", WRITE_MAX, WRITE_WINDOW, user.id))) {
    return fail("rate_limited", SCENARIO_SENTENCES.rate, WRITE_WINDOW);
  }

  const { data, error } = await supabase
    .from("tool_scenarios")
    .update({ name: name.value })
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) return writeFailure(error, SCENARIO_SENTENCES.rename);
  if (!data) return fail("not_found", SCENARIO_SENTENCES.notFound);
  return { ok: true, scenario: toScenario(data as Row) };
}

/** Deletes one of the caller's scenarios. Already gone counts as done. */
export async function deleteToolScenario(
  user: AppUser,
  { supabase }: Clients,
  input: { id: unknown }
): Promise<Result> {
  if (typeof input.id !== "string" || !UUID_RE.test(input.id)) {
    return fail("not_found", SCENARIO_SENTENCES.notFound);
  }
  const { error } = await supabase
    .from("tool_scenarios")
    .delete()
    .eq("id", input.id)
    .eq("user_id", user.id);
  if (error) {
    console.error("deleteToolScenario:", error.message);
    return fail("server", SCENARIO_SENTENCES.remove);
  }
  return { ok: true };
}
