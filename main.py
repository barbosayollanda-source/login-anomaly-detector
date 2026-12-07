"""Simple detector for suspicious login patterns in CSV event logs.

Input columns: timestamp, username, ip, status (success or failed).
The included demo mode creates synthetic events; no real accounts are used.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd


def create_demo_data(path: Path) -> None:
    """Write a small synthetic dataset with a few suspicious patterns."""
    rows = [
        ("2026-11-20 08:01:00", "ana", "203.0.113.10", "success"),
        ("2026-11-20 08:04:00", "ana", "203.0.113.10", "failed"),
        ("2026-11-20 08:05:00", "ana", "203.0.113.10", "failed"),
        ("2026-11-20 08:06:00", "ana", "203.0.113.10", "failed"),
        ("2026-11-20 08:07:00", "ana", "203.0.113.10", "failed"),
        ("2026-11-20 08:08:00", "ana", "203.0.113.10", "failed"),
        ("2026-11-20 08:09:00", "ana", "203.0.113.10", "failed"),
        ("2026-11-20 08:10:00", "bruno", "198.51.100.8", "success"),
        ("2026-11-20 08:11:00", "bruno", "198.51.100.9", "failed"),
        ("2026-11-20 08:12:00", "bruno", "198.51.100.10", "failed"),
        ("2026-11-20 08:13:00", "bruno", "198.51.100.11", "failed"),
        ("2026-11-20 08:14:00", "carla", "192.0.2.44", "success"),
        ("2026-11-20 23:45:00", "carla", "192.0.2.44", "success"),
    ]
    pd.DataFrame(rows, columns=["timestamp", "username", "ip", "status"]).to_csv(path, index=False)


def analyze_logins(input_path: Path, output_dir: Path, failure_threshold: int,
                   window_minutes: int, ip_threshold: int) -> pd.DataFrame:
    if failure_threshold < 1:
        raise ValueError("O limite de falhas deve ser pelo menos 1.")
    if window_minutes < 1:
        raise ValueError("A janela deve ter pelo menos 1 minuto.")
    if ip_threshold < 1:
        raise ValueError("O limite de IPs deve ser pelo menos 1.")

    df = pd.read_csv(input_path)
    required = {"timestamp", "username", "ip", "status"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Colunas ausentes no CSV: {', '.join(sorted(missing))}")

    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce", utc=True)
    df["username"] = df["username"].astype("string").str.strip()
    df["ip"] = df["ip"].astype("string").str.strip()
    df["status"] = df["status"].astype("string").str.lower().str.strip()
    df = df.dropna(subset=["timestamp", "username", "ip"])
    df = df[df["status"].isin(["success", "failed"])].sort_values("timestamp")
    if df.empty:
        raise ValueError("Nenhum evento válido encontrado. status deve ser success ou failed.")

    alerts: list[dict[str, str | int]] = []

    # Detect bursts of failed logins per account in a rolling time window.
    for username, group in df[df["status"] == "failed"].groupby("username"):
        times = group["timestamp"].sort_values().reset_index(drop=True)
        left = 0
        threshold_crossed = False
        for right, current in enumerate(times):
            while current - times[left] > pd.Timedelta(minutes=window_minutes):
                left += 1
            count = right - left + 1
            if count >= failure_threshold and not threshold_crossed:
                alerts.append({
                    "timestamp": current.isoformat(), "tipo": "muitas_falhas",
                    "usuario": str(username), "ip": "", "quantidade": count,
                    "detalhe": f"{count} falhas em até {window_minutes} minutos",
                })
                threshold_crossed = True
            elif count < failure_threshold:
                threshold_crossed = False

    # Detect an account receiving failed attempts from many distinct IPs.
    failed = df[df["status"] == "failed"]
    for username, group in failed.groupby("username"):
        count = group["ip"].nunique()
        if count >= ip_threshold:
            alerts.append({
                "timestamp": group["timestamp"].max().isoformat(), "tipo": "varios_ips",
                "usuario": str(username), "ip": "", "quantidade": int(count),
                "detalhe": f"Falhas vindas de {count} IPs distintos",
            })

    # Flag events outside the configurable normal hours (08:00–20:59 UTC).
    for row in df.itertuples(index=False):
        if row.timestamp.hour < 8 or row.timestamp.hour >= 21:
            alerts.append({
                "timestamp": row.timestamp.isoformat(), "tipo": "horario_incomum",
                "usuario": str(row.username), "ip": str(row.ip), "quantidade": 1,
                "detalhe": "Evento fora do intervalo 08:00–20:59 UTC",
            })

    output_dir.mkdir(parents=True, exist_ok=True)
    alert_df = pd.DataFrame(alerts, columns=["timestamp", "tipo", "usuario", "ip", "quantidade", "detalhe"])
    alert_df.to_csv(output_dir / "alertas.csv", index=False)
    summary = df.groupby(["status"]).size().rename("eventos").reset_index()
    summary.to_csv(output_dir / "resumo.csv", index=False)

    print(f"Eventos válidos: {len(df)}")
    print(f"Alertas encontrados: {len(alert_df)}")
    print(f"Arquivos salvos em: {output_dir.resolve()}")
    return alert_df


def main() -> None:
    parser = argparse.ArgumentParser(description="Analisa padrões suspeitos em logs de login.")
    parser.add_argument("--input", type=Path, help="CSV de eventos de login")
    parser.add_argument("--output", type=Path, default=Path("output"), help="Pasta de resultados")
    parser.add_argument("--demo", action="store_true", help="Gera dados sintéticos e analisa-os")
    parser.add_argument("--failures", type=int, default=5, help="Falhas consecutivas para gerar alerta")
    parser.add_argument("--window", type=int, default=10, help="Janela em minutos para falhas")
    parser.add_argument("--ips", type=int, default=3, help="IPs distintos para gerar alerta")
    args = parser.parse_args()

    if args.demo:
        args.input = Path("data") / "login_events.csv"
        args.input.parent.mkdir(parents=True, exist_ok=True)
        create_demo_data(args.input)
        print(f"Dados sintéticos criados em: {args.input}")
    elif args.input is None:
        parser.error("Informe --input arquivo.csv ou use --demo")

    analyze_logins(args.input, args.output, args.failures, args.window, args.ips)


if __name__ == "__main__":
    main()
