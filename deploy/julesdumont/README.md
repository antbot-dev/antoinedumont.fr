# julesdumont.lol (Vercel)

Vercel project `julesdumont-lol` (team antbots-projects), root directory `deploy/julesdumont`.
It serves `public/secret-santa/` (page, admin, og.jpg) at the root of https://julesdumont.lol/ and
proxies `/api/secret-santa.php` to https://antoinedumont.fr/api/secret-santa.php (Cloudflare Worker),
so the browser stays on one site. Everything is noindex. Remove in January 2027 with the Secret Santa.
