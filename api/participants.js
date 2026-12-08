import { createClient } from "@supabase/supabase-js";

function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variables.");
  }
  return createClient(url, key);
}

export default async function handler(req, res) {
  try {
    const supabase = getSupabaseClient();

    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("participants")
        .select("id, name, budget, wish, created_at")
        .order("created_at", { ascending: true });

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      const safeList = (data || []).map((p) => ({
        id: p.id,
        name: p.name,
        budget: p.budget || "",
        hasWish: Boolean(p.wish && p.wish.trim())
      }));

      return res.status(200).json({ participants: safeList });
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const { name, budget = "", wish = "" } = body;

      if (!name || !String(name).trim()) {
        return res.status(400).json({ error: "Name is required." });
      }

      const { data, error } = await supabase
        .from("participants")
        .insert({
          name: String(name).trim(),
          budget: String(budget).trim(),
          wish: String(wish).trim()
        })
        .select("id, name, budget, wish")
        .single();

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      return res.status(201).json({
        participant: {
          id: data.id,
          name: data.name,
          budget: data.budget || "",
          hasWish: Boolean(data.wish && data.wish.trim())
        }
      });
    }

    if (req.method === "DELETE") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const id = req.query.id || body.id;

      if (!id) {
        return res.status(400).json({ error: "Participant id is required." });
      }

      const { error } = await supabase.from("participants").delete().eq("id", id);
      if (error) {
        return res.status(500).json({ error: error.message });
      }

      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Method not allowed." });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Internal server error." });
  }
}