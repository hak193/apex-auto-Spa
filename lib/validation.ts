import { z } from "zod";
import { day, estimate, servicePrices, vehicleAdjustments } from "./catalog";
export const dateSchema = z.iso
  .date()
  .refine((d) => d >= day() && d <= day(180));
export const booking = z
  .object({
    id: z.uuidv4(),
    customer_name: z.string().trim().min(2).max(120),
    phone: z
      .string()
      .trim()
      .max(40)
      .regex(/^[+()0-9 .-]+$/)
      .refine((p) => /^1?\d{10}$/.test(p.replace(/\D/g, ""))),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    address: z.string().trim().min(8).max(300),
    preferred_date: dateSchema,
    service: z.enum(
      Object.keys(servicePrices) as (keyof typeof servicePrices)[],
    ),
    vehicle: z.enum(
      Object.keys(vehicleAdjustments) as (keyof typeof vehicleAdjustments)[],
    ),
  })
  .transform((data) => ({
    ...data,
    estimated_price: estimate(data.service, data.vehicle),
  }));
export function authorized(
  user?: { app_metadata?: Record<string, unknown> } | null,
) {
  return user?.app_metadata?.role === "owner";
}
