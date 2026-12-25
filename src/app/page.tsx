import StatusRow from "@/components/StatusRow";
import { checkEnv, isEnvValid } from "@/lib/env";
import { getTokenStatus } from "@/lib/meta/token";

// Env is read per-request so the status always reflects the live deployment.
export const dynamic = "force-dynamic";

export default async function Home() {
  const env = checkEnv();
  const envValid = isEnvValid();
  const tokenStatus = await getTokenStatus();
  const deployedOn = process.env.VERCEL ? "Vercel" : "Local";

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-10 px-6 py-16">
      <header className="space-y-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Service running
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">IG LinkDM</h1>
        <p className="max-w-prose text-sm leading-relaxed text-white/60">
          A focused Instagram automation: comment or DM a keyword and it delivers the matching
          resource, with built-in anti-spam so nobody gets the same thing twice. No dashboard, no
          analytics — just the workflow, done well.
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-white/40">
          Service status
        </h2>
        <StatusRow label="Service" ok okText="Online" />
        <StatusRow label="Health check" ok okText="/api/health" />
        <StatusRow label="Deployment" ok okText={deployedOn} />
        <StatusRow
          label="Access token"
          ok={tokenStatus === "ok"}
          okText="Valid"
          failText={tokenStatus === "expired" ? "Expired" : "Not checked yet"}
        />
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white/40">
            Environment
          </h2>
          <span
            className={`text-xs font-medium ${envValid ? "text-emerald-300" : "text-amber-300"}`}
          >
            {envValid ? "Fully configured" : "Configuration incomplete"}
          </span>
        </div>
        {env.map((item) => (
          <StatusRow key={item.name} label={item.name} ok={item.set} okText="Set" failText="Not set" />
        ))}
      </section>

      <footer className="text-xs text-white/30">
        Meta Instagram Messaging API · Supabase
      </footer>
    </main>
  );
}
