"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  deleteToolScenario,
  renameToolScenario,
  saveToolScenario,
  type ToolScenario,
} from "@/lib/app/tool-scenarios";
import { SCENARIO_SENTENCES } from "@/lib/app/tool-scenario-rules";

/**
 * The website's door onto saved calculator scenarios (the "Save scenario"
 * control on /tools). The pages read the list themselves (getToolScenarios in
 * src/lib/queries.ts). Every rule lives in src/lib/app/tool-scenarios.ts and
 * src/lib/app/tool-scenario-rules.ts. A "use server" function is a public
 * endpoint, so each one reads the verified session itself and passes the
 * cookie client on, which RLS limits to the caller's own rows.
 *
 * Each successful change revalidates the calculator pages, so Back to one of
 * them shows the list as it is now rather than the copy the router kept.
 */

export type ScenarioResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

/** The cookie session's verified user and their client, or null. */
async function sessionUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { user, supabase } : null;
}

/** Marks every calculator page stale after a change to its list. */
function refreshCalculators(): void {
  revalidatePath("/tools", "layout");
}

export async function saveToolScenarioAction(
  tool: string,
  name: string,
  inputs: unknown
): Promise<ScenarioResult<{ scenario: ToolScenario }>> {
  const session = await sessionUser();
  if (!session) return { ok: false, error: SCENARIO_SENTENCES.signedOut };
  const r = await saveToolScenario(session.user, session, { tool, name, inputs });
  if (!r.ok) return { ok: false, error: r.error };
  refreshCalculators();
  return { ok: true, scenario: r.scenario };
}

export async function renameToolScenarioAction(
  id: string,
  name: string
): Promise<ScenarioResult<{ scenario: ToolScenario }>> {
  const session = await sessionUser();
  if (!session) return { ok: false, error: SCENARIO_SENTENCES.signedOut };
  const r = await renameToolScenario(session.user, session, { id, name });
  if (!r.ok) return { ok: false, error: r.error };
  refreshCalculators();
  return { ok: true, scenario: r.scenario };
}

export async function deleteToolScenarioAction(id: string): Promise<ScenarioResult> {
  const session = await sessionUser();
  if (!session) return { ok: false, error: SCENARIO_SENTENCES.signedOut };
  const r = await deleteToolScenario(session.user, session, { id });
  if (!r.ok) return { ok: false, error: r.error };
  refreshCalculators();
  return { ok: true };
}
