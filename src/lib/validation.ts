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

export const checkoutPayloadSchema = z.object({
  email: emailSchema,
  booking_code: bookingCodeSchema,
});

export const myTattooLookupSchema = z.object({
  email: emailSchema,
  booking_code: bookingCodeSchema,
});

export type CheckoutPayload = z.infer<typeof checkoutPayloadSchema>;
export type MyTattooLookupPayload = z.infer<typeof myTattooLookupSchema>;
