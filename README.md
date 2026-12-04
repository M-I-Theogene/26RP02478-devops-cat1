# HerdHub

A full-stack dairy-cooperative management system built with Node.js, Express, and EJS. Track herd health, milk production, inventory, and sales in one dashboard.

This DevOps CAT 1 coursework adaptation is maintained by M-I-Theogene. The original source copyright and license notices are preserved in [LICENSE.md](LICENSE.md).

---

## Features

- **Herd & Health** — Manage 47+ animals, track health records, vaccinations, treatments
- **Milk Production** — Log AM/PM yields, quality checks, 7-day trends
- **Inventory & Feed** — Track feed stock, supplies, low-stock alerts, weekly consumption charts
- **Sales & Accounting** — Record sales, expenses, profit tracking, expense breakdown charts
- **Settings** — Farm configuration, notification preferences

## Tech Stack

- **Server:** Node.js + Express (EJS server-side rendering)
- **Database:** PostgreSQL, accessed through `node-postgres`
- **Charts:** Chart.js 4.4.0
- **UI:** Custom design system — Plus Jakarta Sans + Inter, emerald brand palette

## Quick Start

```bash
# Clone the exam repository
git clone https://github.com/M-I-Theogene/26RP02478-devops-cat1.git
cd 26RP02478-devops-cat1

# Install application dependencies
npm install

# Configure PostgreSQL and create the database role before starting manually.
# For an existing installation, import the legacy SQLite file at server/dairy-pro.db first.
# Set DATABASE_URL for this shell before starting:
# export DATABASE_URL='postgresql://<database-user>:<password>@localhost:5432/herdhub'
npm run dev

# Open http://localhost:3000
```

Sign in at `http://localhost:3000/login` with the default credentials:

- **Username:** `admin`
- **Password:** `admin123`

The dashboard and API require sign-in. Use **Sign out** in the sidebar to end your session. These shared, hard-coded credentials are intended only for local/demo use; do not expose this app to the public internet with them.

HerdHub is configured for a dairy cooperative in Musanze District, Rwanda, and displays money in Rwandan francs (RWF). The existing SQLite installation was converted once using an approximate rate of **1 USD = 1,478.45 RWF**, the midpoint of the National Bank of Rwanda's published USD buying/selling rates on 4 December 2026 ([exchange-rate source](https://www.bnr.rw/exchangeRate)). Historical exchange rates vary; converted values are approximate. The PostgreSQL importer preserves these RWF values and does not convert currency again.

The app requires `DATABASE_URL` to connect to PostgreSQL. The SQLite file at `server/dairy-pro.db` is retained as the source for one-time imports. Set `SQLITE_DB_PATH` if that file is stored elsewhere. The import refuses to write into a PostgreSQL database that already contains data, preserves existing row IDs and RWF amounts, and leaves the SQLite source file unchanged. Run the import before starting the app so startup seeding does not populate the PostgreSQL tables first. Login sessions are not imported, so users must sign in again.

The Ubuntu WSL exam deployment is managed by `systemd`, which reads the protected database configuration and starts HerdHub as `herdhub-svc`. Manage that deployment with:

```bash
sudo systemctl status herdhub
sudo systemctl restart herdhub
sudo journalctl -u herdhub --since today --no-pager
```

Do not run `npm start` while the systemd instance is using port 3000. A manual `npm start` from the source checkout is a separate foreground run: it needs `DATABASE_URL` in the current shell and a free port. Without `DATABASE_URL`, startup intentionally fails with `DATABASE_URL must be set to connect to PostgreSQL`; the service's protected environment is not automatically inherited by your interactive shell.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start with nodemon (auto-reload) |
| `npm start` | Production start |
| `npm run seed` | Re-seed the database |

## Linux Administration Lab

The Linux administration files are under `ops/linux/` and `ops/systemd/`. For the exam, run the Linux commands in your own Ubuntu WSL or VM, not in Docker and not on a shared or production server:

```bash
sudo bash ops/linux/provision-users.sh "$USER"
sudo bash ops/linux/configure-wsl-permissions.sh
sudo bash ops/linux/setup-wsl-herdhub-service.sh
sudo bash ops/linux/configure-wsl-network.sh
```

The first script adds your existing Linux account to `herdhub-ops`, creates a non-login `herdhub-svc` service account, and creates a private `/var/lib/herdhub` data directory. It is safe to rerun. The second script creates harmless example configuration and log files there, applies service ownership and restrictive permissions, and checks access for the service and operator accounts. It refuses to overwrite existing files.

`setup-wsl-herdhub-service.sh` creates a local PostgreSQL role/database using peer authentication, stages the app in `/opt/herdhub`, imports the existing RWF SQLite data without changing the source, installs the hardened systemd unit and starts the service. It refuses to overwrite an existing app, environment file, source backup, service unit, database, or database role. The app environment file is owned by `root:herdhub` with mode `640`; no database password is stored because the service connects over the local PostgreSQL socket as the matching non-login OS/database account. For the exam network plan, the WSL service binds only to `127.0.0.1:3000`; PostgreSQL uses a local Unix socket and is not exposed on the network. The WSL interface uses its dynamically assigned address for host identification/connectivity evidence, not as the HerdHub bind address. `healthcheck.sh` probes HerdHub's unauthenticated `/healthz` endpoint, including its PostgreSQL connection; set `HERDHUB_HEALTH_URL` or pass a URL to target a different deployment.

## Version Control

The exam repository is [26RP02478-devops-cat1](https://github.com/M-I-Theogene/26RP02478-devops-cat1). Keep `main` as the integration branch, create a short-lived branch for a change, commit it, and merge it back after verification. Example workflow:

```bash
git switch -c docs/git-workflow
git add README.md
git commit -m "Document Git branch workflow"
git switch main
git merge --no-ff docs/git-workflow
git push -u origin main
```

## Project Structure

```
HerdHub/
├── server/
│   ├── index.js          # Express entry point
│   ├── db.js             # PostgreSQL pool and schema
│   ├── migrate-sqlite-to-postgres.js # One-time existing-data import
│   ├── seed.js           # Database seeder
│   └── routes/           # API routes (herd, milk, inventory, sales, expenses, settings)
├── ops/linux/            # Linux and WSL service/network administration scripts
├── ops/systemd/          # Hardened HerdHub systemd service definition
├── views/                # EJS templates (dashboard, herd, milk, inventory, sales, settings)
├── public/assets/        # CSS, JS, static files
└── package.json
```

## Database

Auto-created on first run with seed data:
- 47 animals (Milking, Dry, Pregnant, Calves)
- 6 health records
- 14 milk records
- 6 inventory items
- 5 sales records
- 5 expense records

## License

MIT License — see [LICENSE.md](LICENSE.md)

## Project ownership and license

HerdHub is the project name used for this coursework adaptation. Original source copyright and attribution are retained in [LICENSE.md](LICENSE.md).
