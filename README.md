# Detector de anomalias em logins

Projeto de portfólio que analisa eventos de autenticação e sinaliza padrões que podem merecer investigação. Os dados do modo de demonstração são inteiramente sintéticos.

## O que detecta

- Muitas falhas de login na mesma conta em uma janela curta.
- Falhas para uma conta vindas de vários IPs.
- Eventos fora do intervalo configurado (por padrão, 08:00–20:59 UTC).

Os alertas são heurísticas didáticas: não provam que houve um ataque. Em um ambiente real, ajuste os limites e o fuso horário ao contexto.

## Requisitos e execução

Requer Python 3.10 ou superior.

```bash
python -m venv .venv
```

Ative o ambiente virtual e instale as dependências:

```bash
# Windows PowerShell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# macOS/Linux
source .venv/bin/activate
pip install -r requirements.txt
```

Execute a demonstração, que cria `data/login_events.csv` e produz `output/alertas.csv` e `output/resumo.csv`:

```bash
python main.py --demo
```

Analise um CSV próprio com as colunas `timestamp`, `username`, `ip`, `status`. Use `success` ou `failed` em `status`:

```bash
python main.py --input data/login_events.csv --output output
```

Personalize os limites, por exemplo:

```bash
python main.py --demo --failures 4 --window 15 --ips 2
```

Execute os testes automatizados:

```bash
python -m unittest -v
```

## Formato do CSV

```csv
timestamp,username,ip,status
2026-11-20T08:01:00Z,ana,203.0.113.10,success
2026-11-20T08:04:00Z,ana,203.0.113.10,failed
```

## Próximos passos

- Criar gráficos de eventos e alertas por horário.
- Documentar falsos positivos e limitações.
- Adicionar uma consulta SQL equivalente às agregações.

Use apenas dados sintéticos ou dados públicos apropriados. Não publique logs privados, senhas, tokens ou dados pessoais.
