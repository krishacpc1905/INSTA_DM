export const metadata = {
  title: "Data Deletion — IG LinkDM",
  description: "Status of your data deletion request.",
};

export default function DeletionStatus() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Data deletion</h1>
      <p className="text-sm leading-relaxed text-white/60">
        Deletion requests are processed immediately. When we receive a request, we remove your
        Instagram ID and all associated activity logs from our database. Nothing further is
        retained.
      </p>
      <p className="text-sm leading-relaxed text-white/60">
        To request deletion or ask about your data, contact the account you interacted with.
      </p>
    </main>
  );
}
