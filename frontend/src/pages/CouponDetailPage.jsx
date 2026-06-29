import { useEffect, useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import CountdownTimer from "../components/CountdownTimer";
import { ArrowLeft, Copy, Eye, Bookmark, BookmarkCheck, Check, Store, Tag, Calendar, Share2, Crown, CheckCircle2, Sparkles } from "lucide-react";
import { toast } from "sonner";

export default function CouponDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const [coupon, setCoupon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/coupons/${id}`);
      setCoupon(data);
      setSaved(!!data.is_saved);
    } catch (e) {
      setCoupon(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load, user?.is_vip]);

  const handleCopy = async () => {
    if (!coupon) return;
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      toast("Kód zkopírován!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Nelze zkopírovat");
    }
  };

  const toggleSave = async () => {
    if (!user) { navigate("/prihlaseni"); return; }
    try {
      if (saved) {
        await api.delete(`/coupons/${id}/save`);
        setSaved(false);
        toast("Odebráno z uložených");
      } else {
        await api.post(`/coupons/${id}/save`);
        setSaved(true);
        toast("Uloženo do Moje kupóny");
      }
    } catch {
      toast("Akce se nezdařila");
    }
  };

  const handleShare = async () => {
    if (!user) { navigate("/prihlaseni"); return; }
    const url = `${window.location.origin}/kupon/${id}`;
    const shareText = `${coupon.title} — sleva ${coupon.discount_percent}% u ${coupon.merchant}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: coupon.title, text: shareText, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast("Odkaz zkopírován do schránky");
      }
    } catch (e) {
      // user cancelled — still don't grant bonus
      if (e && e.name === "AbortError") return;
      console.debug("share failed", e?.message);
    }
    // Track share & promote to VIP
    try {
      const { data } = await api.post("/share/track");
      if (data.became_vip) {
        toast("🎉 Stali jste se VIP! +10 % bonus na všechny kupóny.");
      } else {
        toast("Díky za sdílení!");
      }
      await refresh();
      await load();
    } catch (e) {
      console.debug("share/track failed", e?.message);
    }
  };

  const handleRedeem = async () => {
    if (!user) { navigate("/prihlaseni"); return; }
    setRedeeming(true);
    try {
      await api.post(`/coupons/${id}/redeem`);
      toast("Kupón uplatněn ✓");
      await load();
    } catch {
      toast("Uplatnění se nezdařilo");
    } finally {
      setRedeeming(false);
    }
  };

  if (loading) {
    return <div className="max-w-5xl mx-auto px-4 py-16" data-testid="coupon-loading">
      <div className="h-96 bg-zinc-100 brutal-border rounded-2xl animate-pulse" />
    </div>;
  }

  if (!coupon) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center" data-testid="coupon-not-found">
        <h1 className="font-display text-4xl font-bold">Kupón nenalezen</h1>
        <Link to="/" className="inline-block mt-6 text-[#FF2A2A] font-bold underline">Zpět na hlavní stranu</Link>
      </div>
    );
  }

  const effDiscount = coupon.effective_discount_percent || coupon.discount_percent;
  const effPrice = coupon.effective_discounted_price ?? coupon.discounted_price;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20">
      <Link to="/" data-testid="back-link" className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest hover:text-[#FF2A2A] transition-colors mb-6">
        <ArrowLeft className="w-4 h-4" /> Zpět na slevy
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left: image + details */}
        <div className="lg:col-span-3 space-y-6">
          <div className="relative brutal-border brutal-shadow-lg rounded-2xl overflow-hidden">
            <img src={coupon.image_url} alt={coupon.title} className="w-full h-80 object-cover" />
            <div className="absolute top-4 left-4 bg-[#FFD600] text-black brutal-border font-bold px-4 py-1.5 rounded-full font-mono text-lg">
              -{effDiscount}%
            </div>
            {coupon.vip_bonus_applied && (
              <div data-testid="vip-discount-badge" className="absolute top-4 left-32 bg-black text-[#FFD600] brutal-border font-bold px-3 py-1.5 rounded-full font-mono text-xs inline-flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" /> VIP +10
              </div>
            )}
            <div className="absolute top-4 right-4 bg-white text-black brutal-border px-3 py-1 text-[10px] uppercase font-bold tracking-widest rounded-full">
              {coupon.category}
            </div>
            {coupon.is_redeemed && (
              <div data-testid="redeemed-overlay" className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <div className="bg-emerald-500 text-white brutal-border font-display text-3xl font-extrabold uppercase px-6 py-3 rounded-xl rotate-[-8deg] inline-flex items-center gap-2">
                  <CheckCircle2 className="w-7 h-7" /> Uplatněno
                </div>
              </div>
            )}
          </div>

          <div className="bg-white brutal-border brutal-shadow rounded-2xl p-6 space-y-4">
            <p className="text-xs uppercase tracking-widest font-bold text-zinc-500 inline-flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" /> {coupon.merchant}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {coupon.title}
            </h1>
            <p className="text-zinc-700 leading-relaxed">{coupon.description}</p>

            <div className="border-t-2 border-dashed border-black/30 pt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 inline-flex items-center gap-1.5">
                  <Tag className="w-3 h-3" /> Cena
                </p>
                <p className="mt-1 font-mono">
                  {coupon.original_price && <span className="text-sm line-through text-zinc-400 mr-2">{coupon.original_price} Kč</span>}
                  {effPrice && <span className="text-2xl font-bold">{effPrice} Kč</span>}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 inline-flex items-center gap-1.5">
                  <Calendar className="w-3 h-3" /> Vyprší
                </p>
                <p className="mt-1 text-sm font-mono font-bold">
                  {new Date(coupon.expires_at).toLocaleDateString("cs-CZ", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>

            {/* Share & save 10% banner */}
            {user && !user.is_vip && (
              <div data-testid="share-save-banner" className="border-t-2 border-dashed border-black/30 pt-4 flex items-center justify-between gap-3 bg-[#FFD600]/40 -mx-6 px-6 pb-4 -mb-6 rounded-b-2xl">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-5 h-5 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-display font-extrabold text-lg leading-tight">Sdílejte a získejte VIP +10 %</p>
                    <p className="text-xs text-zinc-700">Po prvním sdílení automaticky odemkneme dodatečnou slevu 10 % na všechny kupóny.</p>
                  </div>
                </div>
                <button
                  data-testid="share-bonus-btn"
                  onClick={handleShare}
                  className="bg-black text-white brutal-border font-bold py-2.5 px-4 rounded-lg brutal-shadow-red hover:translate-y-1 hover:shadow-none transition-all inline-flex items-center gap-2 shrink-0"
                >
                  <Share2 className="w-4 h-4" /> Sdílet
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: QR + actions ticket */}
        <div className="lg:col-span-2">
          <div className="bg-white brutal-border brutal-shadow-lg rounded-2xl overflow-hidden sticky top-24">
            <div className="bg-[#FFD600] border-b-2 border-black px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest">Sleva</p>
                <p className="font-display text-3xl font-extrabold leading-none">-{effDiscount}%</p>
                {coupon.vip_bonus_applied && (
                  <p className="text-[10px] uppercase font-bold tracking-widest mt-1 text-[#FF2A2A]">vč. VIP bonusu</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleShare}
                  data-testid="detail-share-btn"
                  aria-label="Sdílet"
                  className="p-2.5 rounded-full brutal-border bg-white hover:bg-zinc-100 transition-colors"
                >
                  <Share2 className="w-5 h-5" />
                </button>
                <button
                  onClick={toggleSave}
                  data-testid="detail-save-btn"
                  aria-label={saved ? "Odebrat" : "Uložit"}
                  className="p-2.5 rounded-full brutal-border bg-white hover:bg-zinc-100 transition-colors"
                >
                  {saved ? <BookmarkCheck className="w-5 h-5 text-[#FF2A2A]" /> : <Bookmark className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 mb-2">Vyprší za</p>
                <CountdownTimer target={coupon.expires_at} testId="detail-countdown" />
              </div>

              {/* QR */}
              <div className="relative bg-white brutal-border rounded-xl p-5 flex flex-col items-center justify-center gap-3">
                <div className={`transition-all duration-300 ${revealed ? "" : "filter blur-md opacity-40"}`}>
                  <QRCodeSVG value={`KUPONY:${coupon.code}:${coupon.id}`} size={180} bgColor="#ffffff" fgColor="#09090B" level="M" />
                </div>
                {!revealed && (
                  <button
                    data-testid="reveal-qr-btn"
                    onClick={() => setRevealed(true)}
                    className="absolute inset-0 m-3 flex items-center justify-center bg-white/70 backdrop-blur-sm rounded-lg"
                  >
                    <span className="bg-black text-white brutal-border font-bold py-2.5 px-5 rounded-lg brutal-shadow-red inline-flex items-center gap-2">
                      <Eye className="w-4 h-4" /> Zobrazit kód
                    </span>
                  </button>
                )}
              </div>

              {/* Code */}
              <div className="bg-zinc-50 brutal-border rounded-lg p-3 flex items-center justify-between gap-3">
                <code data-testid="coupon-code" className="font-mono font-bold text-lg tracking-widest truncate">
                  {revealed ? coupon.code : "••••••••"}
                </code>
                <button
                  data-testid="copy-code-btn"
                  onClick={handleCopy}
                  disabled={!revealed}
                  className="bg-black text-white font-bold text-xs uppercase tracking-widest py-2 px-3 rounded-md disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  {copied ? <><Check className="w-3.5 h-3.5" /> Hotovo</> : <><Copy className="w-3.5 h-3.5" /> Kopírovat</>}
                </button>
              </div>

              {/* Redeem button */}
              {coupon.is_redeemed ? (
                <div data-testid="already-redeemed-info" className="bg-emerald-50 brutal-border border-emerald-600 rounded-lg p-3 text-sm font-bold text-emerald-700 inline-flex items-center gap-2 w-full justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                  Uplatněno {coupon.redeemed_at && new Date(coupon.redeemed_at).toLocaleDateString("cs-CZ")}
                </div>
              ) : (
                <button
                  data-testid="redeem-btn"
                  onClick={handleRedeem}
                  disabled={redeeming}
                  className="w-full bg-[#FF2A2A] text-white brutal-border font-bold py-3 rounded-lg brutal-shadow hover:translate-y-1 hover:shadow-none transition-all disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" /> {redeeming ? "Ukládám..." : "Uplatnit slevu"}
                </button>
              )}

              <p className="text-xs text-zinc-500 leading-relaxed">
                Ukažte QR kód nebo zadejte kód na pokladně či v košíku. Po využití klikněte „Uplatnit slevu" – kupón se uloží do historie.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
