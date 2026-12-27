# Deploy (free)
1. Naye Supabase project mein SQL Editor: schema.sql, phir stage3 se stage7 tak, isi order mein, ek-ek baar.
2. Sign-ups OFF, apna super admin banayein (README), Edge Function "create-owner" deploy karein.
3. GitHub par project upload karein (.env nahi). Cloudflare Pages: build "npm run build", output "dist", env: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.
4. Live hone ke baad QR download karein.

# Test (har line par tick karein)
[ ] 2 restaurants, 2 alag owner logins
[ ] Owner A, /edit/ aur /orders/ mein B ki id daale: B ka private data na dikhe, save na ho
[ ] Login ke bina /admin na khule; owner ko /admin na mile
[ ] Naam/logo badalne ke baad purana QR chale
[ ] Menu dono restaurants mein alag
[ ] QR se sahi table; order; manager ko live alert
[ ] Waiter ko sirf apne assigned orders
[ ] Bill total sahi; PDF; WhatsApp
[ ] Code dobara ya doosre restaurant par na chale; trial dobara na mile
[ ] Expiry (test): update subscriptions set expires_at=now()-interval '1 day' where restaurant_id='ID';
    public menu band, renewal message dikhe, data safe
[ ] Monthly 30 din, yearly 365 din, lifetime no expiry
[ ] Mobile aur desktop dono par check

## Update
SQL Editor mein supabase/stage9.sql run karein (stage7 ke baad).

## Payment flow
SQL Editor mein supabase/stage10.sql run karein (stage9 ke baad).

## Prices
SQL Editor mein supabase/stage11.sql run karein (stage10 ke baad).
