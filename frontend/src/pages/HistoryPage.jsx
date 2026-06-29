import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { History, ArrowRight, CheckCircle2 } from "lucide-react";

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/me/redemptions");
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
        <div>
          <p className="text-xs uppercase font-bold tracking-widest text-zinc-500 inline-flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" /> Vaše uplatnění
          </p>
          <h1 className="font-display text-5xl font-extrabold tracking-tighter uppercase mt-2">Historie uplatnění</h1>
          <p className="text-zinc-600 mt-2">{items.length} {items.length === 1 ? "uplatněný kupón" : "uplatněných kupónů"}</p>
        </div>
        <Link to="/" data-testid="history-back-link" className="inline-flex items-center gap-2 bg-black text-white brutal-border font-bold py-2.5 px-5 rounded-lg brutal-shadow hover:translate-y-1 hover:shadow-none transition-all">
          Procházet slevy <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={`sk-${i}`} className="h-24 bg-zinc-100 brutal-border rounded-xl animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <div data-testid="history-empty" className="bg-white brutal-border brutal-shadow rounded-2xl p-12 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#FFD600] brutal-border flex items-center justify-center mb-4">
            <History className="w-7 h-7" />
          </div>
          <h3 className="font-display text-2xl font-bold">Ještě jste nic neuplatnili</h3>
          <p className="text-zinc-600 mt-2">Uplatněné kupóny se zobrazí zde s datem a slevou.</p>
        </div>
      ) : (
        <ul data-testid="history-list" className="space-y-3">
          {items.map((r) => (
            <li key={r.redemption_id}>
              <Link
                to={`/kupon/${r.coupon.id}`}
                data-testid={`history-item-${r.redemption_id}`}
                className="flex items-center gap-4 bg-white brutal-border brutal-shadow rounded-xl p-4 hover:-translate-y-0.5 transition-transform"
              >
                <img src={r.coupon.image_url} alt="" className="w-20 h-20 object-cover rounded-lg brutal-border shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs uppercase font-bold tracking-widest text-zinc-500">{r.coupon.merchant}</p>
                  <h3 className="font-display text-lg font-bold leading-tight truncate">{r.coupon.title}</h3>
                  <p className="text-xs text-zinc-500 font-mono mt-0.5">
                    Uplatněno {new Date(r.redeemed_at).toLocaleDateString("cs-CZ", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="inline-flex items-center gap-1.5 bg-[#FFD600] brutal-border px-3 py-1 rounded-full font-mono font-bold">
                    -{r.coupon.discount_percent}%
                  </div>
                  <p className="text-xs text-zinc-600 mt-1 inline-flex items-center gap-1 font-bold uppercase tracking-widest">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Uplatněno
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
