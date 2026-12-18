export const servicePrices = { standard: 125, seal: 175, full: 349 };
export const vehicleAdjustments = { sedan: 0, suv: 35, truck: 55 };
export type Vehicle = keyof typeof vehicleAdjustments;
export type Service = keyof typeof servicePrices;
export const vehicles = {
  sedan: "Sedan / Coupe",
  suv: "SUV / Crossover",
  truck: "Truck / Van",
};
export const packages = {
  standard: {
    name: "Standard Detail",
    time: "1–2 hours",
    items: [
      "Hand wash and towel dry",
      "Wheels and tire dressing",
      "Cabin vacuum and glass",
    ],
  },
  seal: {
    name: "Wash & Seal",
    time: "2–3 hours",
    items: [
      "Everything in Standard",
      "Paint decontamination",
      "Gloss sealant application",
    ],
  },
  full: {
    name: "Full Detail",
    time: "4–5 hours",
    items: [
      "Everything in Wash & Seal",
      "Carpet and seat deep clean",
      "Trim and leather conditioning",
    ],
  },
};
export const statuses = [
  "pending",
  "confirmed",
  "completed",
  "cancelled",
] as const;
export const estimate = (service: Service, vehicle: Vehicle) =>
  servicePrices[service] + vehicleAdjustments[vehicle];
export function day(offset = 0, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (key: string) =>
    Number(parts.find((p) => p.type === key)?.value);
  return new Date(
    Date.UTC(part("year"), part("month") - 1, part("day") + offset),
  )
    .toISOString()
    .slice(0, 10);
}
