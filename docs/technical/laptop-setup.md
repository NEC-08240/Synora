# Set up Synora on another laptop

The result is a separate copy with its own data. The two laptops do not sync. Use 16 GB of RAM if you can: low memory
is the main cause of slow or failed pages.

## 1. Install once (admin PowerShell)

```powershell
winget install -e --id Git.Git
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Microsoft.Sqlcmd
winget install -e --id Microsoft.SQLServer.2022.Express
wsl --install -d Ubuntu
```

Reboot, open Ubuntu once, then:

```powershell
wsl -d Ubuntu -u root -- sh -c "curl -fsSL https://get.docker.com | sh"
```

In **SQL Server Configuration Manager** enable TCP/IP and set the port under *IPAll* to `1433`. In the SQL Server
properties (SSMS, Security) choose **SQL Server and Windows Authentication mode**. Restart the SQL Server service.

## 2. Set up

```powershell
git clone https://github.com/NEC-08240/Synora.git
cd Synora
powershell -ExecutionPolicy Bypass -File scripts\setup-laptop.ps1
```

It lists anything still missing. Otherwise it creates `backend\.env` with new passwords, the databases, demo data and
the C/C++ runner. Running it again is safe. Then paste your `GEMINI_API_KEY` into `backend\.env`.

## 3. Start (every time)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\start-local.ps1
```

Open `http://localhost:4000`. Add `-Rebuild` after pulling new code.

## Public link (optional)

Each laptop has its own address. Install Tailscale, sign in, add `https://<this-laptop>.<tailnet>.ts.net` to
`CORS_ORIGINS` in `backend\.env` (comma separated), set `COOKIE_SECURE=true` and `TRUST_PROXY=1`, restart, then run
`tailscale funnel --bg 4000`. Change the demo passwords first. Turn it off with `tailscale funnel --https=443 off`.

## Copy the existing data instead of demo data

On the old laptop: `BACKUP DATABASE SynoraDemo TO DISK = N'synora.bak' WITH COPY_ONLY;` (SQL Server 2022 or newer is
needed on the new one). Copy the file, restore it as `SynoraDemo` **before** running the setup script, then:

```sql
USE SynoraDemo;
IF USER_ID('synora_app') IS NOT NULL DROP USER synora_app;          -- stale user from the old server
IF USER_ID('synora_sandbox') IS NOT NULL DROP USER synora_sandbox;
```

The setup script recreates them and does not seed. Sign-in passwords are the ones from the old laptop.

Never send `backend\.env` through GitHub or chat.
