import type { Metadata } from "next";
import { Arrow } from "@/components/Transition";
import { education, experience, expertise, profile, socials } from "@/lib/data";

export const metadata: Metadata = { title: `About — ${profile.name}` };

const v = (i: number) => ({ ["--i" as string]: i }) as React.CSSProperties;

export default function About() {
  const headline = ["UI/UX designer", "crafting intuitive", "product experiences."];

  return (
    <section className="page">
      <div className="column">
        <p className="label fade-up">About</p>
        <h1 className="big-heading">
          {headline.map((l, i) => (
            <span key={l} className="reveal-line" style={v(i)}>
              {l}
            </span>
          ))}
        </h1>

        <div className="rule" style={v(1)} />

        <p className="lead fade-up" style={v(2)}>
          {profile.bio}
        </p>

        <div className="meta-grid">
          <div className="meta-col" style={v(0)}>
            <p className="label fade-up" style={v(3)}>Name</p>
            <p className="meta-value fade-up" style={v(4)}>{profile.name}</p>
          </div>
          <div className="meta-col" style={v(1)}>
            <p className="label fade-up" style={v(3)}>Role</p>
            <p className="meta-value fade-up" style={v(4)}>{profile.role}</p>
          </div>
          <div className="meta-col" style={v(2)}>
            <p className="label fade-up" style={v(3)}>Contact</p>
            <div className="meta-value fade-up" style={v(4)}>
              <a className="arrow-link" href={profile.gmail} target="_blank" rel="noopener noreferrer">
                Email <Arrow />
              </a>
              {socials.slice(0, 2).map((s) => (
                <a key={s.label} className="arrow-link" href={s.href} target="_blank" rel="noopener noreferrer">
                  {s.label} <Arrow />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Expertise */}
        <div className="section fade-up" style={v(5)}>
          <div className="section__head">
            <p className="label">Expertise</p>
            <span className="count">{String(expertise.length).padStart(2, "0")}</span>
          </div>
          <div className="chips">
            {expertise.map((e) => (
              <span key={e} className="chip">
                {e}
              </span>
            ))}
          </div>
        </div>

        {/* Experience */}
        <div className="section fade-up" style={v(6)}>
          <div className="section__head">
            <p className="label">Experience</p>
            <span className="count">{String(experience.length).padStart(2, "0")}</span>
          </div>
          <div>
            {experience.map((x) => (
              <div key={x.company} className="row">
                <p className="row__period">{x.period}</p>
                <div>
                  <p className="row__title">{x.company}</p>
                  <p className="row__sub">{x.role}</p>
                  <ul className="row__text">
                    {x.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Education */}
        <div className="section fade-up" style={v(7)}>
          <div className="section__head">
            <p className="label">Education</p>
            <span className="count">{String(education.length).padStart(2, "0")}</span>
          </div>
          <div>
            {education.map((e) => (
              <div key={e.school} className="row">
                <p className="row__period">{e.period}</p>
                <div>
                  <p className="row__title">{e.school}</p>
                  <p className="row__sub">{e.degree}</p>
                  <p className="row__text">{e.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <a className="cv-link arrow-link fade-up" style={v(8)} href={profile.cv} target="_blank" rel="noopener noreferrer">
          Download CV <Arrow />
        </a>

        <div className="page-foot">
          <span>© {profile.name}</span>
          <span>{profile.base}</span>
        </div>
      </div>
    </section>
  );
}
