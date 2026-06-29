import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import CouponCard from "../components/CouponCard";
import { Ticket, ArrowRight } from "lucide-react";

export default function MyCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/me/saved-coupons");
      setCoupons(data);
    } catch {
      setCoupons([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
        <div>
          <p className="text-xs uppercase font-bold tracking-widest text-zinc-500 inline-flex items-center gap-1.5">
            <Ticket className="w-3.5 h-3.5" /> Vaše peněženka
          </p>
          <h1 className="font-display text-5xl font-extrabold tracking-tighter uppercase mt-2">Moje kupóny</h1>
          <p className="text-zinc-600 mt-2">{coupons.length} {(() => {
            if (coupons.length === 1) return "uložený kupón";
            return "uložených kupónů";
          })()}</p>
        </div>
        <Link
          to="/"
          data-testid="browse-more-link"
          className="inline-flex items-center gap-2 bg-black text-white brutal-border font-bold py-2.5 px-5 rounded-lg brutal-shadow hover:translate-y-1 hover:shadow-none transition-all"
        >
          Procházet další <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={`sk-${i}`} className="h-80 brutal-border rounded-xl bg-zinc-100 animate-pulse" />
          ))}
        </div>
      ) : coupons.length === 0 ? (
        <div data-testid="my-coupons-empty" className="bg-white brutal-border brutal-shadow rounded-2xl p-12 text-center max-w-xl mx-auto">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#FFD600] brutal-border flex items-center justify-center mb-4">
            <Ticket className="w-7 h-7" />
          </div>
          <h3 className="font-display text-2xl font-bold">Zatím žádné uložené kupóny</h3>
          <p className="text-zinc-600 mt-2 mb-6">Procházejte žhavé slevy a uložte si oblíbené, ať máte vše po ruce.</p>
          <Link
            to="/"
            data-testid="my-coupons-empty-cta"
            className="inline-flex items-center gap-2 bg-black text-white brutal-border font-bold py-3 px-6 rounded-lg brutal-shadow-red hover:translate-y-1 hover:shadow-none transition-all"
          >
            Procházet slevy <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div data-testid="my-coupons-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {coupons.map((c) => <CouponCard key={c.id} coupon={c} onSavedChange={load} />)}
        </div>
      )}
    </div>
  );
}
