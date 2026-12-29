# Private launch

A runbook for putting Deeksha on the TrueNAS host for two people. It needs no earlier experience with servers. Do the steps in order. Each ends with a check. **Go** means continue. **Stop** means do not continue before it is solved.

**State on 28 December 2026: synthetic rehearsal only.** The NAS runs FIX-05 (91574f2). The synthetic NAS stack listens on loopback only. A tunnel address leads to it behind [the certificate gate](#the-certificate-gate). Until every item under [Still blocking](#still-blocking) is done, use only made-up records. [NAS.md](NAS.md) explains the limits and how to compare with Immich.

| I want to                                            | Go to                                        |
| ---------------------------------------------------- | -------------------------------------------- |
| Install for the first time                           | [Part A](#part-a-first-installation)         |
| Install a newer version                              | [Part B](#part-b-update)                     |
| Go back to the version before                        | [Part C](#part-c-rollback)                   |
| Back up, or test a backup                            | [Part D](#part-d-backup)                     |
| Bring everything back after a loss                   | [Part E](#part-e-disaster-recovery)          |
| Reset a password, begin again with an empty database | [Part F](#part-f-password-and-starting-over) |
| Find out what an error means                         | [Part G](#part-g-when-something-is-wrong)    |

## What was tried, and where

| Mark            | Meaning                                                                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| No mark         | The command ran on 27 December 2026 on a Linux cloud machine: Docker 29, PostgreSQL 17, the real image, the limits of `compose.yaml`, made-up data |
| **[never ran]** | Written from documentation. Read it twice, and expect to adapt it                                                                                  |

Windows Docker Desktop rehearsal passed on f59b72c with two synthetic accounts, restart, container replacement, rollback, backup and restored sign-in. The synthetic NAS deployment passed restart, invitation and local restore checks. The certificate gate was checked from the PC, and the owner reports that one iPhone works. The full iPhone list (A8) is open. In the cloud a small test proxy with a test certificate stood in for the real one. Sign-in, saving, a 5 MB upload and an export worked through it in Chromium.

### FIX-05 deployment evidence

On 28 December 2026 the versioned image matched the PC checksum. Only the app was recreated after checking the host mount and unchanged Compose. The previous image is tagged deeksha:before-91574f2, with compose.before-91574f2.yaml and backups/before-91574f2-7BVJYG. Use these specific names for rollback. The dump restored into a separate database with matching totals of 3 accounts, 104 entries and 95 records. On that copy the deployed code passed two-account Create privacy, session mismatch rejection and JSON export checks. The temporary database was removed. Live counts stayed unchanged.

The hostname served the new bundle and returned 200 with the Windows certificate and 403 without one. No restart or OOM observed. App and database used about 47 and 48 MiB after checks. Immich containers healthy. Confirm the enabled nightly job actually writes a new archive after 03:30 IST on 29 December.

## Still blocking

1. FIX-05 deployed. Reload all earlier tabs to use the new export and Create contracts.
2. Keep real records out until the three synthetic accounts are retired. The NAS rehearsal verified a third invitation, private entries, restart and a separate restore.
3. The certificate gate on the other devices (A6). It is on again since 28 December 2026: a request without a certificate got `403`. Windows certificate access returned 200. It must be on before real records.
4. The first scheduled nightly backup (D1). The job is set up and a restore passed (D3), but no scheduled run has been seen yet. The run at 03:30 IST on 29 December is also the first full backup with the new script. No manual one was taken with it.
   - Warnings reach nobody yet: TrueNAS has no mail server and no mail address for root. The owner sets both and sends a test mail.
5. Optional per owner. Immich during a photo import (A9) is outside the expected workload. The other checks there passed.
6. The iPhone list (A8). The owner confirmed that the sign-in page no longer scrolls.

## Before you start

### Values to replace

Commands contain these words in capital letters. Replace the whole word, also inside quotes. Everything else is typed as shown.

| Word        | What it is                                                                                                               | Example                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| `NASUSER`   | Your user name on the NAS                                                                                                | `truenas_admin`                                     |
| `NASNAME`   | Name or address of the NAS in your network                                                                               | `192.168.1.20`                                      |
| `FOLDER`    | Folder for Deeksha on the NAS, on a data pool                                                                            | `/mnt/tank/deeksha`                                 |
| `ADDRESS`   | What you will type in the browser, without `https://` and without a slash. Small letters. With the port if it is not 443 | `deeksha.example.com` or `deeksha.example.com:8443` |
| `COMMIT`    | The version you install, from step A1                                                                                    | `7dbc6dd`                                           |
| `PREVIOUS`  | The version that ran before, from step B1                                                                                | `41a8c9d`                                           |
| `BACKUPDAY` | The day in the name of a backup file                                                                                     | `2026-12-27`                                        |
| `PROXY`     | Name of the container of your HTTPS proxy, if it is one                                                                  | `nginx-proxy-manager`                               |

### Two windows

- **PC**: PowerShell, in the folder with this repository. Docker Desktop is running.
- **NAS**: the shell in the TrueNAS web page (System, Shell), or `ssh NASUSER@NASNAME`. **[never ran]** Names of menus differ between TrueNAS versions. Begin every session on the NAS with:

  ```text
  sudo -i
  cd FOLDER
  ```

  Every command marked NAS expects this. If you are not in `FOLDER`, Compose answers `no configuration file provided`.

### Six rules

1. Never run `docker compose down -v`, `docker volume rm` or any `docker ... prune` on this host. They delete data, also that of Immich.
2. Never type `>` in PowerShell to write a backup. Windows PowerShell turns the bytes into text and the backup is destroyed. Make backups on the NAS and copy the file.
3. Never change `DB_PASSWORD` in `.env` after the first start. PostgreSQL keeps the first one, and the app can then not sign in to it.
4. Never change `postgres:17-alpine` to another number. A new major version needs a dump and a restore.
5. Passwords, `.env` and backups do not belong in Git, chats or mails.
6. Do not change or unset the pool for Apps in TrueNAS while Deeksha is installed. The database probably lies there, and so may the data of Immich. **[never ran]**

### What the NAS needs

- Docker with Compose version 2, and a 64-bit Intel or AMD processor.
- 1 GB for the two images, 1 GB for the database and room for 11 backups. Five years of made-up use by two people took 83 MB in the database, 234 MB on the disk and 2 MB for a backup. Uploads add up to 100 MB for each person, to every backup too.
- 640 MB of memory that Immich does not need at its busiest.
- A correct clock. "Today" comes from the device in Indian time, sessions from the server.

## Part A: First installation

### A1. Check the version on the PC

PC:

```powershell
git status --short
git rev-parse --short HEAD
npm ci
npm run verify
```

- You see: nothing from the first line. Then seven or more letters and digits, which are `COMMIT`. At the end no failed test.
- **Go**: Codex has approved exactly this commit and `npm run verify` passed.
- **Stop**: the first line lists files. Something is changed and not reviewed.

### A2. Build the image on the PC

PC, tested on Windows with Docker Desktop using Linux containers:

```powershell
docker buildx build --platform linux/amd64 --load -t deeksha:local -t deeksha:COMMIT .
docker image inspect deeksha:COMMIT --format "{{.Os}}/{{.Architecture}} {{.Config.User}}"
docker save -o deeksha-image.tar deeksha:local deeksha:COMMIT
Get-FileHash deeksha-image.tar
```

- You see: `linux/amd64 node`, then a long SHA256 value. Keep the window open.
- **Go**: the file `deeksha-image.tar` is there, about 85 MB.
- **Stop**: `Cannot connect to the Docker daemon` or `pipe`: start Docker Desktop, wait until it says running, and try again.

`docker save -o` is safe in PowerShell. `docker save ... > file` is not.

### A3. Make the folder on the NAS and copy the files

NAS, before `cd FOLDER`, since the folder does not exist yet:

```sh
uname -m
docker compose version
docker volume ls --filter name=deeksha
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8787/
mkdir -p FOLDER
chown NASUSER FOLDER
chmod 700 FOLDER
df -h FOLDER
```

- You see: `x86_64`, a version of 2.24 or higher, only the heading `DRIVER VOLUME NAME`, `000`, and enough free space.
- **Stop** if a volume `deeksha_records` is listed: there is an installation already. Use [Part B](#part-b-update).
- **Stop** if there is any number but `000`: something else uses port 8787.

PC **[never ran]**:

```powershell
scp deeksha-image.tar compose.yaml .env.example NASUSER@NASNAME:FOLDER/
```

If `ssh` is switched off on the NAS, copy the three files through a network share instead. On 28 December 2026 the image went over the home network to a receiver on the NAS that accepted one connection, and the SHA256 values matched. Windows line endings in these files do no harm.

NAS:

```sh
cd FOLDER
ls -la
sha256sum deeksha-image.tar
```

- **Go**: the three files are there and the value equals the one from `Get-FileHash`. Capital letters do not matter.
- **Stop**: the value differs. Copy again.

### A4. Settings

NAS. This writes the settings with two random passwords that appear nowhere on the screen. Paste it as one block.

```sh
if [ -e .env ]; then echo "STOP: .env exists already"; else
  secret() { LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 40; }
  umask 077
  sed "s|\r\$||; s|^ORIGIN=.*|ORIGIN=https://ADDRESS|; s|^DB_PASSWORD=.*|DB_PASSWORD=$(secret)|; s|^INVITE=.*|INVITE=$(secret)|" .env.example > .env
fi
ls -l .env
grep ^ORIGIN= .env
grep -cE '^(DB_PASSWORD|INVITE)=[A-Za-z0-9]{40}$' .env
```

- You see: `-rw-------`, your address, and `2`.
- **Go**: the address is exactly what the browser will show: `https://`, small letters, no slash at the end, no `:443`.
- **Stop**: `STOP: .env exists already`. Do not delete it. Find out which installation it belongs to.

### A5. Start

NAS:

```sh
docker load -i deeksha-image.tar
docker compose config --quiet
docker compose config | grep -E '^name:|name: deeksha_records'
docker compose up -d --no-build
sleep 20
docker compose ps
docker compose logs --tail 20 app
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8787/
docker compose port db 5432
```

- You see: two lines `Loaded image`, nothing from the second line, then `name: deeksha` and `name: deeksha_records`. The first start also downloads PostgreSQL. At the end `db` is `Up ... (healthy)`, `app` is `Up`, the log says `Ready on 3000`, and the answer is `200`. The last line shows no address, since the database cannot be reached from outside. It may print an error or `:0`.
- **Go**: all of this.
- **Stop**: `app` says `Restarting`. Look up the message in [Part G](#part-g-when-something-is-wrong).

The NAS deployment uses a named volume backed by a dedicated host directory. Keep the NAS-specific driver options when updating Compose and verify the mount before starting. The project is called `deeksha` in `compose.yaml` itself. The volume is therefore always `deeksha_records`, whatever the folder is called. A copy of the folder under another name uses the same database. It is not a second installation.

### Family access

Registration requires the shared deployment invitation and has no two-account limit. Anyone with that invitation can register until it is rotated. Each person signs in with their own username and password. Sharing household meals is a separate pairing step for two people. Do not expose the database or management interface.

A public tunnel alone would show the login page to anyone. The owner therefore chose a gate in front of it: Cloudflare admits only devices that hold a certificate made for this household, and refuses everything else before it reaches the NAS. The phones need no extra app and no VPN. Usernames, passwords and the invitation stay as they are behind the gate.

### A6. HTTPS

The app listens only on the NAS itself, at `127.0.0.1:8787`, without encryption. A proxy has to stand in front. Without HTTPS nobody can sign in. The proxy must:

1. Serve `https://ADDRESS` with a certificate that the PC and both iPhones trust without a warning.
2. Never show the login page to a device without a household certificate. Do not forward a port in the router. [The certificate gate](#the-certificate-gate) does this.
3. Pass the `Origin` header on unchanged. Most do. The app ignores `X-Forwarded-For` and similar headers.
4. Accept request bodies of 5 MB (5,242,880 bytes). nginx allows only 1 MB unless told.
5. Allow 15 minutes for an answer, for a large export.
6. Compress JSON, JavaScript and CSS. With five years of data a start is almost 2 MB. Compressed it was 0.1 MB in the test.
7. Not cache anything itself, and not add a sign-in page of its own.

**How the proxy reaches the app.** Choose one:

- The proxy runs directly on the NAS or in a container with host networking. Its target is `http://127.0.0.1:8787`.
- The proxy is an ordinary container, as most TrueNAS apps are. For it `127.0.0.1` is itself. Connect it to the network of Deeksha. The target is then `http://deeksha-app-1:3000`. Repeat this after the proxy was updated or created anew:

  ```sh
  docker ps --format '{{.Names}}'
  docker network connect deeksha_default PROXY
  ```

  Do not solve it by changing `127.0.0.1:8787` to `0.0.0.0:8787`. That opens an unencrypted door to the whole network.

For the certificate gate use neither. Its own tunnel container is described below.

#### The certificate gate

Steps 2, 3, 4 and 6 ran on 27 December 2026, from the PC on one network and with a tunnel that existed already. No certificate and a made-up one were refused, a valid one was admitted, and a revoked one was refused at the first check after the revocation. Step 8 ran the same day: the owner installed the certificate on one iPhone and reported that it worked, also from the Home Screen icon. Step 9 is only partly done. Not confirmed: whether Wi-Fi was off, the next-day and restart checks, and other devices. Steps 5 and 7, and step 6 from a network outside home, **[never ran]**. Written from the Cloudflare documentation. The free plan includes [100 client certificates](https://developers.cloudflare.com/ssl/client-certificates/create-a-client-certificate/) and [five custom rules](https://developers.cloudflare.com/waf/custom-rules/). This needs one rule and one certificate for each device. Menu names can differ.

**Keep HTTP/3 off** in the Cloudflare settings of the domain while the gate is used. It was switched off on 28 December 2026, because blocked requests of an iPhone had come over HTTP/3. Safari probably sends no client certificate there. That is the likely cause, not a confirmed one.

The order matters. The gate is built and proved shut while nothing stands behind it. Starting the tunnel container is the last step and the only one that makes Deeksha reachable. Leave the DNS records, tunnels and rules that exist already as they are.

**1. Look first.** In the Cloudflare dashboard the domain is Active. No DNS record exists for `ADDRESS`, and no wildcard record or existing tunnel route covers it. One custom rule is free. No existing Skip rule or Access policy covers `ADDRESS`.

**If `ADDRESS` already leads to Deeksha through a tunnel**, the login page is public now. Do steps 2 and 3 at once, then 4 and 6, and skip 5 and 7. In step 6 a valid certificate then gets `200` in place of `530`.

**2. Ask for certificates.** SSL/TLS, Client Certificates, Hosts, Edit: add `ADDRESS`. This makes Cloudflare ask a device for its certificate. It blocks nobody.

**3. Block.** Security, custom rules, a new rule in first place with the action Block:

```text
(lower(http.host) contains "ADDRESS" and (not cf.tls_client_auth.cert_verified or cf.tls_client_auth.cert_revoked))
```

Both halves are needed. A revoked certificate still counts as [verified](https://developers.cloudflare.com/ruleset-engine/rules-language/fields/reference/cf.tls_client_auth.cert_revoked/), so without the second half a lost phone could not be shut out.

**4. Make the certificates.** One for each device, never shared, and one named `throwaway` for the check. On the PC, in Git Bash, in a folder outside this repository:

```sh
export MSYS_NO_PATHCONV=1
openssl req -new -newkey rsa:2048 -nodes -keyout phone-1.key -out phone-1.csr -subj "/CN=phone-1"
```

In Client Certificates choose Add Certificate, then your own private key and CSR. Paste the `.csr` file only. The key never leaves the PC. Choose a long validity, 10 years is the longest offered, and write its last day in a calendar, a month early: on that day the phone is locked out. Save the answer as `phone-1.pem`.

**5. Prepare the tunnel, do not start it.** Networking, Tunnels: make a new tunnel for Deeksha alone, so that it can be stopped without touching anything else. Add a published application: `ADDRESS`, service `http://app:3000`. This also creates the DNS record. If the dashboard insists on a running connector first, stop and find out why. Do not start one before step 6 has passed.

**6. Prove that the gate is shut.** On the PC, in Git Bash, from a network outside home as well, such as the hotspot of a phone:

```sh
code() { curl -s -o /dev/null -w '%{http_code}\n' "$@"; }
code https://ADDRESS/
code http://ADDRESS/
code https://ADDRESS:8443/
code -X POST https://ADDRESS/login
code --cert throwaway.pem --key throwaway.key https://ADDRESS/
code --cert phone-1.pem --key phone-1.key https://ADDRESS/
```

Curl in Git Bash on Windows may not accept `--cert` with two files. On 27 December 2026 a small Node `https` script made the checks with a certificate instead, with a new connection for each request. A Linux machine works too.

- You see: `403` four times, then `530` twice. `530` means that the certificate was accepted and no tunnel is running.
- Revoke `throwaway` in the dashboard, wait a minute and repeat its line. It must now say `403`.
- **Go**: exactly this. In Security, Events the blocked requests name the new rule.
- **Stop**: any other number without a certificate, also `301` or `530`. Something answers before the rule. `403` with a valid certificate means that Cloudflare does not ask for it: check step 2. That is shut for everyone, so it is safe, but unusable.

**7. Open it for one phone, with made-up accounts only.** Set `ORIGIN=https://ADDRESS` in `.env` on the NAS, and add a line `TUNNEL_TOKEN=` with the token of the new tunnel. The token is a password. Beside `compose.yaml` create `compose.override.yaml`, with a fixed version of cloudflared in place of `VERSION`:

```yaml
services:
  app:
    networks: [default, edge]
  tunnel:
    image: cloudflare/cloudflared:VERSION
    command: tunnel --no-autoupdate run
    restart: unless-stopped
    cpus: 0.25
    mem_limit: 128m
    logging:
      driver: local
      options: { max-size: "5m", max-file: "3" }
    environment:
      TUNNEL_TOKEN: ${TUNNEL_TOKEN:?Set the tunnel token}
    networks: [edge]
networks:
  edge:
```

The tunnel reaches the app and not the database, since only the app is in both networks. Compose reads this file by itself. Keep it on the NAS. Then:

```sh
docker compose config --quiet
docker compose up -d
docker compose logs --tail 20 tunnel
```

Repeat step 6 at once. The first four lines and the revoked one must still say `403`. The valid certificate now gets `200`. **Stop** otherwise, with `docker compose stop tunnel`. That line also takes Deeksha off the internet at any other time.

**8. Put the certificate on the phone.** In Git Bash:

```sh
openssl pkcs12 -export -legacy -inkey phone-1.key -in phone-1.pem -name phone-1 -out phone-1.p12
```

Choose a long password. Bring the `.p12` file from the PC to the phone through iCloud Drive or a NAS share, opened in the Files app, never by mail or chat. Do not put the password beside it. Open it there, then Settings, Profile Downloaded, Install. iOS says that the profile is not signed, which is expected here. Afterwards delete the `.p12` and `.key` files everywhere. A lost certificate is replaced by a new one.

**9. One iPhone, before any other.** With Wi-Fi off:

- [ ] A second phone without a certificate sees Cloudflare's block page, not the login page.
- [ ] Safari opens the login page. Note whether it asks which certificate to use, and whether it asks again the next day. If the page is refused right after the installation, close Safari fully and open it again.
- [ ] Sign in, add, tick and remove an entry, upload a picture, export a week.
- [ ] Add to Home Screen, open it from the icon, sign in there once more. Lock the phone, open it the next morning from the icon.
- [ ] Restart the phone and change between Wi-Fi and mobile data. The icon still opens.

**The icon worked on one iPhone.** The owner confirmed on 27 December 2026 that Deeksha opens from the Home Screen icon with the certificate. The iOS version was not noted. The next day, a restart and further devices are still open. Apple does not document whether a page opened from the Home Screen sends the certificate. [One report](https://github.com/get-bb/bb/issues/8667) says it works and [an older discussion](https://github.com/home-assistant/iOS/discussions/1788) has both answers. If it fails on another device or after an update, use a Safari bookmark. If that is not good enough, stop here and choose another gate. Do not weaken the rule.

**Go**: everything above for two days. Then make a certificate for each other device. A PC needs one too, or it sees the block page, also at home.

**A phone is lost.** Revoke its certificate in the dashboard, then reset the password as in [F1](#f1-reset-a-lost-password), which signs it out.

**What remains.** Cloudflare decrypts the traffic to check it and could technically read it. Anyone who can unlock a phone with a certificate reaches the login page, and the Deeksha password still stands there. Whoever controls the Cloudflare account controls the gate, so protect that account with two-factor sign-in. Cloudflare gives up on an answer that does not begin within about two minutes, which matters only for a very large export.

#### Without the internet

For use only at home or over your own VPN, a local proxy does the same without Cloudflare.

**Worked example [never ran]**: Nginx Proxy Manager as a container on the NAS, and a domain of your own.

1. In the DNS of the domain, or in your router, let the name point to the private address of the NAS, such as `192.168.1.20`. Some routers refuse private addresses in public DNS (rebind protection). Allow the name there.
2. In Nginx Proxy Manager request a Let's Encrypt certificate for the name with a DNS challenge. It works without opening a port.
3. Connect the container as above. Add a proxy host: the name, scheme `http`, forward host `deeksha-app-1`, port `3000`, caching off.
4. Under SSL choose the certificate and Force SSL. Under Advanced paste:

   ```nginx
   client_max_body_size 6m;
   proxy_read_timeout 900s;
   proxy_send_timeout 900s;
   gzip on;
   gzip_proxied any;
   gzip_types application/json text/javascript text/css;
   ```

5. If TrueNAS itself uses port 443, the proxy has another one. Then the port belongs in `ADDRESS`, and in `ORIGIN`.

**Check**, on the NAS or any Linux machine. Behind the certificate gate add `--cert phone-1.pem --key phone-1.key` to each `curl`, before the key is deleted:

```sh
curl -s -o /dev/null -w '%{http_code}\n' https://ADDRESS/
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Origin: https://ADDRESS' -H 'Content-Type: application/json' -d '{}' https://ADDRESS/login
head -c 5242880 /dev/zero | curl -s -o /dev/null -w '%{http_code}\n' -H 'Origin: https://ADDRESS' -H 'Content-Type: application/octet-stream' --data-binary @- 'https://ADDRESS/media?name=check'
```

| Answers                       | Meaning                                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| `200`, `400`, `401`           | **Go.** The proxy works, the address matches, and 5 MB get through. Nothing was stored                    |
| `000`                         | No connection, or the certificate is not trusted. Run the first line with `-v` instead of `-s` to see why |
| `502` or `504`                | The proxy does not reach the app. Check the target, and `docker compose ps`                               |
| `403` on every line           | The certificate gate refused you. Add the certificate                                                     |
| `403` on the second line only | `ORIGIN` in `.env` is not this address, or the proxy changes the `Origin` header                          |
| `413` on the third line       | The proxy allows less than 5 MB                                                                           |

Then open `https://ADDRESS` on the PC and on both phones. **Stop** at any certificate warning. Do not click it away.

### A7. Try it with made-up accounts

1. Show the invitation: `grep ^INVITE= .env` on the NAS.
2. On two devices choose Use invitation. Enter a name of two or more letters or digits, a password of 12 or more characters, and the invitation. After six tries for one name in a minute the app refuses for up to a minute.
3. One person opens More, Meals and chooses Start a household, then Invite your partner. Send the link in a private message. It works once, for one day. The other opens it on a device that has the certificate, signs in with their own account and chooses Join. Typing the code under I have a code does the same.
4. **Apart.** Each writes a task, a food log and a symptom with a word that nobody else uses, and removes one task. Each searches for the other's words and looks at Removed entries, Health and Progress. Each uses Export week in Progress and searches the file. Only shared meals and groceries of the other may appear.
5. **Together.** A shared meal and a grocery tick show for both within about ten seconds.
6. **Signed out.** Sign out on one device. Back shows no private data after a reload.
7. **Restart.** Note three entries. Then on the NAS, one after the other, and reload the page after each:

   ```sh
   docker compose restart
   ```

   ```sh
   docker compose down
   docker compose up -d --no-build
   ```

`Network deeksha_default Resource is still in use` after `down` is normal when the proxy is connected to it.

- **Go**: nothing of the other appears, and after each restart all is there and you are still signed in.
- **Stop**: anything private of the other shows. Run `docker compose stop` and report it.

Restart the whole NAS once at a quiet time. Both containers have to come back by themselves. **[never ran]**

### A8. PC and iPhone

PC, in Edge and Chrome:

- [ ] Light and dark. No certificate warning.
- [ ] Add, open, remove, Undo and restore with the keyboard alone.
- [ ] Leave the page open over midnight. Today shows the new day.
- [ ] The export downloads a file that opens as JSON.

iPhone, in Safari, on both phones. Safari was never tested, so look closely:

- [ ] Sign in, and still signed in the next morning. After seven days the password is asked again.
- [ ] The bottom bar is not covered by Safari's own bar or the home indicator, also with the keyboard open.
- [ ] Date and time fields, and numbers with a decimal comma or point.
- [ ] Lock the phone on Today in the evening and unlock it in the morning: the new day. The same with a half-written entry: it is still there, and the day follows after saving.
- [ ] Remove a task, tap Undo. Remove it again, restore it from Removed entries.
- [ ] Tick groceries together with the other phone, and once in a shop with a weak connection.
- [ ] Add to Home Screen opens the page. You may have to sign in there once more.

### A9. Memory and Immich

NAS, a few times, also while Immich is importing photos:

```sh
docker stats --no-stream deeksha-app-1 deeksha-db-1
docker inspect -f '{{.Name}} restarts={{.RestartCount}} out-of-memory={{.State.OOMKilled}} memory={{.HostConfig.Memory}} cpu={{.HostConfig.NanoCpus}} log={{.HostConfig.LogConfig.Type}}' deeksha-app-1 deeksha-db-1
```

- You see: `restarts=0 out-of-memory=false`, memory `268435456` and `402653184`, cpu `500000000`, log `local`.
- In the cloud, with two people and five years of data, the app held 44 MB and at most 73 MB. PostgreSQL held 22 MB and at most 112 MB. With a restore or a long history it can climb to its limit of 384 MB. That is file cache, which it gives back. Only a restart or `out-of-memory=true` is a problem. Both used under 1% of a processor when idle, and 6% and 12% while two people worked without a pause.
- **Go**: as above, and Immich feels the same as with Deeksha stopped. [NAS.md](NAS.md#compare-with-immich) says how to compare.
- On the NAS on 28 December 2026, when busy: the app about 65 MB, the database about 45 MB, no restarts and no out-of-memory. The ping of Immich stayed under 1 ms while Deeksha was busy. Not tried during a photo import.
- **Stop**: Immich slows down, a container restarts or memory runs out. Run `docker compose stop`.

### A10. Go live

1. Set up the nightly backup (D1), check its location (D2) and restore it into a separate database on the NAS (D3).
2. Clear the made-up accounts ([F2](#f2-start-over-with-an-empty-database)).
3. Each person creates the real account, with a password from a password manager. Nobody can recover it in the app. The owner can reset it ([F1](#f1-reset-a-lost-password)).
4. Set up the household as in A7. Look through the templates in Planner (Edit template) before confirming the first week.
5. Replace the invitation. Anyone who knows the old one and reaches the page could make an account:

   ```sh
   sed -i "s|^INVITE=.*|INVITE=$(LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 40)|" .env
   docker compose up -d --no-build
   ```

6. Run the backup once more and restore it once more.
7. Only now remove the backups with made-up data: the first synthetic dump, and every daily, weekly and `before-` file from before step 2. List them with `ls -l backups`, compare the dates, and delete them by name. This cannot be undone. The script never deletes the synthetic dump by itself. From here on, a rollback needs a copy made after step 2.
8. Keep the previous way of planning for a week beside Deeksha. Import older history only after that.

## Part B: Update

Data, accounts, `.env` and the folder stay. Pages that are open have to be reloaded afterwards.

**The update to 04D (Meals with photos) has an order.** The nightly script from before would write the photos into the normal dump, where anyone who opens the file can see them.

1. Check the scheduled run of 29 December, 03:30 IST, first (D1). Do not change the script before that.
2. Do [D5](#d5-photos-of-food), steps 1 to 3: the key, the certificate and the new script. The new script also works with the app from before.
3. Then update the app with B1 to B4.

### How requests reach a new release

The PC builds a versioned Linux image and transfers the archive to the NAS. Docker loads it and Compose runs the app tagged deeksha:local. Cloudflare routes the public hostname to a tunnel. Its connector forwards to the configured local HTTP endpoint (A6). Docker resolves service names on a shared network. The image tag selects what runs, while the endpoint determines where traffic goes. Keep the route stable across upgrades and verify the deployed image and public asset version separately.

### B1. Note what runs now

NAS:

```sh
docker compose ps
docker image ls deeksha
docker image inspect deeksha:local -f '{{.Id}}'
docker compose exec -T db psql -U deeksha -c "SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM entries) entries, (SELECT count(*) FROM records) records"
cp -p compose.yaml compose.previous.yaml
```

- You see: the version that has the same image ID as `local`. It is `PREVIOUS`. Write it down, with the three counts.
- The last line keeps the settings of the version that runs now. Run it once, before B3 copies the new ones.
- **Stop** if `local` is the only tag. Give the running version a name first: `docker tag deeksha:local deeksha:PREVIOUS`, with a word such as `before`.

### B2. Back up

Pause edits until B4 passes. In FOLDER on the NAS, outside the nightly backup window, run the installed D1 script. Keep a separate NAS-only rollback file because another run replaces today's daily dump. The following shell block stops on error and prints the verified path only on success.

```sh
(
  set -eu
  umask 077
  # 75 means a good backup in a folder that is over its size limit.
  sh backup.sh || [ $? -eq 75 ]
  daily="backups/deeksha-$(date +%F).dump"
  test -s "$daily"
  rollback=$(mktemp "backups/before-COMMIT-$(date +%Y%m%d-%H%M%S)-XXXXXX")
  cp "$daily" "$rollback"
  docker compose exec -T db pg_restore -f /dev/null < "$rollback"
  printf 'Verified rollback file %s\n' "$rollback"
)
```

**Stop** on any error or missing confirmation. Record the printed path for Part C. Keep the name as it is: `COMMIT` is the short commit in small letters, 7 characters or more. The nightly run keeps the newest two readable copies, so this one and the one before.

### B3. Build and copy

Do A1 and A2 on the PC with the new version. Then copy, PC **[never ran]**:

```powershell
scp deeksha-image.tar NASUSER@NASNAME:FOLDER/
scp compose.yaml NASUSER@NASNAME:FOLDER/compose.candidate.yaml
```

Compare the SHA256 values as in A3. Keep the existing `.env`, overrides and live `compose.yaml`. The candidate is for comparison only. On the NAS run:

```sh
diff -u compose.yaml compose.candidate.yaml
```

Differences are expected. Apply only required service changes to the live file by hand. Keep the project name, loopback port, resource limits and host directory binding. Stop if unsure.

### B4. Start the new version

NAS:

```sh
diff -u compose.previous.yaml compose.yaml
docker compose config --quiet
docker compose config --format json | python3 -c 'import json,sys; c=json.load(sys.stdin); print(c["name"], c["volumes"]["records"], c["services"]["db"]["volumes"])'
docker volume inspect deeksha_records --format '{{.Options}}'
docker inspect deeksha-db-1 --format '{{range .Mounts}}{{.Name}} {{.Destination}}{{end}}'
```

**Stop before starting** on errors, unexplained differences or missing settings. Confirm project `deeksha`, volume `deeksha_records`, the same database mount destination and the same bind device `FOLDER/postgres` in both the resolved configuration and the existing volume. Never recreate the volume to clear a mismatch. Only then run:

```sh
docker load -i deeksha-image.tar
docker compose up -d --no-build
sleep 20
docker compose ps
docker compose logs --tail 20 app
docker compose exec -T db psql -U deeksha -c "SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM entries) entries, (SELECT count(*) FROM records) records"
```

- You see: the differences in settings, if any. Then as in A5, and the counts from B1 or slightly more if someone was writing.
- The page is away for some seconds. In the cloud it took 13 seconds from ENG-07 with five years of data, ten of them for the old version to stop. Versions from this one on stop in under a second.
- **Go**: reload the page. You are still signed in and see yesterday's entries.
- **Stop**: anything else. Go to [Part C](#part-c-rollback).

After **Go**, remove the rollback copies of older versions. The first line only lists them:

```sh
sh backup.sh --dry-run
sh backup.sh --rotate-only
```

The app extends its tables at each start. There is no separate command. If it is interrupted, by a power cut for instance, start it again. It continues without loss or duplicates.

| From                       | What changes in the database                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ENG-07                     | One empty column, `entries.removed`, and one index. No row is rewritten                                     |
| Before ENG-07              | Eight more indexes. Under a second for five years of data in the cloud                                      |
| The first planner versions | Entries move to a table of their own. Those versions cannot read the result, so going back needs the backup |

## Part C: Rollback

For any database rollback use the exact verified B2 file in place of `backups/deeksha-BACKUPDAY.dump` in D3. A newer daily file may already contain the new schema. Stop if the rollback copy cannot be verified.

**To the version before.** Nothing is restored and nothing is lost. NAS:

```sh
docker image ls deeksha
docker tag deeksha:PREVIOUS deeksha:local
cp -p compose.previous.yaml compose.yaml
docker compose up -d --no-build
sleep 20
docker compose ps
```

- **Go**: as in B4. Reload open pages.
- ENG-07 shows removed entries again. They are hidden again after the next update.
- To go forward again: `docker tag deeksha:COMMIT deeksha:local` and the same `up` command.

**To a version from before a data move, or after damaged data.** The backup from before the update has to be restored, and the old version has to be chosen before the app starts. Otherwise the new version changes the restored data again. What was written since the backup is lost. If the app still answers, use Export week first. It is for reading only. NAS, first the first three lines of D3 with that backup, then:

```sh
docker compose stop app
docker compose exec -T db psql -U deeksha -d postgres -c "ALTER DATABASE deeksha RENAME TO damaged" -c "ALTER DATABASE restored RENAME TO deeksha"
docker tag deeksha:PREVIOUS deeksha:local
cp -p compose.previous.yaml compose.yaml
docker compose up -d --no-build
docker compose exec -T db rm /tmp/restore.dump
```

If the data is damaged but the version is fine, leave out the two lines with `PREVIOUS` and `compose.previous.yaml`. That is D4.

**Immich suffers.** `docker compose stop` in this folder only.

## Part D: Backup

A backup holds both accounts, the household and uploaded exercise files. It is not encrypted. Photos of food are not in it. They have encrypted files of their own, see [D5](#d5-photos-of-food). It does not hold `.env`, which is not needed for a restore. TrueNAS snapshots of a running database are an extra, not a replacement.

### D1. Every night, on the NAS

The script is [scripts/backup.sh](../scripts/backup.sh). It keeps seven daily backups, four Sunday backups and the newest two rollback copies from B2. With the owner's approval, the version from 775ce98 was installed on the NAS on 28 December 2026 at 16:22 IST. `--rotate-only` ran there and deleted the six older rollback copies. The newest two, the daily backup of that day and the synthetic copy remain. The script from before is beside it as `backup.old.sh`. The steps below are for the next version.

Put the file into FOLDER on the NAS as `backup.new.sh`, with Unix line endings. Compare `sha256sum backup.new.sh` with the value from the PC. Then, in FOLDER:

```sh
sh backup.new.sh --dry-run
```

- You see: every file that a rotation would delete now, or nothing. **Stop** if a name on the list should stay.

```sh
if [ -f backup.sh ]; then cp -p backup.sh backup.previous.sh; fi
mv backup.new.sh backup.sh
sh backup.sh
ls -l backups
```

| Files in `backups`                                           | Kept                                                                            |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `deeksha-DATE.dump`                                          | The newest 7 by date in the name                                                |
| `weekly-DATE.dump`                                           | The newest 4 by date in the name                                                |
| `before-COMMIT`, with or without a suffix and `.dump`        | The newest 2 readable ones by modification time, and everything newer than them |
| `photos-DATE.NUMBER-of-TOTAL.cms`                            | The newest 2 dates, each with all its parts                                     |
| Anything else: `synthetic-*`, restored files, folders, links | Never touched. They count towards the size                                      |

A new backup that fails or cannot be read deletes nothing. If fewer than two rollback copies are readable, none of them is deleted. Above 5 GB (5,000,000,000 bytes) for all files together, the script prints a warning with the largest files and ends with code 75. The backup itself is kept then. The same code and `PHOTOS ARE NOT BACKED UP` mean that only the photos are missing.

- You see: `Backup written: deeksha-BACKUPDAY.dump` and a file that is not empty. A second run on the same day replaces the first.
- **Stop**: `Backup written` is missing. There is no new backup then. With that line, read the warnings.

**Every night.** Set up on 28 December 2026 for 03:30. The earlier script worked when run by hand. The new one has only rotated so far. The first scheduled run has not been seen yet. The job hides standard output but not errors, and no mail can leave until the mail setup below is done. In the TrueNAS web page: System, Advanced Settings, Cron Jobs, Add. Command `sh FOLDER/backup.sh`, user `root`, a time outside the photo import. Leave **Hide Standard Output** and **Hide Standard Error** both unticked: TrueNAS [mails only what is not hidden](https://www.truenas.com/docs/scale/25.10/scaletutorials/systemsettings/advanced/managecronjobsscale/), to the account that runs the job. That account needs a mail address and TrueNAS needs a working mail setup, so send a test mail once. All warnings go to standard error. If the nightly mail becomes a nuisance, hide standard output only. Look at `ls -l backups` the next morning, and once a week after that. Nothing in Deeksha warns you when backups stop, and no mail comes when the job does not run at all.

### D2. NAS-local retention

**Claude handoff for OPS-01.** Version 775ce98 is recorded as installed. Before any manual backup or D5 upgrade, verify the first scheduled archive and its timestamp. Check retention in dry-run mode. Test the threshold on disposable files and verify receipt through configured TrueNAS mail. A warning on stderr alone does not prove delivery. Record the results separately. Preserve synthetic rollback material until cutover.

Keep the database in the persistent records volume and the nightly dumps in FOLDER/backups on the NAS. Check the mounted volume and backup dates before continuing. Store dumps outside both containers and outside the database directory. No off-host copy is planned. These backups help against deletion, a damaged database and a failed update. They do not cover the loss of the pool, which takes the data and all backups with it.

### D3. Restore drill

A backup counts only once it was restored. Do this after the first one, then every three months.

**On the NAS, beside the real data, which stays untouched:**

```sh
docker compose cp backups/deeksha-BACKUPDAY.dump db:/tmp/restore.dump
docker compose exec -T db createdb -U deeksha restored
docker compose exec -T db pg_restore -U deeksha -d restored --exit-on-error /tmp/restore.dump
docker compose exec -T db psql -U deeksha -d restored -c "SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM entries) entries, (SELECT count(*) FROM records) records, (SELECT max(day) FROM entries WHERE status='Done') last_done"
docker compose exec -T db psql -U deeksha -d deeksha -c "SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM entries) entries, (SELECT count(*) FROM records) records, (SELECT max(day) FROM entries WHERE status='Done') last_done"
```

- **Go**: no error, and the two tables agree, apart from what was written since the backup.
- Then remove the copy. Read the name twice, it must be `restored`:

  ```sh
  docker compose exec -T db dropdb -U deeksha restored
  docker compose exec -T db rm /tmp/restore.dump
  ```

Last drill on the NAS: 28 December 2026, the restored copy matched.

The local restore drill ends here. Part E only applies if the backup and deployment files survived the incident.

### D4. Use a backup for real

NAS. First the first three lines of D3, so that the backup is in `restored`. Then swap the two:

```sh
docker compose stop app
docker compose exec -T db psql -U deeksha -d postgres -c "ALTER DATABASE deeksha RENAME TO damaged" -c "ALTER DATABASE restored RENAME TO deeksha"
docker compose up -d --no-build
docker compose exec -T db rm /tmp/restore.dump
```

- **Go**: the page shows the state of that day. Passwords are those of that day too.
- **Stop**: `is being accessed by other users`: a backup is running. Wait and repeat.
- Keep `damaged` until all is checked, a week at least. Then `docker compose exec -T db dropdb -U deeksha damaged`.

### D5. Photos of food

Every night the photos are written to `backups/photos-DATE.NUMBER-of-TOTAL.cms`, encrypted. The NAS has a certificate that can only lock them. Your key opens them, and only you have it. **If you lose the key or its passphrase, nobody can open these backups.** The photos in the app itself do not need it.

Tried on 28 December 2026 on the PC with a throwaway key and 1,000 random pictures of 300 KB in the real PostgreSQL image: written in 57 seconds as two files of 342 MB together, opened, and restored without a difference. The NAS itself **[never ran]**.

**1. Make the key.** PC, in a private folder outside this repository. It asks twice for a passphrase. Make up a new one:

```powershell
& "C:\Program Files\Git\usr\bin\openssl.exe" req -x509 -newkey rsa:4096 -days 36500 -subj "/CN=Deeksha photos" -keyout photo-key.pem -out photo-backup.crt
```

- You see two files. `photo-key.pem` starts with `BEGIN ENCRYPTED PRIVATE KEY`. It stays with you: a copy on a USB stick at home and the passphrase in your password manager. Never on the NAS, in Git, in a chat or in a mail.
- `photo-backup.crt` starts with `BEGIN CERTIFICATE`. It is no secret.

**2. Copy only the certificate** to the NAS, beside `compose.yaml`:

```powershell
scp photo-backup.crt NASUSER@NASNAME:FOLDER/
```

**3. Install the new script** as in D1, after the scheduled run of 29 December was checked. On the NAS `openssl version` must answer with 3 or higher. Nothing has to be installed.

- After the first photo was logged, `sh backup.sh` says `Photos written`.
- **Without the certificate** the normal backup still works. The script then warns `PHOTOS ARE NOT BACKED UP` and ends with code 75, every night.

**4. Open them, once now and then every three months.** Copy the parts of one day to the private folder on the PC. It asks for the passphrase for each part:

```powershell
$openssl = "C:\Program Files\Git\usr\bin\openssl.exe"
Get-ChildItem photos-BACKUPDAY.*.cms | Sort-Object Name | ForEach-Object { & $openssl cms -decrypt -binary -inform DER -in $_.Name -inkey photo-key.pem -out ($_.Name + ".open"); if ($LASTEXITCODE) { Write-Error $_.Name } }
cmd /c "copy /b photos-BACKUPDAY.*.open photos.dump"
```

- **Stop** on any error. A part that was changed or is not complete does not open. All parts that the name counts have to be there.

**5. Restore them.** First the normal backup, as in D3, D4 or E2. It works alone: logs then show an image icon instead of the photo. Copy `photos.dump` to FOLDER on the NAS and add the photos. `restored` is the database from D3. Write `deeksha` after D4 or E2:

```sh
docker compose cp photos.dump db:/tmp/photos.dump
docker compose exec -T db pg_restore -U deeksha -d restored --data-only --exit-on-error /tmp/photos.dump
docker compose exec -T db psql -U deeksha -d restored -c "SELECT count(*) FROM photos"
docker compose exec -T db rm /tmp/photos.dump
rm photos.dump
```

- `duplicate key`: the photos are there already, and nothing was changed.
- Then delete `photos.dump` and the files that end in `.open` on the PC too. They are not encrypted.

A photo that you delete stays in these files until two newer sets were written.

## Part E: Disaster recovery

The NAS or its pool is gone. You have a backup file, `compose.yaml` and `deeksha-image.tar`. The new machine has Docker and has never had Deeksha.

**E1.** Make a folder with the three files and `.env.example`. On a NAS do A3 and A4. The passwords in `.env` may be new ones. For a drill on the PC write `.env` by hand with four lines: `ORIGIN=https://ADDRESS`, `DB_PASSWORD=` and `INVITE=` with 40 letters and digits each. Made-up values will do. Name the file exactly `.env`, not `.env.txt`.

**E2.** Start the database alone, fill it, then start the app. **The order matters.** If the app starts first it creates empty tables, and the restore stops with `already exists`. These commands are the same in PowerShell **[never ran there]**:

```sh
docker load -i deeksha-image.tar
docker compose up -d --wait db
docker compose cp deeksha-BACKUPDAY.dump db:/tmp/restore.dump
docker compose exec -T db pg_restore -U deeksha -d deeksha --exit-on-error /tmp/restore.dump
docker compose exec -T db rm /tmp/restore.dump
docker compose up -d --no-build
```

On the NAS the backup lies in `backups`, so write `backups/deeksha-BACKUPDAY.dump` there.

**E3.** Check:

```sh
docker compose ps
docker compose logs --tail 20 app
docker compose exec -T db psql -U deeksha -c "SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM entries) entries, (SELECT count(*) FROM records) records"
```

- **Go**: `Ready on 3000`, and the counts of the backup.
- `already exists`: the app was started too early. If this installation holds nothing else, do the first two commands of F2, then continue here with `docker compose cp`.
- A drill on the PC ends here, since signing in needs the HTTPS address. Stop it with `docker compose stop`. The volume on the PC then holds private data. If, and only if, this PC never had another Deeksha, remove it there with `docker volume rm deeksha_records` after `docker compose down`.

**E4.** For real: HTTPS as in A6, then sign in with the old names and passwords, then set up D1 at once.

## Part F: Password and starting over

### F1. Reset a lost password

There is no way to do this in the app yet (F29). NAS. Paste the whole block. It asks for the name and twice for the new password, which is not shown and not kept in the history of the shell:

```sh
docker compose exec app node -e '
const { randomBytes, scryptSync } = require("node:crypto");
const { Client } = require("pg");
const input = process.stdin;
const ask = (question, hidden) => new Promise((done) => {
  process.stdout.write(question);
  let text = "";
  input.setRawMode(true);
  input.resume();
  input.on("data", function read(part) {
    for (const key of part.toString()) {
      if (key === "\u0003") process.exit(1);
      if (key === "\r" || key === "\n") {
        input.off("data", read);
        input.pause();
        console.log();
        return done(text);
      }
      if (key === "\u007f") text = text.slice(0, -1);
      else { text += key; if (hidden === false) process.stdout.write(key); }
    }
  });
});
(async () => {
  const name = (await ask("Name: ", false)).trim().toLowerCase();
  const password = await ask("New password, 12 to 150 characters: ", true);
  if (password.length < 12 || password.length > 150) return console.log("Nothing changed. Wrong length.");
  const again = await ask("The same again: ", true);
  if ((password === again) === false) return console.log("Nothing changed. The two differ.");
  const salt = randomBytes(32).toString("hex");
  const digest = scryptSync(password, salt, 64).toString("hex");
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const { rowCount } = await db.query("WITH u AS (UPDATE users SET salt=$2,digest=$3 WHERE name=$1 RETURNING id), s AS (DELETE FROM sessions USING u WHERE owner=u.id) SELECT id FROM u", [name, salt, digest]);
  await db.end();
  console.log(rowCount ? "Changed. This person is signed out everywhere." : "Nothing changed. No account has this name.");
})();
'
```

- **Go**: `Changed.` Sign in with the new password on the phone.
- To see the names: `docker compose exec -T db psql -U deeksha -c "SELECT id, name FROM users"`.
- `input.setRawMode is not a function` or `not a TTY`: run it in the shell itself, not from a script.

This also signs a lost phone out. It changes only the password, no records.

### F2. Start over with an empty database

For clearing the made-up accounts before going live. The old data is set aside, not deleted. NAS:

```sh
docker compose stop app
docker compose exec -T db psql -U deeksha -d postgres -c "ALTER DATABASE deeksha RENAME TO tryout" -c "CREATE DATABASE deeksha"
docker compose up -d --no-build
sleep 20
docker compose exec -T db psql -U deeksha -c "SELECT count(*) FROM users"
```

- You see: `ALTER DATABASE`, `CREATE DATABASE`, and `0` accounts.
- **Go**: the page asks to sign in, and the old names no longer work.
- To undo it, stop the app and rename both back: `deeksha` to `empty`, then `tryout` to `deeksha`.
- After a tested backup of the real accounts: `docker compose exec -T db dropdb -U deeksha tryout`.

A new folder does not start over. See the note in A5.

## Part G: When something is wrong

Look first, on the NAS:

```sh
docker compose ps -a
docker compose logs --tail 40 app
docker compose logs --tail 40 db
df -h FOLDER
```

The log of the app never contains what someone wrote. The log of the database can quote it. Do not send that one to anybody.

| You see                                                                        | Meaning                                                                       | What to do                                                                   |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `required variable ... is missing a value`                                     | A line in `.env` is empty, or you are in the wrong folder                     | A4                                                                           |
| `INVITE needs 16 characters or more`                                           | The invitation is too short                                                   | A10, step 5                                                                  |
| `Require HTTPS through your reverse proxy`, `ORIGIN must be the address alone` | The address in `.env` is not in the form that browsers send                   | Correct `ORIGIN`, then `docker compose up -d --no-build`                     |
| `password authentication failed for user`                                      | `DB_PASSWORD` is not the one of the first start                               | Put the old one back. If it is lost, see below                               |
| `Invalid URL`                                                                  | `DB_PASSWORD` has characters other than letters and digits                    | Same                                                                         |
| `ECONNREFUSED`, `ENOTFOUND db`, `database connection`                          | The database is not there, or was restarting                                  | The app tries again by itself within a minute. If not, read the log of `db`  |
| `No space left on device`                                                      | The disk is full. Saving fails, reading may still work, or the database stops | Make room, outside `deeksha_records`. Then `docker compose up -d --no-build` |
| `pull access denied for deeksha`, `No such image`                              | The image is not loaded                                                       | `docker load -i deeksha-image.tar`                                           |
| `port is already allocated`                                                    | Another program has 8787                                                      | Find it with `docker ps`. Do not stop what you do not know                   |
| Page opens, but signing in says "Could not complete request"                   | Wrong name, password or invitation, or `ORIGIN` does not match                | The second check in A6                                                       |
| "Wait one minute and retry"                                                    | Six tries for this name in a minute                                           | Wait                                                                         |
| Sign-in page although you were signed in                                       | Seven days are over, or the database is not there                             | Sign in. If that fails, look at `ps`                                         |

**`DB_PASSWORD` is lost.** The database container itself needs none. This gives PostgreSQL the one that is in `.env` now. If the last line is missing, `.env` has other characters than letters and digits:

```sh
docker compose up -d --wait db
docker compose exec -T db sh -c 'psql -U deeksha -d postgres -v new="$POSTGRES_PASSWORD"' <<'END'
ALTER USER deeksha PASSWORD :'new';
END
docker compose up -d --no-build
```

A power cut or a killed container needs nothing special. Start with `docker compose up -d --no-build`. What the page showed as saved is there.

## Known limits

- Conflicts are refused, not merged. The second device to save sees the change of the first and tries again. A page shows the changes of another device when you come back to it, not while you look at it.
- Recall ends after day 30 (F17).
- No change or recovery of a password in the app, and no removal of a single account (F29). See Part F.
- The limit of tries counts per name, not per device (AQ-21). Someone in your network can lock a name for a minute at a time.
- Removed entries are kept for good.
- All topics are loaded at the start and grow with use.
- An export that breaks off while it downloads shows only in the browser. It cannot be restored (F19).
- No notifications, no offline use, no monthly recurrence. No warning when a backup fails, except the mail of TrueNAS.
- Photos of food cannot be exported from the app. A photo opens one at a time (04D).
- Uploads for exercises are still there, although the plan is to replace them (02A).
