"use client";
import { useState, useRef } from "react";
import {
  Check,
  Clock3,
  ArrowRight,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";
import {
  vehicles,
  packages,
  estimate,
  servicePrices,
  vehicleAdjustments,
  day,
  type Vehicle,
  type Service,
} from "../lib/catalog";
function Car({ kind }: { kind: Vehicle }) {
  const path = {
    sedan: "M7 36L10 26 26 22 Q40 10 52 10H67Q76 10 94 22L113 26 119 29 120 36",
    suv: "M7 36L9 16 16 8H69Q75 8 91 20L115 24 120 36",
    truck: "M6 36V19H47V7H77L92 19 116 22 120 36",
  }[kind];
  return (
    <svg
      className="car"
      aria-hidden
      viewBox="0 0 128 50"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinejoin="round"
    >
      <path d={path + "H111a11 11 0 0 0-22 0H39a11 11 0 0 0-22 0Z"} />
      <circle cx="28" cy="36" r="7" />
      <circle cx="100" cy="36" r="7" />
      <path
        strokeWidth="2"
        d={
          kind === "sedan"
            ? "M35 22L50 14H67L83 22ZM58 14V22"
            : kind === "suv"
              ? "M17 13H68L80 20H16ZM34 13V20M56 13V20"
              : "M53 12H74L82 20H53ZM65 12V20"
        }
      />
      <path d="M48 27h6m23 0h5m30 2h5" />
    </svg>
  );
}
export default function Quote() {
  const [vehicle, V] = useState<Vehicle>("sedan"),
    [service, S] = useState<Service>("standard"),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const [receipt, R] = useState<{
    reference: string;
    estimatedPrice: number;
    date: string;
  } | null>(null);
  const last = useRef({ body: "", id: "" });
  const price = estimate(service, vehicle);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const body = JSON.stringify({ ...form, vehicle, service });
    if (last.current.body !== body)
      last.current = { body, id: crypto.randomUUID() };
    B(true);
    E("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          vehicle,
          service,
          id: last.current.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        E(data.error || "Unable to send request.");
        return;
      }
      R({ ...data, date: String(form.preferred_date) });
      requestAnimationFrame(() => document.getElementById("receipt")?.focus());
    } catch {
      E("Connection interrupted. Please retry with the same details.");
    } finally {
      B(false);
    }
  }
  if (receipt)
    return (
      <section id="estimate" className="wrap space">
        <article id="receipt" tabIndex={-1} className="panel">
          <div className="eyebrow">
            <Check />
            Request received
          </div>
          <h2>Thanks for booking with Apex.</h2>
          <p>
            {packages[service].name} · {vehicles[vehicle]} · $
            {receipt.estimatedPrice}
          </p>
          <p>
            We’ll contact you to confirm availability for {receipt.date}. Save
            your request number.
          </p>
          <code>{receipt.reference}</code>
          <p>
            <button
              className="btn"
              onClick={() => {
                last.current = { body: "", id: "" };
                R(null);
              }}
            >
              Start another request
            </button>
          </p>
        </article>
      </section>
    );
  return (
    <section className="wrap space" id="estimate">
      <div className="eyebrow">
        <span className="line" /> Instant estimate
      </div>
      <h2>Build your detail</h2>
      <div className="builder">
        <div>
          <h3>
            <b>01</b> Select your vehicle
          </h3>
          <div className="choices">
            {(Object.keys(vehicles) as Vehicle[]).map((k) => (
              <button
                key={k}
                className="choice"
                aria-pressed={k === vehicle}
                onClick={() => V(k)}
              >
                <i>
                  <Check />
                </i>
                <Car kind={k} />
                {vehicles[k]}
              </button>
            ))}
          </div>
          <h3 id="services">
            <b>02</b> Choose your package
          </h3>
          <div className="choices">
            {(Object.keys(packages) as Service[]).map((k) => (
              <button
                key={k}
                className="choice package"
                aria-pressed={k === service}
                onClick={() => S(k)}
              >
                <i>
                  <Check />
                </i>
                {packages[k].name}
                <strong>${estimate(k, vehicle)}</strong>
                <small>
                  <Clock3 />
                  {packages[k].time}
                </small>
                {packages[k].items.map((t) => (
                  <span key={t}>
                    <Check />
                    {t}
                  </span>
                ))}
              </button>
            ))}
          </div>
          <h3 id="details">
            <b>03</b> Booking details
          </h3>
          <form id="request" className="panel fields" onSubmit={send}>
            <label>
              Full name
              <input
                name="customer_name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
              />
            </label>
            <label>
              Phone number
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                placeholder="(617) 555-0100"
                maxLength={40}
              />
            </label>
            <label>
              Email address
              <input
                name="email"
                autoComplete="email"
                type="email"
                required
                maxLength={254}
              />
            </label>
            <label>
              Preferred date
              <input
                type="date"
                name="preferred_date"
                required
                min={day()}
                max={day(180)}
              />
            </label>
            <label className="wide">
              Service location
              <input
                name="address"
                autoComplete="street-address"
                placeholder="Street address, city, state and ZIP"
                minLength={8}
                maxLength={300}
                required
              />
            </label>
            <small className="wide">
              We’ll use these details to contact you about your request and keep
              a service record. Dates are subject to confirmation.
            </small>
            {error && (
              <div className="wide error" role="alert">
                {error}
              </div>
            )}
            <button className="btn wide" disabled={busy}>
              {busy ? "Sending…" : "Request booking · $" + price}
              <CalendarDays />
            </button>
          </form>
        </div>
        <aside className="panel" aria-live="polite">
          <h3>Your estimate</h3>
          <p>
            {packages[service].name}
            <span>${servicePrices[service]}</span>
          </p>
          <p>
            {vehicles[vehicle]}
            <span>
              {vehicle === "sedan"
                ? "Included"
                : "+$" + vehicleAdjustments[vehicle]}
            </span>
          </p>
          <div className="total">
            Estimated total<strong>${price}</strong>
          </div>
          <a className="btn" href="#details">
            Continue to booking <ArrowRight />
          </a>
          <small>
            <ShieldCheck />
            No payment required today
          </small>
        </aside>
      </div>
    </section>
  );
}
