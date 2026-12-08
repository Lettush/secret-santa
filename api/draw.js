import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { data: people, error } = await supabase
    .from("participants")
    .select("id, name")
    .order("created_at", { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  if (!people || people.length < 3) {
    return res.status(400).json({ error: "At least 3 participants are required" });
  }

  let receivers = [...people];
  let valid = false;
  let attempts = 0;

  while (!valid && attempts < 100) {
    for (let i = receivers.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [receivers[i], receivers[j]] = [receivers[j], receivers[i]];
    }
    valid = people.every((giver, i) => giver.id !== receivers[i].id);
    attempts++;
  }

  if (!valid) {
    return res.status(500).json({ error: "Could not generate a valid draw" });
  }

  await supabase.from("assignments").delete().neq("token", "");

  const rows = people.map((giver, i) => ({
    token: crypto.randomBytes(16).toString("hex"),
    giver_id: giver.id,
    receiver_id: receivers[i].id
  }));

  const { error: insertError } = await supabase.from("assignments").insert(rows);
  if (insertError) return res.status(500).json({ error: insertError.message });

  const origin = req.headers.origin || `https://${req.headers.host}`;
  const links = people.map((giver, i) => ({
    giverName: giver.name,
    token: rows[i].token,
    url: `${origin}/?token=${rows[i].token}`
  }));

  return res.status(200).json({ links });
}