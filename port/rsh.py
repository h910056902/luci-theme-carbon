# -*- coding: utf-8 -*-
"""Small paramiko helper for the carbon10086 port (remote commands are ASCII-only).

Connection settings come from ``portcfg`` (environment variables or ``port/.env``).
"""
import os
import sys

import paramiko

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import portcfg


def connect(host=None, user=None, password=None, port=None, timeout=15):
    host = host or portcfg.SSH_HOST
    user = user or portcfg.SSH_USER
    password = password if password is not None else portcfg.SSH_PASSWORD
    port = port or portcfg.SSH_PORT
    if not host:
        raise SystemExit("CARBON_HOST is not set. Copy port/.env.example to port/.env or export CARBON_HOST.")
    if not password:
        raise SystemExit("CARBON_SSH_PASSWORD is not set. Copy port/.env.example to port/.env or export CARBON_SSH_PASSWORD.")
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(host, port=port, username=user, password=password, timeout=timeout,
              banner_timeout=timeout, auth_timeout=timeout,
              look_for_keys=False, allow_agent=False)
    return c


def run(c, cmd, timeout=60):
    """Run an ASCII-only remote command, return (rc, stdout_text, stderr_text)."""
    _, o, e = c.exec_command(cmd, timeout=timeout)
    out = o.read().decode("utf-8", "replace")
    err = e.read().decode("utf-8", "replace")
    rc = o.channel.recv_exit_status()
    return rc, out, err


def run_bytes(c, cmd, timeout=300):
    """Run a remote command and return raw stdout bytes (for tar / file downloads)."""
    _, o, e = c.exec_command(cmd, timeout=timeout)
    out = o.read()
    err = e.read().decode("utf-8", "replace")
    rc = o.channel.recv_exit_status()
    return rc, out, err


def upload(c, data, remote_tmp, timeout=120):
    i, o, e = c.exec_command("cat > " + remote_tmp, timeout=timeout)
    i.channel.sendall(data)
    i.channel.shutdown_write()
    o.read()
    e.read()
    rc = i.channel.recv_exit_status()
    return rc


def write_text(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
