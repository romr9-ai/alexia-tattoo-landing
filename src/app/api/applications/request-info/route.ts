import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabaseServer";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  getSafeErrorMessage,
  getZodErrorMessage,
  requestInfoPayloadSchema,
} from "@/lib/validation";

const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

const sendEmail = async (
  payload: {
    type: "application_needs_info";
    client_name: string;
    email: string;
    info_request_note: string;
  },
  origin: string
) => {
  const sendUrl = new URL("/api/send", origin).toString();
  const response = await fetch(sendUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(
      "Request info email failed:",
      response.status,
      errorBody,
      "url:",
      sendUrl
    );
    throw new Error(`Error ${response.status} enviando correo: ${errorBody}`);
  }
};

export async function POST(request: Request) {
  try {
    if (!adminEmail) {
      return NextResponse.json(
        { ok: false, error: "ADMIN_EMAIL no esta configurado." },
        { status: 500 }
      );
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { ok: false, error: "Falta RESEND_API_KEY en el entorno." },
        { status: 500 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.email?.toLowerCase() !== adminEmail) {
      return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const payload = requestInfoPayloadSchema.safeParse(body);

    if (!payload.success) {
      return NextResponse.json(
        { ok: false, error: getZodErrorMessage(payload.error) },
        { status: 400 }
      );
    }

    const { applicationId, info_request_note } = payload.data;
    const supabaseAdmin = getSupabaseAdmin();

    let { data, error } = await supabaseAdmin
      .from("applications")
      .update({ status: "needs_info", info_request_note })
      .eq("id", applicationId)
      .in("status", ["pending", "needs_info"])
      .select("id, client_name, email, status");

    if (error) {
      const errorCode =
        "code" in error && typeof error.code === "string" ? error.code : null;
      const errorMessage =
        typeof error.message === "string" ? error.message : "";
      if (errorCode === "42703") {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Falta la columna info_request_note en la tabla applications. Agregala en Supabase.",
          },
          { status: 500 }
        );
      }
      if (
        errorCode === "22P02" ||
        errorMessage.includes("invalid input value for enum") ||
        errorMessage.includes("violates check constraint")
      ) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "El estado needs_info no esta permitido en la columna status. Actualiza el enum/constraint en Supabase.",
          },
          { status: 500 }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error: getSafeErrorMessage(error, "No se pudo actualizar la solicitud."),
        },
        { status: 500 }
      );
    }

    let updatedRow = Array.isArray(data) ? data[0] : data;

    if (!updatedRow) {
      const { data: existingApplication, error: lookupError } = await supabaseAdmin
        .from("applications")
        .select("id, status, client_name, email, info_request_note")
        .eq("id", applicationId)
        .maybeSingle();

      if (lookupError) {
        return NextResponse.json(
          {
            ok: false,
            error: getSafeErrorMessage(lookupError, "Solicitud no encontrada."),
          },
          { status: 500 }
        );
      }

      if (!existingApplication) {
        return NextResponse.json(
          { ok: false, error: "Solicitud no encontrada." },
          { status: 404 }
        );
      }

      return NextResponse.json(
        { ok: false, error: "Solicitud ya fue procesada." },
        { status: 409 }
      );
    }

    const clientEmail = updatedRow.email?.trim();
    if (!clientEmail) {
      return NextResponse.json(
        { ok: false, error: "Email del cliente no encontrado." },
        { status: 400 }
      );
    }

    const clientName = updatedRow.client_name?.trim() || "Hola";
    const origin = new URL(request.url).origin;

    try {
      await sendEmail(
        {
          type: "application_needs_info",
          client_name: clientName,
          email: clientEmail,
          info_request_note,
        },
        origin
      );
    } catch (error) {
      console.error("Request info email failed:", error);
      return NextResponse.json(
        {
          ok: false,
          error:
            "No se pudo enviar el correo. Intenta de nuevo o revisa Resend.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Request info failed:", message);
    return NextResponse.json(
      {
        ok: false,
        error: getSafeErrorMessage(error, "No se pudo solicitar informacion."),
      },
      { status: 500 }
    );
  }
}
