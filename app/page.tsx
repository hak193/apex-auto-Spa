import Brand from "./Brand";
import { ArrowUpRight, MapPin, ArrowDown, Plus } from "lucide-react";
import Quote from "./Quote";
export default function Page() {
  return (
    <>
      <header>
        <div className="wrap bar">
          <Brand />
          <nav>
            <a href="#services">Services</a>
            <a href="#estimate">Instant estimate</a>
            <a href="#faq">FAQ</a>
          </nav>
          <a className="btn" href="#estimate">
            Book a detail <ArrowUpRight />
          </a>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap">
            <div className="eyebrow">
              <MapPin /> Greater Boston, MA
            </div>
            <h1>
              Mobile detailing.
              <br />
              <em>At your door.</em>
            </h1>
            <p>
              Premium car care at your home or office.
              <br />
              Get your price in seconds.
            </p>
            <div className="actions">
              <a className="btn" href="#estimate">
                Get my estimate <ArrowDown />
              </a>
              <a className="secondary" href="#services">
                View services
              </a>
            </div>
          </div>
        </section>
        <Quote />
        <section id="faq" className="wrap faq">
          <h2>Before your detail</h2>
          <div>
            {[
              [
                "Where do you travel?",
                "We serve Greater Boston. Enter your full address, including city and ZIP, so we can confirm coverage before scheduling.",
              ],
              [
                "What do I need to provide?",
                "Please arrange a safe, permitted parking space with room to work around the car. We’ll check water and power access with you before the visit.",
              ],
              [
                "When is my date confirmed?",
                "Your preferred date is a request. We’ll contact you to agree on a time and confirm the final price. No payment is collected online.",
              ],
              [
                "What if I need to reschedule?",
                "Reply to your appointment contact with your reference and a new preferred date. We’ll also reach out if weather affects service.",
              ],
              [
                "How are my details used?",
                "Apex Auto Spa stores your contact information, service location and request in Supabase to schedule service and maintain customer history. You can request corrections or deletion through your appointment contact.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap bar">
          <Brand />
          <a href="/owner">Owner sign in</a>
        </div>
      </footer>
    </>
  );
}
