"use client";

import SignPoster from "@/components/SignPoster";
import { profile } from "@/lib/data";

/** Text shown on the yellow street sign, cycled with a scramble swap. */
const SIGN_LABELS = ["Creative Developer", profile.name, "UI/UX Designer", "Product Designer"];

export default function Home() {
  return (
    <section className="home home--poster">
      <SignPoster labels={SIGN_LABELS} />

      {/* page heading for search engines and screen readers only */}
      <h1 className="sr-only">
        {profile.name}, {profile.role}
      </h1>

      <div className="home__meta">
        <div className="meta-col">
          <p className="label fade-up">Base</p>
          <p className="meta-value fade-up">{profile.base}</p>
        </div>
      </div>
    </section>
  );
}
