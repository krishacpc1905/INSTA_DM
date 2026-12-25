export const metadata = {
  title: "Privacy Policy — IG LinkDM",
  description: "What data this Instagram automation collects and how it is handled.",
};

export default function Privacy() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-white/40">Last updated: July 2026</p>
      </div>

      <p className="text-sm leading-relaxed text-white/70">
        This service is an Instagram automation that delivers a requested resource by direct
        message when you comment or message a keyword. It is designed to collect as little data as
        possible.
      </p>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
          What we store
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-white/70">
          <li>Your Instagram-scoped user ID (needed to send you the direct message).</li>
          <li>Timestamps of when you first interacted and most recently interacted.</li>
          <li>
            Short-lived activity logs (which keyword was delivered and when) used only to avoid
            sending you the same resource twice.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
          What we do NOT store
        </h2>
        <p className="text-sm leading-relaxed text-white/70">
          We do not store your username, your message or comment text, your profile picture, your
          follower information, or any contact details.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
          Retention &amp; deletion
        </h2>
        <p className="text-sm leading-relaxed text-white/70">
          Activity logs are automatically deleted after 7 days. You can request deletion of all your
          data at any time through Instagram&apos;s data deletion request or by contacting the
          account you interacted with. This erases your ID and all associated logs. See our{" "}
          <a href="/deletion" className="underline">
            data deletion page
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
          Third parties
        </h2>
        <p className="text-sm leading-relaxed text-white/70">
          Messages are sent through the official Meta Instagram Messaging API. Data is stored with
          our database provider (Supabase). We do not sell or share your data.
        </p>
      </section>
    </main>
  );
}
