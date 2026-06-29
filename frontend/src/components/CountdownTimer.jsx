import { useEffect, useState } from "react";

function diff(target) {
  const now = Date.now();
  const t = new Date(target).getTime();
  let ms = Math.max(0, t - now);
  const d = Math.floor(ms / 86400000); ms -= d * 86400000;
  const h = Math.floor(ms / 3600000); ms -= h * 3600000;
  const m = Math.floor(ms / 60000); ms -= m * 60000;
  const s = Math.floor(ms / 1000);
  return { d, h, m, s, expired: t <= now };
}

export function useCountdown(target) {
  const [t, setT] = useState(() => diff(target));
  useEffect(() => {
    setT(diff(target));
    const id = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(id);
  }, [target]);
  return t;
}

const pad = (n) => String(n).padStart(2, "0");

export default function CountdownTimer({ target, compact = false, testId }) {
  const { d, h, m, s, expired } = useCountdown(target);

  if (expired) {
    return (
      <span data-testid={testId} className="font-mono text-xs font-bold uppercase text-zinc-500">
        Vypršelo
      </span>
    );
  }

  if (compact) {
    if (d > 0) {
      return (
        <span data-testid={testId} className="font-mono text-xs font-bold text-[#FF2A2A]">
          {d}d {pad(h)}h {pad(m)}m
        </span>
      );
    }
    return (
      <span data-testid={testId} className={`font-mono text-xs font-bold ${h < 1 ? "text-[#FF2A2A] blink" : "text-[#FF2A2A]"}`}>
        {pad(h)}:{pad(m)}:{pad(s)}
      </span>
    );
  }

  return (
    <div data-testid={testId} className="flex items-center gap-2 font-mono">
      {d > 0 && (
        <div className="flex flex-col items-center bg-black text-white px-3 py-2 rounded-lg min-w-[3.5rem]">
          <span className="text-2xl font-bold leading-none">{d}</span>
          <span className="text-[10px] uppercase opacity-70 mt-1">dní</span>
        </div>
      )}
      <div className="flex flex-col items-center bg-black text-white px-3 py-2 rounded-lg min-w-[3.5rem]">
        <span className="text-2xl font-bold leading-none">{pad(h)}</span>
        <span className="text-[10px] uppercase opacity-70 mt-1">hod</span>
      </div>
      <div className="flex flex-col items-center bg-black text-white px-3 py-2 rounded-lg min-w-[3.5rem]">
        <span className="text-2xl font-bold leading-none">{pad(m)}</span>
        <span className="text-[10px] uppercase opacity-70 mt-1">min</span>
      </div>
      <div className="flex flex-col items-center bg-[#FF2A2A] text-white px-3 py-2 rounded-lg min-w-[3.5rem]">
        <span className="text-2xl font-bold leading-none">{pad(s)}</span>
        <span className="text-[10px] uppercase opacity-70 mt-1">sek</span>
      </div>
    </div>
  );
}
