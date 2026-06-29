import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck, Flame } from "lucide-react";
import CountdownTimer from "./CountdownTimer";
import { api } from "../lib/api";
import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";

export default function CouponCard({ coupon, onSavedChange }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(!!coupon.is_saved);
  const [busy, setBusy] = useState(false);

  const toggleSave = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast("Pro uložení kupónu se prosím přihlaste");
      return;
    }
    setBusy(true);
    try {
      if (saved) {
        await api.delete(`/coupons/${coupon.id}/save`);
        setSaved(false);
        toast("Kupón odebrán z uložených");
      } else {
        await api.post(`/coupons/${coupon.id}/save`);
        setSaved(true);
        toast("Kupón uložen!");
      }
      onSavedChange && onSavedChange();
    } catch (err) {
      toast("Nepodařilo se uložit kupón");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Link
      to={`/kupon/${coupon.id}`}
      data-testid={`coupon-card-${coupon.id}`}
      className="group relative bg-white brutal-border brutal-shadow rounded-xl overflow-hidden flex flex-col transition-all hover:-translate-y-1 hover:brutal-shadow-lg"
    >
      {/* Image */}
      <div className="relative h-44 overflow-hidden border-b-2 border-black">
        <img
          src={coupon.image_url}
          alt={coupon.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-3 left-3 bg-[#FFD600] text-black brutal-border font-bold px-3 py-1 text-sm rounded-full inline-flex items-center gap-1">
          <Flame className="w-3.5 h-3.5" />
          -{coupon.effective_discount_percent || coupon.discount_percent}%
        </div>
        {coupon.is_redeemed && (
          <div data-testid={`redeemed-badge-${coupon.id}`} className="absolute inset-x-0 bottom-0 bg-emerald-500 text-white text-center text-[10px] uppercase font-bold tracking-widest py-1">
            ✓ Uplatněno
          </div>
        )}
        <button
          onClick={toggleSave}
          disabled={busy}
          data-testid={`save-toggle-${coupon.id}`}
          aria-label={saved ? "Odebrat z uložených" : "Uložit kupón"}
          className="absolute top-3 right-3 p-2 rounded-full brutal-border bg-white hover:bg-zinc-100 transition-colors"
        >
          {saved ? <BookmarkCheck className="w-4 h-4 text-[#FF2A2A]" /> : <Bookmark className="w-4 h-4" />}
        </button>
        <div className="absolute bottom-3 left-3 bg-white brutal-border px-2.5 py-1 text-[10px] uppercase font-bold tracking-widest rounded-full">
          {coupon.category}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex flex-col gap-3 flex-1">
        <p className="text-xs uppercase tracking-widest font-bold text-zinc-500">{coupon.merchant}</p>
        <h3 className="font-display text-xl font-bold leading-tight line-clamp-2">{coupon.title}</h3>

        <div className="flex items-center gap-2 mt-auto">
          {coupon.original_price && (
            <span className="text-sm line-through text-zinc-400 font-mono">{coupon.original_price} Kč</span>
          )}
          {(coupon.effective_discounted_price ?? coupon.discounted_price) && (
            <span className="text-lg font-bold font-mono">{coupon.effective_discounted_price ?? coupon.discounted_price} Kč</span>
          )}
          {coupon.vip_bonus_applied && (
            <span className="ml-auto text-[10px] font-bold uppercase tracking-widest bg-black text-[#FFD600] brutal-border px-2 py-0.5 rounded-full">VIP</span>
          )}
        </div>

        {/* ticket divider */}
        <div className="border-t-2 border-dashed border-black/30 my-1" />

        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500">Vyprší za</span>
          <CountdownTimer target={coupon.expires_at} compact testId={`countdown-${coupon.id}`} />
        </div>
      </div>
    </Link>
  );
}
