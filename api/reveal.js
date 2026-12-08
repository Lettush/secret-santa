import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = String(req.query.token || "").trim();
  if (!token) {
    return res.status(400).json({ error: "Missing token" });
  }

  const { data: assignment, error } = await supabase
    .from("assignments")
    .select("giver_id, receiver_id")
    .eq("token", token)
    .single();

  if (error || !assignment) {
    return res.status(404).json({ error: "Invalid or expired reveal link" });
  }

  const { data: people, error: peopleError } = await supabase
    .from("participants")
    .select("id, name, budget, wish")
    .in("id", [assignment.giver_id, assignment.receiver_id]);

  if (peopleError || !people) {
    return res.status(500).json({ error: "Could not load match details" });
  }

  const giver = people.find((p) => p.id === assignment.giver_id);
  const receiver = people.find((p) => p.id === assignment.receiver_id);

  if (!giver || !receiver) {
    return res.status(404).json({ error: "Participant not found" });
  }

  return res.status(200).json({
    giver: giver.name,
    receiver: receiver.name,
    budget: receiver.budget || "",
    wish: receiver.wish || ""
  });
}