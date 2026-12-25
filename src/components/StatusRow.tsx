type StatusRowProps = {
  label: string;
  ok: boolean;
  okText?: string;
  failText?: string;
};

/** A single labelled status line with a coloured state pill. */
export default function StatusRow({ label, ok, okText = "OK", failText = "Missing" }: StatusRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 py-3 last:border-b-0">
      <span className="font-mono text-sm text-white/70">{label}</span>
      <span
        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
          ok ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-400" : "bg-red-400"}`} />
        {ok ? okText : failText}
      </span>
    </div>
  );
}
