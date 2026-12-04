# HerdHub network plan

## Scope and addressing

- Exam host: Ubuntu WSL2, hostname `THG`.
- WSL network interface: `eth0`; its `172.19.249.93/20` address was observed
  during this session. WSL assigns this address dynamically, so it is evidence
  of the current lab state, not a permanent address or a value to hard-code.
- Application endpoint: TCP `127.0.0.1:3000`, loopback only. This keeps the
  exam deployment reachable from the local Windows/WSL environment, not from
  other LAN devices.
- Database: PostgreSQL `herdhub` through `/var/run/postgresql` Unix socket.
  PostgreSQL does not need a TCP listener for this single-host design.
- Name resolution: use `localhost` for the local web application. No static
  hosts-file entry or manual WSL IP assignment is required.

## Connectivity and security

The service's `HOST` environment variable sets the Express bind address.
`configure-wsl-network.sh` updates the running systemd deployment to
`HOST=127.0.0.1`, restarts HerdHub, and verifies that the only TCP listener on
port 3000 is loopback. `healthcheck.sh` confirms the HTTP health endpoint and
its PostgreSQL connection. An unauthenticated request to `/` should redirect
to `/login`; `/healthz` is intentionally unauthenticated for service probes.

## Ubuntu WSL verification evidence

Student-provided network configuration script output:

```text
Hostname: THG
lo               UNKNOWN        127.0.0.1/8 10.255.255.254/32 ::1/128
eth0             UP             172.19.249.93/20 fe80::215:5dff:fe87:21a6/64
docker0          DOWN           172.17.0.1/16 fe80::64db:dcff:b2:cffa/64
LISTEN 0 511 127.0.0.1:3000 0.0.0.0:*
Health response: {"status":"ok","database":"connected"}
Environment file: -rw-r----- 640 root:herdhub /etc/herdhub/herdhub.env
```

Independent WSL probes:

```text
Host: THG
eth0: 172.19.249.93/20
Route: default via 172.19.240.1 dev eth0
Listener: 127.0.0.1:3000
/healthz: HTTP 200, {"status":"ok","database":"connected"}
/login: HTTP 200 using both 127.0.0.1 and localhost
Unauthenticated /: HTTP 302 redirect to /login
Unavailable localhost port 3001: curl exit 7 (connection refused)
```

The WSL `eth0` address is dynamic and should be recaptured whenever the WSL
network restarts; it is not hard-coded. Do not treat a failed request to the
WSL interface address as a service defect: HerdHub intentionally binds only
to loopback.
