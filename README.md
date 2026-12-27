# Setup
1. supabase.com par free project banayein. SQL Editor mein supabase/schema.sql poora run karein.
2. Authentication settings mein public sign-ups OFF karein.
3. Authentication > Users > Add user (apna email/password). Phir SQL Editor:
   insert into super_admins select id from auth.users where email='YOUR_EMAIL';
4. .env.example ko .env naam se copy karein; Project URL aur anon/publishable key daalein.
   service_role / secret key kabhi frontend mein na daalein.
5. npm install && npm run dev
6. Deploy: GitHub par push, Cloudflare Pages: build "npm run build", output "dist", wahi 2 env variables.

## Stage 2
Supabase > Edge Functions > Deploy new function, naam "create-owner", code: supabase/functions/create-owner/index.ts

## Stage 3
SQL Editor mein supabase/stage3.sql run karein.
Testing ke liye subscription (slug badlein):
insert into subscriptions(restaurant_id,plan) select id,'lifetime' from restaurants where slug='royal-cafe';

## Stage 4
SQL Editor mein supabase/stage4.sql run karein, phir npm install.
QR codes deploy ke BAAD download/print karein (localhost wale QR phone par nahi chalenge).

## Stage 5
SQL Editor mein supabase/stage5.sql run karein, aur "create-owner" function ka naya code dobara deploy karein.

## Stage 6
SQL Editor mein supabase/stage6.sql run karein.

## Stage 7
SQL Editor mein supabase/stage7.sql run karein.

## Update
SQL Editor mein supabase/stage9.sql run karein (stage7 ke baad).

## Payment flow
SQL Editor mein supabase/stage10.sql run karein (stage9 ke baad).

## Prices
SQL Editor mein supabase/stage11.sql run karein (stage10 ke baad).
