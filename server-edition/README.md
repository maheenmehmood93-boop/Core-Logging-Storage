# Core shed register (self-hosted)

Drill core storage register: intake, rack positions, process history, shed checks, reports.

**Labels and scanning.** Open the app by its network address (not 127.0.0.1) before printing, because the QR code
holds that address. Keep the address stable. Live camera scanning needs HTTPS with a certificate the devices trust.
Print at 100% scale with browser headers and footers off.

**Confidential.** Keep this repository private. Never commit the `data/` folder, certificates or exports.

## For IT
Needs Python 3.9+ and nothing else. No internet access is required.

1. Create users (password is prompted):
   `python server.py adduser maheen --role admin`
2. Test on the server itself:
   `python server.py run` then open http://127.0.0.1:8443
3. Serve the local network (HTTPS required):
   `python server.py run --host 0.0.0.0 --cert cert.pem --key key.pem`
4. Schedule a daily backup to a separate, access-controlled location:
   `python server.py backup /path/coreshed-YYYY-MM-DD.db`

| Role | Can do |
|---|---|
| viewer | Read dashboard, reports, export and print tags (exploration team) |
| editor | Also record intake, movements, process steps, shed checks, and coarse reject and pulp storage |
| admin | Also set up racks, void records, and record disposals and moves of core, rejects and pulps |

**To restore a backup:** stop the server, copy the backup file over `data/coreshed.db`, start the server.
Rehearse this once before relying on it.

Run it as a low-privilege service account, restrict the `data/` folder to that account, limit the port
to the company network or VPN, and enable disk encryption on the host.

## Security notes
- Passwords are salted and hashed (PBKDF2). Sessions expire after 10 hours. Repeated failed sign-ins are throttled.
- Every change is written to an append-only audit table with the signed-in user's name. Someone with access to the server's files could still alter it.
- Review the code before production use. It has not had an independent security test, and has no single sign-on.

## Third-party code
qrcode-generator (MIT), jsQR (Apache-2.0), Barlow fonts (SIL OFL), all bundled in `static/`.
