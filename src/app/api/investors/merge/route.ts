import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const body = await request.json();
    const { primary_id, duplicate_ids } = body;

    if (!primary_id || !duplicate_ids || !Array.isArray(duplicate_ids) || duplicate_ids.length === 0) {
      return NextResponse.json({ error: "primary_id and duplicate_ids[] are required" }, { status: 400 });
    }

    const primary = db.prepare("SELECT * FROM investors WHERE id = ?").get(primary_id) as any;
    if (!primary) {
      return NextResponse.json({ error: "Primary investor not found" }, { status: 404 });
    }

    const transaction = db.transaction(() => {
      for (const dupId of duplicate_ids) {
        if (dupId === primary_id) continue;

        const duplicate = db.prepare("SELECT * FROM investors WHERE id = ?").get(dupId) as any;
        if (!duplicate) continue;

        // Step a: Transfer property_investors records, combining on conflict
        const primaryRelations = db.prepare(
          "SELECT property_id FROM property_investors WHERE investor_id = ?"
        ).all(primary_id) as any[];
        const primaryPropertyIds = new Set(primaryRelations.map((r: any) => r.property_id));

        const dupRelations = db.prepare(
          "SELECT * FROM property_investors WHERE investor_id = ?"
        ).all(dupId) as any[];

        for (const rel of dupRelations) {
          if (primaryPropertyIds.has(rel.property_id)) {
            // Combine ownership_percentage and investment_amount
            db.prepare(`
              UPDATE property_investors SET
                ownership_percentage = ownership_percentage + ?,
                investment_amount = COALESCE(investment_amount, 0) + ?
              WHERE investor_id = ? AND property_id = ?
            `).run(
              rel.ownership_percentage || 0,
              rel.investment_amount || 0,
              primary_id,
              rel.property_id
            );
          } else {
            // Transfer the relationship to primary
            db.prepare(
              "UPDATE property_investors SET investor_id = ? WHERE investor_id = ? AND property_id = ?"
            ).run(primary_id, dupId, rel.property_id);
          }
        }

        // Step b: Update all financial_transactions to point to primary_id
        db.prepare(
          "UPDATE financial_transactions SET investor_id = ? WHERE investor_id = ?"
        ).run(primary_id, dupId);

        // Step c: Combine notes from duplicate into primary
        if (duplicate.notes) {
          const existingNotes = primary.notes || "";
          const combinedNotes = existingNotes
            ? `${existingNotes}\n\n--- Merged from ${duplicate.name} ---\n${duplicate.notes}`
            : duplicate.notes;
          db.prepare("UPDATE investors SET notes = ?, updated_at = datetime('now') WHERE id = ?")
            .run(combinedNotes, primary_id);
          primary.notes = combinedNotes;
        }

        // Step d: Fill missing fields from duplicate
        const fillFields = ["email", "phone", "company"] as const;
        for (const field of fillFields) {
          if (!primary[field] && duplicate[field]) {
            db.prepare(`UPDATE investors SET ${field} = ?, updated_at = datetime('now') WHERE id = ?`)
              .run(duplicate[field], primary_id);
            primary[field] = duplicate[field];
          }
        }

        // Step e: Delete the duplicate investor
        db.prepare("DELETE FROM property_investors WHERE investor_id = ?").run(dupId);
        db.prepare("DELETE FROM investors WHERE id = ?").run(dupId);
      }
    });

    transaction();

    const updated = db.prepare("SELECT * FROM investors WHERE id = ?").get(primary_id);
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
