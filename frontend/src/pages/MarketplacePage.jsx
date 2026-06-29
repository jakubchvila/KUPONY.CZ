import { useEffect, useState } from "react";
import { api } from "../lib/api";
import CouponCard from "../components/CouponCard";
import { Search, Flame, Sparkles, UtensilsCrossed, Shirt, Laptop, Plane, Ticket, Dumbbell, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import CountdownTimer from "../components/CountdownTimer";

const ICONS = {
  "Vše": Sparkles,
  "Jídlo": UtensilsCrossed,
  "Móda": Shirt,
  "Elektronika": Laptop,
  "Cestování": Plane,
  "Zábava": Ticket,
  "Krása": Sparkles,
  "Sport": Dumbbell,
};

export default function MarketplacePage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("Vše");
  const [search, setSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const params = {};
      if (category && category !== "Vše") params.category = category;
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const { data } = await api.get("/coupons", { params });
      setCoupons(data);
    } catch (e) {
      setCoupons([]);
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchCoupons(); }, [category, searchTerm]);

  const categories = ["Vše", "Jídlo", "Móda", "Elektronika", "Cestování", "Zábava", "Krása", "Sport"];
  const featured = coupons.filter((c) => c.featured).slice(0, 4);

  return (
    <div className="min-h-screen">
      {/* Marquee strip */}
      <div className="bg-[#FFD600] border-b-2 border-black overflow-hidden">
        <div className="flex animate-marquee whitespace-nowrap py-2 font-mono text-xs font-bold uppercase tracking-widest">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex shrink-0">
              {["Bleskové slevy", "Časově omezeno", "Nové kupóny denně", "Až -70 % na nákupy", "Ulovte slevu hned"].map((s, j) => (
                <span key={j} className="px-8 flex items-center gap-3">
                  <Flame className="w-4 h-4" />{s} <span className="opacity-40">★</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 brutal-border bg-white px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-[#FF2A2A] blink" />
              Živé nabídky · Aktualizováno právě teď
            </span>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold leading-[0.95] tracking-tighter uppercase">
              Bleskové <span className="text-[#FF2A2A]">slevy</span>,
              <br />
              dokud <span className="bg-[#FFD600] px-2 inline-block">vyprší čas</span>.
            </h1>
            <p className="text-lg text-zinc-700 max-w-xl">
              Ulovte nejlepší kupóny od oblíbených značek dříve, než vyprší. Kliknutím získáte QR kód a slevu uplatníte na pokladně.
            </p>
            <div className="relative max-w-xl">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <input
                data-testid="search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") setSearchTerm(search); }}
                placeholder="Hledat slevy (např. 'Káva', 'Boty')..."
                className="w-full bg-white brutal-border brutal-shadow rounded-full pl-14 pr-32 py-4 text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#FF2A2A] transition-all"
              />
              <button
                data-testid="search-btn"
                onClick={() => setSearchTerm(search)}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-black text-white font-bold py-2.5 px-5 rounded-full text-sm hover:bg-zinc-800 transition-colors"
              >
                Hledat
              </button>
            </div>
          </div>

          {/* Featured highlight bento */}
          <div className="lg:col-span-5">
            {featured[0] && (
              <Link
                to={`/kupon/${featured[0].id}`}
                data-testid="featured-hero-coupon"
                className="block bg-[#FF2A2A] text-white brutal-border brutal-shadow-lg rounded-2xl overflow-hidden hover:-translate-y-1 transition-transform"
              >
                <div className="grid grid-cols-2">
                  <div className="p-6 flex flex-col justify-between">
                    <div>
                      <span className="inline-block bg-[#FFD600] text-black brutal-border px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest rounded-full">
                        Nejžhavější
                      </span>
                      <h3 className="font-display text-3xl font-extrabold leading-tight mt-3">{featured[0].title}</h3>
                      <p className="text-sm opacity-80 mt-2">{featured[0].merchant}</p>
                    </div>
                    <div className="mt-4">
                      <p className="text-[10px] uppercase font-bold opacity-70 tracking-widest mb-1">Vyprší za</p>
                      <CountdownTimer target={featured[0].expires_at} />
                    </div>
                  </div>
                  <div className="relative h-full min-h-[260px] border-l-2 border-black">
                    <img src={featured[0].image_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                    <div className="absolute top-3 right-3 bg-white text-black brutal-border font-bold px-3 py-1 text-lg rounded-full font-mono">
                      -{featured[0].discount_percent}%
                    </div>
                  </div>
                </div>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center gap-3 overflow-x-auto pb-2 -mx-1 px-1">
          {categories.map((cat) => {
            const Icon = ICONS[cat] || Sparkles;
            const active = category === cat;
            return (
              <button
                key={cat}
                data-testid={`category-filter-${cat}`}
                onClick={() => setCategory(cat)}
                className={`shrink-0 inline-flex items-center gap-2 brutal-border px-4 py-2.5 rounded-full font-bold text-sm transition-all ${
                  active ? "bg-black text-white brutal-shadow-yellow" : "bg-white text-black hover:bg-zinc-100"
                }`}
              >
                <Icon className="w-4 h-4" /> {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight uppercase">
              {category === "Vše" ? "Žhavé slevy" : category}
            </h2>
            <p className="text-zinc-600 mt-1">{coupons.length} {coupons.length === 1 ? "nabídka" : coupons.length < 5 ? "nabídky" : "nabídek"}</p>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs uppercase font-bold tracking-widest text-zinc-500">
            <Flame className="w-4 h-4 text-[#FF2A2A]" /> Aktualizováno živě
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" data-testid="coupons-loading">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 brutal-border rounded-xl bg-zinc-100 animate-pulse" />
            ))}
          </div>
        ) : coupons.length === 0 ? (
          <div data-testid="coupons-empty" className="bg-white brutal-border brutal-shadow rounded-2xl p-12 text-center">
            <h3 className="font-display text-2xl font-bold">Žádné kupóny nenalezeny</h3>
            <p className="text-zinc-600 mt-2">Zkuste jinou kategorii nebo hledaný výraz.</p>
          </div>
        ) : (
          <div data-testid="coupons-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {coupons.map((c) => (
              <CouponCard key={c.id} coupon={c} />
            ))}
          </div>
        )}
      </section>

      {/* CTA */}
      <section className="border-t-2 border-black bg-black text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h3 className="font-display text-3xl sm:text-4xl font-bold uppercase">Nepropásněte žhavou slevu</h3>
            <p className="text-zinc-300 mt-2">Vytvořte si účet a ukládejte si oblíbené nabídky do sekce Moje kupóny.</p>
          </div>
          <Link
            to="/registrace"
            data-testid="cta-register-link"
            className="inline-flex items-center gap-2 bg-[#FFD600] text-black brutal-border font-bold py-3 px-6 rounded-lg brutal-shadow hover:translate-y-1 hover:shadow-none transition-all"
          >
            Registrovat zdarma <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
