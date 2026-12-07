# SENTINEL — detector de anomalias em logins

Um painel visual de segurança para explorar padrões suspeitos em eventos de autenticação. A interface roda no navegador; o analisador Python também está disponível por linha de comando.

> Demo de portfólio com dados sintéticos. Os alertas são heurísticas para investigação e não comprovam ataques.

## Painel web

[Abrir demo online](https://barbosayollanda-source.github.io/login-anomaly-detector/)

Para abrir localmente, sirva esta pasta com: python -m http.server 8000. Depois, acesse http://localhost:8000.

O dashboard mostra métricas, atividade por hora em UTC, eventos recentes e alertas prioritários. Pesquise e filtre eventos, ajuste limites, exporte alertas em CSV ou importe um arquivo para análise local no navegador. Os dados importados não são enviados a um servidor.

## Regras de detecção

- Falhas repetidas da mesma conta numa janela móvel (padrão: 5 falhas em 10 minutos).
- Tentativas com falha vindas de vários IPs (padrão: 3 IPs distintos).
- Eventos fora do intervalo usual de 08:00 a 20:59 UTC.

Os limites são ajustáveis no painel. A interface e o analisador Python usam o mesmo formato de dados; o painel executa as heurísticas localmente em JavaScript.

## CSV aceito

timestamp,username,ip,status
2026-12-07T08:01:00Z,ana,203.0.113.10,success
2026-12-07T08:04:00Z,ana,203.0.113.10,failed

## CLI em Python

Requer Python 3.10 ou superior. Crie um ambiente virtual e instale as dependências com: python -m venv .venv e pip install -r requirements.txt.

Demonstração sintética: python main.py --demo

Analisar um arquivo próprio: python main.py --input data/login_events.csv --output output

Use apenas dados sintéticos ou públicos apropriados. Não publique logs privados, senhas, tokens ou dados pessoais.
