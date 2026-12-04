"use strict";

window.createMealPlanStorage = function () {
  const { url, publishableKey } = window.mealPlanSupabase;
  if (!url || !publishableKey) return null;

  let connection;

  async function connect() {
    const { createClient } = await import(
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm"
    );
    const client = createClient(url, publishableKey);
    let { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    if (!session) {
      const signIn = async () => {
        const existing = await client.auth.getSession();
        if (existing.error || existing.data.session) return existing;
        return client.auth.signInAnonymously();
      };
      const result = navigator.locks
        ? await navigator.locks.request(`meal-plan-auth:${url}`, signIn)
        : await signIn();
      session = result.data.session;
      error = result.error;
      if (error || !session) throw error ?? new Error("Supabase session unavailable");
    }
    return { client, userId: session.user.id };
  }

  async function table(weekStart) {
    connection ??= connect().catch(error => {
      connection = null;
      throw error;
    });
    const { client, userId } = await connection;
    return {
      rows: client.from("home_meal_plans"),
      match: { user_id: userId, week_start: weekStart }
    };
  }

  async function load(weekStart, meals) {
    const { rows, match } = await table(weekStart);
    const existing = await rows.select("meals,revision").match(match).maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data) return existing.data;

    const { error } = await rows.upsert({ ...match, meals }, {
      onConflict: "user_id,week_start",
      ignoreDuplicates: true
    });
    if (error) throw error;
    const result = await rows.select("meals,revision").match(match).single();
    if (result.error) throw result.error;
    return result.data;
  }

  async function save(weekStart, revision, meals) {
    const { rows, match } = await table(weekStart);
    const { error, data } = await rows.update({ meals, revision: revision + 1 })
      .match({ ...match, revision })
      .select("revision")
      .maybeSingle();
    if (error) throw error;
    return data?.revision ?? null;
  }

  return { load, save };
};
