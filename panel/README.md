# CrackLib Panel — deploy guide (Cloudflare Workers + D1)

## Files

| File | Kaam |
|---|---|
| `worker.js` | Poora backend + website (single file, zero dependency) |
| `wrangler.toml` | Worker config + D1 binding (`crack` DB already filled) |
| `schema.sql` | Tables: users, user_urls, pkgs, hits |

## Deploy (5 min)

```bash
cd panel
npm i -g wrangler
wrangler login

# 1. Tables: kuch karne ki need NAHI — worker pehli request par khud bana +
#    migrate kar leta hai (dashboard console paste fail hota hai to skip karo).
#    Optional manual: wrangler d1 execute crack --file=schema.sql --remote

# NOTE: schema dobara chalane par nayi tables (loaders, refcodes, keys) ban
# jayengi + purane pkgs panel_url me migrate honge. Agar bahut purana test
# data hai to D1 dashboard se tables drop karke fresh schema lagao.

# 2. Secrets set karo (zaroori)
wrangler secret put SESSION_SECRET   # koi lambi random string
wrangler secret put ADMIN_USER       # tumhara admin username
wrangler secret put ADMIN_PASS       # tumhara admin password

# 3. Deploy
wrangler deploy
```

Domain lagana ho to: Cloudflare dashboard → Workers → custom domain add karo.

## URLs

| URL | Kaun |
|---|---|
| `domain.com/` | Landing + user login |
| `/login` | **Yuvi Crack Tool** login — admin id se admin panel, user id se apna dashboard |
| `domain.com/register?ref=CODE` | Register (code auto-fill; admin ka default code bina link ke bharta hai) |
| `domain.com/{username}/` | Us user ka personal panel (login URL auto milta hai) |
| `domain.com/admin` | Sirf tumhara login + full control (users, loaders, referral, hits) |

## Loaders (per user, jitne chahe)

User panel → My Loaders → **loader/lib name + pkg + URL** add karo. Har pkg
par us loader ka URL jayega. Same APK do users me: dono apni key use karein
(device key file) — clash impossible. Bina-key shared pkg par server DENY
karta hai (galat URL kabhi nahi).

## Referral codes (admin)

Admin → Referral: duration dropdown (1/7/30/90 din ya Unlimited) + max uses
ke saath generate karo, ek ko **Default** set karo — wahi register page par
auto-fill hoga. Expiry/uses khatam → code dead.

## Lib ko panel se jodna

1. Panel live hone ke baad `app/src/main/jni/config.h` me:
   ```c
   #define BOOTSTRAP_VALIDATE_URL XOR("http://tumhara-domain.com/api/validate")
   ```
   (http hi rakho — payload waise bhi encrypted hai, aur lib me TLS stack nahi.)
2. AIDE me ek baar build karo → wahi `libCrackLib.so` sab users sab APKs me.
3. User flow: register → apne panel me **URL + package names** save → same lib
   target APK me → lib pkg bhejegi → panel us user ka URL dega.

## Admin kaam (domain.com/admin se, code me kuch nahi)

- Users: search, block/unblock, URL+pkgs edit, delete
- Unclaimed PKGs: lib ne bheja par kisi se juda nahi → user id daal ke assign
- Hits: kaun sa user, kaun sa pkg, kab, kis IP se
- Referral: har user ka code + uske joins, register link copy karke baanto

## Notes

- Passwords PBKDF2-SHA256 (100k) + salt se hash hote hain, plain kabhi store nahi.
- Lib protocol detail: `CRACK LIB/README.md` me "Panel API spec" dekho.
- 200+ users D1 free limits me aaram se (hits row chhoti hai; purana data
  kabhi saaf karna ho to D1 me `DELETE FROM hits WHERE created_at < ...`).
