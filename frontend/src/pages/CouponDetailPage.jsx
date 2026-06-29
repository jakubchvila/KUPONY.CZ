import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import CountdownTimer from "../components/CountdownTimer";
import { ArrowLeft, Copy, Eye, Bookmark, BookmarkCheck, Check, Store, Tag, Calendar } from "lucide-react";
import { toast } from "sonner";

export default function CouponDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [coupon, setCoupon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = async () => {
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
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [id]);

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
              -{coupon.discount_percent}%
            </div>
            <div className="absolute top-4 right-4 bg-white text-black brutal-border px-3 py-1 text-[10px] uppercase font-bold tracking-widest rounded-full">
              {coupon.category}
            </div>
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
                  {coupon.discounted_price && <span className="text-2xl font-bold">{coupon.discounted_price} Kč</span>}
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
          </div>
        </div>

        {/* Right: QR + actions ticket */}
        <div className="lg:col-span-2">
          <div className="bg-white brutal-border brutal-shadow-lg rounded-2xl overflow-hidden sticky top-24">
            <div className="bg-[#FFD600] border-b-2 border-black px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest">Sleva</p>
                <p className="font-display text-3xl font-extrabold leading-none">-{coupon.discount_percent}%</p>
              </div>
              <button
                onClick={toggleSave}
                data-testid="detail-save-btn"
                aria-label={saved ? "Odebrat" : "Uložit"}
                className="p-2.5 rounded-full brutal-border bg-white hover:bg-zinc-100 transition-colors"
              >
                {saved ? <BookmarkCheck className="w-5 h-5 text-[#FF2A2A]" /> : <Bookmark className="w-5 h-5" />}
              </button>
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

              <p className="text-xs text-zinc-500 leading-relaxed">
                Ukažte QR kód nebo zadejte kód na pokladně či v košíku. Sleva platí pouze do data vypršení.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
