import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { authorized, booking } from "../lib/validation";
import { day } from "../lib/catalog";
const request = {
  id: crypto.randomUUID(),
  customer_name: "A Test",
  email: "Test@example.com",
  address: "1 Test St, Boston MA",
  phone: "(617) 555-0100",
  vehicle: "sedan",
  service: "standard",
  preferred_date: day(1),
  status: "completed",
  estimated_price: 1,
};
test("server prices every combination and discards privileged fields", () => {
  for (const [vehicle, extra] of Object.entries({
    sedan: 0,
    suv: 35,
    truck: 55,
  }))
    for (const [service, price] of Object.entries({
      standard: 125,
      seal: 175,
      full: 349,
    })) {
      const row = booking.parse({ ...request, vehicle, service });
      assert.equal(row.estimated_price, price + extra);
      assert.equal(row.email, "test@example.com");
      assert.ok(!("status" in row));
    }
});
test("rejects invalid dates, contact details and packages", () => {
  for (const change of [
    { preferred_date: day(-1) },
    { preferred_date: day(181) },
    { preferred_date: "2030-02-30" },
    { phone: "111" },
    { email: "invalid" },
    { service: "constructor" },
    { vehicle: "unknown" },
    { address: " " },
  ])
    assert.ok(!booking.safeParse({ ...request, ...change }).success);
  assert.equal(day(0, new Date("2026-02-01T04:30:00Z")), "2026-01-31");
  assert.ok(!authorized({ app_metadata: { role: "user" } }));
  assert.ok(authorized({ app_metadata: { role: "owner" } }));
});
test("Postgres RLS, customer synchronization, atomic retries, price checks and owner edits", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      `create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims',true)::jsonb$$;` +
        readFileSync("supabase/schema.sql", "utf8"),
    );
    await pg.exec("set role anon");
    const row = booking.parse(request);
    const insert = (data: typeof row) =>
      pg.query(
        "insert into public.bookings (" +
          Object.keys(data).join(",") +
          ") values (" +
          Object.keys(data)
            .map((_, i) => "$" + (i + 1))
            .join(",") +
          ")",
        Object.values(data),
      );
    await insert(row);
    await assert.rejects(insert(row), /duplicate/);
    await assert.rejects(
      insert({ ...row, id: crypto.randomUUID() }),
      /duplicate/,
    );
    await assert.rejects(
      insert({
        ...row,
        id: crypto.randomUUID(),
        preferred_date: day(2),
        estimated_price: 1,
      }),
      /check constraint/,
    );
    await assert.rejects(
      pg.query("select * from bookings"),
      /permission denied/,
    );
    await assert.rejects(
      pg.query("select * from customers"),
      /permission denied/,
    );
    await pg.exec(
      `reset role;set role authenticated;set request.jwt.claims='{"user_metadata":{"role":"owner"}}'`,
    );
    assert.equal((await pg.query("select * from bookings")).rows.length, 0);
    assert.equal((await pg.query("select * from customers")).rows.length, 0);
    assert.equal(
      (await pg.query("update bookings set status='completed'")).affectedRows,
      0,
    );
    await pg.exec(`set request.jwt.claims='{"app_metadata":{"role":"owner"}}'`);
    assert.deepEqual(
      (
        await pg.query(
          "select booking_count from customers c join bookings b on b.customer_id=c.id",
        )
      ).rows,
      [{ booking_count: 1 }],
    );
    assert.equal(
      (await pg.query("update bookings set status='confirmed',notes='10am'"))
        .affectedRows,
      1,
    );
    await pg.exec(
      "update bookings set start_time='10:00', paid=true,final_price=125;reset role;set role anon",
    );
    await insert({
      ...row,
      email: "other@example.com",
      id: crypto.randomUUID(),
    });
    await pg.exec("reset role;set role authenticated");
    await assert.rejects(
      pg.query(
        "update bookings set start_time='11:00',status='confirmed' where status='pending'",
      ),
      /apex_schedule_overlap/,
    );
    await assert.rejects(
      pg.query("update bookings set email='wrong@example.com'"),
      /permission denied/,
    );
  } finally {
    await pg.close();
  }
});
