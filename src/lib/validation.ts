import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .min(1, "Email es requerido.")
  .email("Email invalido.")
  .transform((value) => value.toLowerCase());

const bookingCodeSchema = z
  .string()
  .trim()
  .min(1, "booking_code es requerido.")
  .regex(/^[A-Za-z0-9]{6}$/, "booking_code debe tener 6 caracteres alfanumericos.")
  .transform((value) => value.toUpperCase());

const nonEmptyString = (label: string) =>
  z.string().trim().min(1, `${label} es requerido.`);

const optionalNonEmpty = z
  .string()
  .trim()
  .min(1, "Campo no puede estar vacio.")
  .optional();
const optionalStringAllowEmpty = z.string().optional().or(z.literal(""));
const nonEmptyArrayItem = z
  .string()
  .trim()
  .min(1, "Campo no puede estar vacio.");

export const checkoutPayloadSchema = z.object({
  email: emailSchema,
  booking_code: bookingCodeSchema,
});

export const myTattooLookupSchema = z.object({
  email: emailSchema,
  booking_code: bookingCodeSchema,
});

export const recoverPayloadSchema = z.object({
  email: emailSchema,
});

export const approvePayloadSchema = z.object({
  applicationId: z.string().trim().min(1, "applicationId es requerido."),
  size: z
    .string()
    .trim()
    .min(1, "Debes asignar una medida tecnica antes de aprobar"),
  total_price: z.preprocess(
    (value) => Number(value),
    z
      .number()
      .int()
      .positive("Debes asignar un precio total antes de aprobar")
  ),
});

export const resendApprovalPayloadSchema = z.object({
  applicationId: z.string().trim().min(1, "applicationId es requerido."),
});

export const requestInfoPayloadSchema = z.object({
  applicationId: z.string().trim().min(1, "applicationId es requerido."),
  info_request_note: z
    .string()
    .trim()
    .min(1, "Debes agregar una nota para solicitar informacion."),
});

export const confirmBookingPayloadSchema = z.object({
  email: emailSchema,
  booking_code: bookingCodeSchema,
  calendly_event_uri: optionalNonEmpty,
  calendly_invitee_uri: optionalNonEmpty,
});

export const sendPayloadSchema = z
  .object({
    type: z
      .enum([
        "application_received",
        "application_approved",
        "application_needs_info",
        "payment_confirmed",
        "booking_code_recovery",
      ])
      .default("application_received"),
    client_name: optionalNonEmpty,
    email: emailSchema,
    instagram_handle: optionalStringAllowEmpty,
    phone_country: optionalNonEmpty,
    phone_number: optionalNonEmpty,
    tattoo_concept: optionalNonEmpty,
    body_zone: optionalNonEmpty,
    body_zone_details: optionalStringAllowEmpty,
    size_category: optionalNonEmpty,
    tattoo_style: optionalNonEmpty,
    availability_note: optionalNonEmpty,
    chosen_package: optionalNonEmpty,
    reference_images: z.array(nonEmptyArrayItem).optional(),
    booking_code: optionalNonEmpty,
    portal_link: optionalNonEmpty,
    total_price: z.number().int().positive().optional(),
    info_request_note: optionalNonEmpty,
  })
  .superRefine((data, ctx) => {
    if (data.type !== "application_received" && !data.booking_code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["booking_code"],
        message: "booking_code es requerido.",
      });
    }
    if (data.type === "application_approved" && !data.total_price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["total_price"],
        message: "total_price es requerido.",
      });
    }
    if (data.type === "application_needs_info" && !data.info_request_note) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["info_request_note"],
        message: "info_request_note es requerido.",
      });
    }
  });

export const checkoutVerifySchema = z.object({
  session_id: nonEmptyString("session_id"),
});

export const calendlyWebhookSchema = z.object({
  event: nonEmptyString("event"),
  payload: z.object({
    email: emailSchema,
    scheduled_start_time: z.string().trim().min(1).optional(),
  }),
});

export type CheckoutPayload = z.infer<typeof checkoutPayloadSchema>;
export type MyTattooLookupPayload = z.infer<typeof myTattooLookupSchema>;
export type RecoverPayload = z.infer<typeof recoverPayloadSchema>;
export type ApprovePayload = z.infer<typeof approvePayloadSchema>;
export type ResendApprovalPayload = z.infer<typeof resendApprovalPayloadSchema>;
export type RequestInfoPayload = z.infer<typeof requestInfoPayloadSchema>;
export type ConfirmBookingPayload = z.infer<typeof confirmBookingPayloadSchema>;
export type SendPayload = z.infer<typeof sendPayloadSchema>;
export type CheckoutVerifyPayload = z.infer<typeof checkoutVerifySchema>;
export type CalendlyWebhookPayload = z.infer<typeof calendlyWebhookSchema>;

export const getZodErrorMessage = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Datos invalidos.";

export const getSafeErrorMessage = (error: unknown, fallback: string) => {
  if (process.env.NODE_ENV === "production") {
    return fallback;
  }
  return error instanceof Error ? error.message : fallback;
};
