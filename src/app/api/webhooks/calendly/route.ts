import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  calendlyWebhookSchema,
  getSafeErrorMessage,
} from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const payload = calendlyWebhookSchema.safeParse(body);

    if (!payload.success) {
      return NextResponse.json({ ok: true });
    }

    const { event, payload: calendlyPayload } = payload.data;
    const inviteeEmail = calendlyPayload.email;
    const scheduledAt = calendlyPayload.scheduled_start_time;

    if (!inviteeEmail) {
      return NextResponse.json({ ok: true });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: application } = await supabaseAdmin
      .from("applications")
      .select("id, email")
      .eq("email", inviteeEmail)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!application) {
      return NextResponse.json({ ok: true });
    }

    if (event === "invitee.created") {
      if (!scheduledAt) {
        return NextResponse.json({ ok: true });
      }

      await supabaseAdmin
        .from("reservations")
        .update({
          status: "scheduled",
          scheduled_at: new Date(scheduledAt).toISOString(),
          used_at: new Date().toISOString(),
        })
        .eq("application_id", application.id)
        .eq("status", "paid");
    } else if (event === "invitee.canceled") {
      await supabaseAdmin
        .from("reservations")
        .update({
          status: "paid",
          scheduled_at: null,
          used_at: null,
        })
        .eq("application_id", application.id)
        .eq("status", "scheduled");
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = getSafeErrorMessage(
      error,
      "No se pudo procesar el webhook."
    );
    return NextResponse.json({ ok: true, error: message });
  }
}
