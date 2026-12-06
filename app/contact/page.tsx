import type { Metadata } from "next";
import { Arrow } from "@/components/Transition";
import { profile, socials } from "@/lib/data";

export const metadata: Metadata = { title: `Contact — ${profile.name}` };

const v = (i: number) => ({ ["--i" as string]: i }) as React.CSSProperties;

export default function Contact() {
  return (
    <section className="contact">
      <div className="column">
        <p className="label fade-up">Contact</p>
        <h1 className="big-heading">
          <span className="reveal-line" style={v(0)}>
            Get in touch.
          </span>
        </h1>

        <div className="rule" style={v(1)} />

        <div className="contact-links">
          <a className="arrow-link fade-up" style={v(1)} href={profile.gmail} target="_blank" rel="noopener noreferrer">
            {profile.email} <Arrow />
          </a>
          {profile.phones.map((p) => (
            <a key={p.href} className="arrow-link fade-up" style={v(2)} href={p.href} aria-label={`Call ${p.number} (${p.country})`}>
              {p.number} <Arrow />
            </a>
          ))}
        </div>

        <div className="contact-socials fade-up" style={v(3)}>
          {socials.map((s) => (
            <a key={s.label} className="arrow-link" href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label} <Arrow />
            </a>
          ))}
        </div>

        <p className="contact-note fade-up" style={v(4)}>
          {profile.contactIntro}
        </p>
      </div>
    </section>
  );
}
