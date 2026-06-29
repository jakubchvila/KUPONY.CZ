import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Mail, Lock, User as UserIcon, ArrowRight } from "lucide-react";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Heslo musí mít alespoň 6 znaků");
      return;
    }
    setBusy(true);
    const res = await register(email, password, name);
    setBusy(false);
    if (res.ok) {
      navigate("/");
    } else {
      setError(res.error);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white brutal-border brutal-shadow-lg rounded-2xl p-8">
        <div className="text-center mb-8">
          <p className="text-xs uppercase font-bold tracking-widest text-zinc-500">Začněte šetřit ještě dnes</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tighter mt-2">Registrace</h1>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-xs uppercase font-bold tracking-widest text-zinc-600 mb-1.5 block">Jméno</label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                data-testid="register-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white brutal-border rounded-lg pl-10 pr-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-[#FF2A2A]"
                placeholder="Jan Novák"
              />
            </div>
          </div>
          <div>
            <label className="text-xs uppercase font-bold tracking-widest text-zinc-600 mb-1.5 block">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                data-testid="register-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-white brutal-border rounded-lg pl-10 pr-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-[#FF2A2A]"
                placeholder="vase@email.cz"
              />
            </div>
          </div>
          <div>
            <label className="text-xs uppercase font-bold tracking-widest text-zinc-600 mb-1.5 block">Heslo</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                data-testid="register-password-input"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white brutal-border rounded-lg pl-10 pr-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-[#FF2A2A]"
                placeholder="Min. 6 znaků"
              />
            </div>
          </div>

          {error && (
            <div data-testid="register-error" className="bg-[#FF2A2A]/10 brutal-border border-[#FF2A2A] rounded-lg p-3 text-sm font-bold text-[#FF2A2A]">
              {error}
            </div>
          )}

          <button
            data-testid="register-submit-btn"
            type="submit"
            disabled={busy}
            className="w-full bg-black text-white brutal-border font-bold py-3 rounded-lg brutal-shadow-red hover:translate-y-1 hover:shadow-none transition-all disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {busy ? "Vytvářím účet..." : <>Vytvořit účet <ArrowRight className="w-4 h-4" /></>}
          </button>
        </form>

        <p className="text-center text-sm text-zinc-600 mt-6">
          Už máte účet?{" "}
          <Link to="/prihlaseni" data-testid="register-to-login" className="font-bold underline text-black hover:text-[#FF2A2A]">
            Přihlásit se
          </Link>
        </p>
      </div>
    </div>
  );
}
