import { useEffect, useRef, useState, useCallback } from "react";
import { Bell, Clock, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

function timeUntil(iso) {
  const d = new Date(iso).getTime() - Date.now();
  if (d <= 0) return "vypršelo";
  const h = Math.floor(d / 3600000);
  const m = Math.floor((d % 3600000) / 60000);
  if (h >= 1) return `za ${h}h ${m}m`;
  return `za ${m}m`;
}

export default function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get("/me/notifications");
      setItems(data);
    } catch {
      setItems([]);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  if (!user) return null;
  const count = items.length;

  return (
    <div className="relative" ref={ref}>
      <button
        data-testid="notifications-bell"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifikace"
        className="relative p-2 rounded-full brutal-border bg-white hover:bg-zinc-100 transition-colors"
      >
        <Bell className="w-4 h-4" />
        {count > 0 && (
          <span data-testid="notifications-count" className="absolute -top-1 -right-1 bg-[#FF2A2A] text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div data-testid="notifications-panel" className="absolute right-0 mt-2 w-80 bg-white brutal-border brutal-shadow rounded-xl overflow-hidden z-50">
          <div className="px-4 py-3 border-b-2 border-black bg-[#FFD600]">
            <p className="font-display font-extrabold text-lg">Upozornění</p>
            <p className="text-xs font-bold uppercase tracking-widest">Kupóny, které brzy vyprší</p>
          </div>
          {items.length === 0 ? (
            <div className="p-6 text-center text-sm text-zinc-600">Žádná aktivní upozornění</div>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((n) => (
                <li key={n.coupon_id}>
                  <Link
                    to={`/kupon/${n.coupon_id}`}
                    onClick={() => setOpen(false)}
                    data-testid={`notif-item-${n.coupon_id}`}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-zinc-50 border-b border-zinc-100 last:border-b-0"
                  >
                    {n.type === "expired" ? (
                      <AlertTriangle className="w-4 h-4 text-[#FF2A2A] mt-0.5 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-[#FF2A2A] mt-0.5 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">{n.title}</p>
                      <p className="text-xs text-zinc-500 truncate">{n.merchant}</p>
                      <p className="text-xs font-mono font-bold text-[#FF2A2A] mt-0.5">
                        {n.type === "expired" ? "Vypršelo" : `Vyprší ${timeUntil(n.expires_at)}`}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
