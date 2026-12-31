# -*- coding: utf-8 -*-
"""Shared configuration for the carbon10086 port tools.

Values are read with the following precedence:

  1. process environment variables
  2. ``port/.env`` (``KEY=VALUE`` lines, git-ignored; see ``.env.example``)
  3. built-in non-secret defaults

Secrets (SSH / LuCI passwords) have no built-in defaults.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))


def _read_env_file(path):
    vals = {}
    if not os.path.isfile(path):
        return vals
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip()
            if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
                val = val[1:-1]
            vals[key] = val
    return vals


_FILE = _read_env_file(os.path.join(HERE, ".env"))


def get(name, default=None):
    val = os.environ.get(name)
    if val is not None and val != "":
        return val
    val = _FILE.get(name)
    if val is not None and val != "":
        return val
    return default


def get_int(name, default):
    val = get(name)
    if val in (None, ""):
        return default
    try:
        return int(val)
    except ValueError:
        return default


# --- SSH (rsh.py) ---
SSH_HOST = get("CARBON_HOST")
SSH_PORT = get_int("CARBON_SSH_PORT", 22)
SSH_USER = get("CARBON_SSH_USER", "root")
SSH_PASSWORD = get("CARBON_SSH_PASSWORD") or ""

# --- HTTP / LuCI (verify_carbon10086.py, audit_carbon10086.py) ---
HTTP_HOST = get("CARBON_HTTP_HOST") or SSH_HOST
HTTP_PORT = get_int("CARBON_HTTP_PORT", 10086)
LUCI_USER = get("CARBON_LUCI_USER") or SSH_USER
LUCI_PASSWORD = get("CARBON_LUCI_PASSWORD") or SSH_PASSWORD

# --- deployment target (deploy_carbon10086.py, rollback_carbon10086.py) ---
REMOTE_ROOT = get("CARBON_REMOTE_ROOT", "/overlay/nradio-apps/openwrt-luci-carbon")
LISTEN_HTTP = get("CARBON_LISTEN_HTTP", "0.0.0.0:10086")
PROBE_PORT = LISTEN_HTTP.rsplit(":", 1)[-1]
