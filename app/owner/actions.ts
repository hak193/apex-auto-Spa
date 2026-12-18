"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { database, owner } from "../../lib/db";
import { authorized, dateSchema } from "../../lib/validation";
import { statuses } from "../../lib/catalog";
export async function login(form: FormData) {
  const db = database();
  if (!db) redirect("/owner?message=config");
  const { data, error } = await db.auth.signInWithPassword({
    email: String(form.get("email")).trim(),
    password: String(form.get("password")),
  });
  if (error || !data.session || !authorized(data.user))
    redirect("/owner?message=denied");
  const jar = await cookies();
  jar.set("apex-access", data.session.access_token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/owner",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.min(data.session.expires_in, 3600),
  });
  redirect("/owner");
}
export async function logout() {
  (await cookies()).delete({ name: "apex-access", path: "/owner" });
  redirect("/owner");
}
export async function update(form: FormData) {
  const db = await owner();
  if (!db) redirect("/owner?message=denied");
  const fields = z
    .object({
      id: z.uuid(),
      status: z.enum(statuses),
      notes: z.string().trim().max(1000),
      preferred_date: z.iso.date(),
      original: z.iso.date(),
      previous: z.enum(statuses),
      revision: z.coerce.number().int().nonnegative(),
      start_time: z.union([z.literal(""), z.iso.time()]),
      paid: z.enum(["yes", "no"]),
      final_price: z.coerce.number().int().min(0).max(99999),
    })
    .safeParse(Object.fromEntries(form));
  if (!fields.success) redirect("/owner?message=invalid");
  const {
    id,
    status,
    notes,
    preferred_date,
    original,
    previous,
    revision,
    start_time,
    paid,
    final_price,
  } = fields.data;
  if (status === "confirmed" && !start_time) redirect("/owner?message=time");
  if (
    original !== preferred_date &&
    !dateSchema.safeParse(preferred_date).success
  )
    redirect("/owner?message=invalid");
  const { data, error } = await db
    .from("bookings")
    .update({
      status,
      notes,
      preferred_date,
      start_time: start_time || null,
      paid: paid === "yes",
      final_price,
      revision: revision + 1,
    })
    .eq("id", id)
    .eq("preferred_date", original)
    .eq("status", previous)
    .eq("revision", revision)
    .select("id")
    .single();
  redirect("/owner?message=" + (error || !data ? "conflict" : "saved"));
}
