# PRD — Kupóny.cz (Marketplace časově omezených slev)

## Original problem statement
"udelej aplikaci kde budes mit kupony a slevy na cas"

## User choices
- Consumer-facing marketplace
- JWT custom auth (email + password)
- QR codes for coupons + categories
- UI in Czech (čeština)

## Architecture
- Backend: FastAPI + MongoDB (motor). JWT auth via httpOnly cookies (bcrypt + PyJWT).
- Frontend: React 19 + react-router-dom v7 + Tailwind + shadcn/ui + qrcode.react + sonner toasts.
- Design: Neo-brutalist (Archetype 4 + Vibrant Play) — black 2px borders, hard solid shadows, accent red `#FF2A2A`, yellow `#FFD600`, Bricolage Grotesque display font, Space Mono for codes/timers.

## User personas
- Konzument: hledá rychlé slevy v okolí, ukládá kupóny, používá QR kód na pokladně.

## Core requirements (static)
- Procházení marketplace s 12+ kupóny.
- Filtr podle kategorií (Vše, Jídlo, Móda, Elektronika, Cestování, Zábava, Krása, Sport).
- Vyhledávání podle názvu, popisu, obchodníka.
- Detail kupónu s QR kódem (blur + reveal), kódem (copy-to-clipboard) a countdownem.
- JWT auth: registrace, přihlášení, odhlášení, „kdo jsem".
- Uložené kupóny: ukládat/odebrat, sekce „Moje kupóny" (chráněná routa).

## Implemented (2026-02-29)
- Backend endpoints: `/api/auth/{register,login,logout,me}`, `/api/coupons{,/{id},/{id}/save}`, `/api/me/saved-coupons`, `/api/categories`.
- Seed 12 kupónů přes 7 kategorií, expirace 3 h až 5 dní.
- Frontend stránky: Marketplace, Detail, Login, Registrace, Moje kupóny + ProtectedRoute.
- Komponenty: Header (s dropdown menu), CouponCard (s ticket dividerem), CountdownTimer (živé tikání), QR reveal.
- Testing agent: 100 % backend i frontend testů.

## Backlog
- **P1**: Sdílení kupónu (Open Graph + odkaz), uplatnění/„use" tracking, kategoriální landing pages, email notifikace o vypršení.
- **P2**: Admin rozhraní pro tvorbu kupónů, geolokace „v okolí", oblíbení obchodníci.
- **P2**: PWA install + push notifikace, dark mode.
- **P2**: Statistiky využití pro obchodníky (placeno → revenue stream).

## Next tasks
- P0: žádné (MVP funguje end-to-end).
- P1 (kandidáti dle priority uživatele): Share kupónu, "Uplatněno" flag s historií, admin CRUD pro merchanty.
