import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { studentClasses } from "../src/lib/classes";

test("a student's class lists a private project's title only when its owner runs the class", async (t) => {
  const env = { NEXT_PUBLIC_SUPABASE_URL: "https://review.invalid", SUPABASE_SERVICE_ROLE_KEY: "test-only-key" };
  for (const [name, value] of Object.entries(env)) {
    const before = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (before === undefined) delete process.env[name];
      else process.env[name] = before;
    });
  }
  // Two classes hold the same private project; only the first belongs to its owner.
  const tables: Record<string, unknown[]> = {
    class_members: [{ class_id: "own" }, { class_id: "other" }],
    classes: [{ id: "own", name: "Own", owner_id: "owner" }, { id: "other", name: "Other", owner_id: "attacker" }],
    class_projects: [
      { class_id: "own", project_id: "gen-private" },
      { class_id: "other", project_id: "gen-private" },
      { class_id: "other", project_id: "harbour-clinic" },
    ],
    generated_projects: [{ id: "gen-private", title: "Private title", owner_id: "owner" }],
  };
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    return Response.json(tables[url.pathname.split("/").at(-1)!]);
  });

  const classes = await studentClasses(createClient(env.NEXT_PUBLIC_SUPABASE_URL, "anon"), "student");
  assert.deepEqual(classes[0].projects, [{ id: "gen-private", title: "Private title" }]);
  assert.deepEqual(classes[1].projects.map((project) => project.id), ["harbour-clinic"]);
});
