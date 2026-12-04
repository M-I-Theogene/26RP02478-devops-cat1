# Exam evidence progress

Ubuntu WSL is the evidence environment for Linux administration and networking.
The Docker Linux lab was removed; its outputs are practice only and must not be
submitted as final WSL evidence.

## Linux administration

| Exam requirement | HerdHub evidence | Status |
|---|---|---|
| User and group administration | `provision-users.sh` provisions the WSL operator group and dedicated service account. | Verified in WSL; see `accounts-and-permissions.txt` |
| File and directory management | HerdHub service data directory `/var/lib/herdhub`. | Owner, group, and mode verified in WSL |
| Permissions and ownership | `configure-wsl-permissions.sh` applies ownership and permission checks. | Verified in WSL; see `accounts-and-permissions.txt` |
| Service management | PostgreSQL and `herdhub.service`. | HerdHub enabled and running under `herdhub-svc`; health and login checked |
| Security configuration | Dedicated service account, protected environment file, and systemd hardening. | Service identity and mode-640 config verified |
| Shell scripting for automation | `healthcheck.sh` checks HerdHub health and PostgreSQL readiness. | Passed against the WSL systemd service |

## Networking

| Exam requirement | HerdHub evidence | Status |
|---|---|---|
| Network planning | `network-plan.md` documents the dynamic WSL interface, loopback-only service, and local PostgreSQL socket. | Documented and evidenced |
| Hostname and IP addressing | WSL host `THG`; dynamic `eth0` address observed as `172.19.249.93/20`. | Verified; address is not hard-coded |
| Connectivity and port verification | HTTP endpoints and TCP port 3000 listener. | Health/login HTTP 200; loopback-only listener |
| Network troubleshooting | Expected authentication redirect and unavailable-port check. | Verified 302 redirect and connection refusal on port 3001 |

## Version control

| Exam requirement | HerdHub evidence | Status |
|---|---|---|
| Repository creation and structure | Fresh local repository initialized on `main`; project baseline committed as `2de23da`. | Local repository created |
| Author identity | `git log` output verified author `M-I-Theogene <mbonimpatheogene15@gmail.com>`. | Verified for initial commit |
| Branch management | `docs/git-workflow` branch created from `main`. | Branch created; feature commit and merge pending |
| Remote repository | Remote repository was deleted and has not yet been recreated or added. | Pending |

Update the version-control status with actual GitHub URL and command output after
the feature branch is committed, merged, and pushed successfully.
