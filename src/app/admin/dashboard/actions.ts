"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabaseServer";

type UpdateResult = {
  ok: boolean;
  error?: string;
};

export async function updateApplicationSize(
  applicationId: string | number,
  size: string
): Promise<UpdateResult> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("applications")
      .update({ assigned_size: size })
      .eq("id", applicationId);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/admin/dashboard");
    return { ok: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo actualizar la medida.";
    return { ok: false, error: message };
  }
}
