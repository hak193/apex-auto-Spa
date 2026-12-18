import Link from "next/link";
import Brand from "../Brand";
import { database, owner } from "../../lib/db";
import {
  day,
  packages,
  statuses,
  vehicles,
  type Vehicle,
  type Service,
} from "../../lib/catalog";
import { login, logout, update } from "./actions";
export const metadata = {
  title: "Apex OS | Operations",
  robots: { index: false, follow: false },
};
const messages: Record<string, string> = {
  time: "Choose a start time to confirm the appointment.",
  config: "Configure Supabase to sign in.",
  denied: "Owner sign-in required. Check your credentials and access.",
  invalid: "Check your date and notes. Reschedule within the next 180 days.",
  conflict:
    "Could not save. Refresh and check for edits, duplicate requests or overlapping times.",
  saved: "Booking updated.",
};
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const db = await owner();
  const args = await searchParams;
  const msg = Object.hasOwn(messages, args.message)
    ? messages[args.message]
    : null;
  if (!db)
    return (
      <>
        <header>
          <div className="bar wrap">
            <Brand />
          </div>
        </header>
        <main className="wrap space login">
          <form action={login} className="panel stack">
            <div className="eyebrow">Apex OS</div>
            <h2>Owner sign in</h2>
            {(args.message === "denied" || !database()) && (
              <p role="alert">{msg || messages.config}</p>
            )}
            <label>
              Email
              <input
                type="email"
                required
                name="email"
                autoComplete="username"
              />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
              />
            </label>
            <button className="btn">Sign in</button>
            <Link href="/">Return to website</Link>
          </form>
        </main>
      </>
    );
  const page = Math.max(1, Math.min(100000, Number.parseInt(args.page) || 1));
  const customers = args.view === "customers";
  const search = String(args.q || "")
    .replace(/[^\p{L}\p{N} @.+-]/gu, "")
    .slice(0, 100);
  const status = statuses.find((s) => s === args.status);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(args.date) ? args.date : "";
  const id = /^[a-f0-9-]{36}$/.test(args.customer) ? args.customer : "";
  const table = customers ? "customers" : "bookings";
  let query = db.from(table).select("*", { count: "exact" });
  if (search)
    query = query.or(
      (customers ? "full_name" : "customer_name") +
        ".ilike.*" +
        search +
        "*,email.ilike.*" +
        search +
        "*,phone.ilike.*" +
        search +
        "*",
    );
  if (!customers) {
    if (status) query = query.eq("status", status);
    if (date) query = query.eq("preferred_date", date).order("start_time");
    if (id) query = query.eq("customer_id", id);
    query = query.order("preferred_date", { ascending: !!status });
  }
  const [{ data, count, error }, ...counts] = await Promise.all([
    query
      .order("created_at", { ascending: false })
      .order("id")
      .range((page - 1) * 20, page * 20 - 1),
    ...statuses.map((s) =>
      db
        .from("bookings")
        .select("id", { head: true, count: "exact" })
        .eq("status", s),
    ),
  ]);
  const link = (n: number) =>
    "/owner?" +
    new URLSearchParams({
      view: customers ? "customers" : "bookings",
      q: search,
      status: status || "",
      date,
      customer: id,
      page: String(n),
    });
  return (
    <>
      <header>
        <div className="wrap bar">
          <Brand />
          <form action={logout}>
            <button className="btn">Sign out</button>
          </form>
        </div>
      </header>
      <main className="wrap space stack">
        <div className="eyebrow">Apex OS</div>
        <h2>Operations</h2>
        <div className="metrics">
          {statuses.map((s, i) => (
            <a key={s} href={"?status=" + s} className="panel">
              {s}
              <h3>{counts[i].count ?? "–"}</h3>
            </a>
          ))}
        </div>
        <div className="row tabs">
          <a href="/owner">All bookings</a>
          <a href={"?date=" + day()}>Today</a>
          <a href="?view=customers">Customers</a>
        </div>
        <h3>
          {customers
            ? "Customer directory"
            : id
              ? "Customer history"
              : "Service schedule"}{" "}
          · {count ?? "–"}
        </h3>
        <form className="row filters">
          <input
            type="hidden"
            name="view"
            value={customers ? "customers" : "bookings"}
          />
          <input type="hidden" name="customer" value={id} />
          <input
            name="q"
            defaultValue={search}
            aria-label="Search"
            placeholder="Name, email or phone"
          />
          {!customers && (
            <>
              <select name="status" aria-label="Status" defaultValue={status}>
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Filter date"
                name="date"
                defaultValue={date}
              />
            </>
          )}
          <button className="btn">Filter</button>
        </form>
        {msg && <p role="status">{msg}</p>}
        {error ? (
          <p role="alert">Records unavailable. Refresh or sign in again.</p>
        ) : !data?.length ? (
          <p>No matching records.</p>
        ) : (
          data.map((r) => (
            <article className="panel record" key={r.id}>
              <div className="row">
                <h3>{r.full_name || r.customer_name}</h3>
                <b>{customers ? r.booking_count + " requests" : r.status}</b>
              </div>
              <p>
                <a href={"tel:" + r.phone}>{r.phone}</a> ·{" "}
                <a href={"mailto:" + r.email}>{r.email}</a>
              </p>
              {customers ? (
                <a href={"?customer=" + r.id}>View history →</a>
              ) : (
                <>
                  <p>
                    {r.preferred_date} {r.start_time?.slice(0, 5)} ·{" "}
                    {packages[r.service as Service]?.name} ·{" "}
                    {vehicles[r.vehicle as Vehicle]} · $
                    {r.final_price ?? r.estimated_price} ·{" "}
                    {r.paid ? "Paid offline" : "Unpaid"}
                  </p>
                  <p>{r.address}</p>
                  <small>Ref {r.id}</small>
                  <p style={{ whiteSpace: "pre-wrap" }}>{r.notes}</p>
                  <details>
                    <summary>Manage booking ＋</summary>
                    <form action={update} className="fields">
                      {Object.entries({
                        id: r.id,
                        original: r.preferred_date,
                        previous: r.status,
                        revision: r.revision ?? 0,
                      }).map(([name, value]) => (
                        <input
                          key={name}
                          type="hidden"
                          name={name}
                          value={value}
                        />
                      ))}
                      <label>
                        Status
                        <select name="status" defaultValue={r.status}>
                          {statuses.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Service date
                        <input
                          type="date"
                          name="preferred_date"
                          defaultValue={r.preferred_date}
                          required
                        />
                      </label>
                      <label>
                        Start time (Boston)
                        <input
                          type="time"
                          name="start_time"
                          defaultValue={r.start_time?.slice(0, 5) ?? ""}
                        />
                      </label>
                      <label>
                        Agreed price ($)
                        <input
                          type="number"
                          name="final_price"
                          min="0"
                          max="99999"
                          required
                          defaultValue={r.final_price ?? r.estimated_price}
                        />
                      </label>
                      <label>
                        Payment recorded
                        <select
                          defaultValue={r.paid ? "yes" : "no"}
                          name="paid"
                        >
                          <option value="no">Unpaid</option>
                          <option value="yes">Paid offline</option>
                        </select>
                      </label>
                      <label className="wide">
                        Internal notes
                        <textarea
                          rows={3}
                          name="notes"
                          maxLength={1000}
                          defaultValue={r.notes}
                        />
                      </label>
                      <button className="btn">Save changes</button>
                    </form>
                  </details>
                </>
              )}
            </article>
          ))
        )}
        <div className="row">
          {page > 1 && <a href={link(page - 1)}>← Previous</a>}
          {page * 20 < (count || 0) && <a href={link(page + 1)}>Next →</a>}
        </div>
      </main>
    </>
  );
}
