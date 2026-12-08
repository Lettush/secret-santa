import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);

export default async function handler(req, res) {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    return res.status(500).json({ error: "Missing Supabase environment variables" });
  }

  if (req.method === "GET") {
    const { data, error } = await supabase
      .from("participants")
      .select("id, name, budget, wish, created_at")
      .order("created_at", { ascending: true });

    if (error) return res.status(500).json({ error: error.message });

    const safeList = (data || []).map((p) => ({
      id: p.id,
      name: p.name,
      budget: p.budget || "",
      hasWish: Boolean(p.wish && p.wish.trim())
    }));

    return res.status(200).json({ participants: safeList });
  }

  if (req.method === "POST") {
    const { name, budget = "", wish = "" } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "Name is required" });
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

    if (error) return res.status(500).json({ error: error.message });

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
    const id = req.query.id || (req.body && req.body.id);
    if (!id) return res.status(400).json({ error: "Participant id is required" });

    const { error } = await supabase.from("participants").delete().eq("id", id);
    if (error) return res.status(500).json({ error: error.message });

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: "Method not allowed" });
}