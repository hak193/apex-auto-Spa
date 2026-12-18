import { database } from "../../../lib/db";
import { booking } from "../../../lib/validation";
const fail = (error: string, status: number) =>
  Response.json({ error }, { status });
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return fail("Use the booking form.", 403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail("JSON required.", 415);
  const reader = req.body?.getReader();
  if (!reader) return fail("Missing request.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 8192) {
      await reader.cancel();
      return fail("Request too large.", 413);
    }
    chunks.push(value);
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return fail("Invalid JSON.", 400);
  }
  const result = booking.safeParse(payload);
  if (!result.success)
    return fail(
      "Check " +
        [
          ...new Set(
            result.error.issues.map((i) =>
              String(i.path[0] ?? "booking details").replaceAll("_", " "),
            ),
          ),
        ].join(", ") +
        ". Use a US phone number and a date within 180 days.",
      422,
    );
  const unavailable = () =>
    fail(
      "We couldn’t verify your request. Please retry with the same details.",
      503,
    );
  try {
    const db = database();
    if (!db)
      return fail(
        "Online booking is unavailable. Please try again later.",
        503,
      );
    const { error } = await db.from("bookings").insert(result.data);
    if (error?.code === "23505")
      return fail(
        "This request is already on file. Please wait for our team to follow up.",
        409,
      );
    if (error) return unavailable();
    return Response.json(
      {
        reference: result.data.id,
        estimatedPrice: result.data.estimated_price,
      },
      { status: 201 },
    );
  } catch {
    return unavailable();
  }
}
