# Kit de Estudos — IF Sudeste MG (Edital nº 10/2026 · Instituto ACCESS)

Repositório completo, deduplicado e consolidado para importar em **1 minuto** no **Google NotebookLM** ou **Gemini**.

- **Cargos-alvo:**
  - **Técnico em Tecnologia da Informação** (D-1 · Manhã, 8h–12h · 2 vagas)
  - **Analista de Tecnologia da Informação – Desenvolvimento de Sistemas** (E-1 · Tarde, 14h–18h · 1 vaga PI + CR/reversão/aproveitamento)
- **Data provável das provas:** **21/03/2027** (Juiz de Fora-MG)
- **Banca:** Instituto ACCESS

---

## Upload Rápido no NotebookLM (Apenas 9 Fontes!)

O plano gratuito do NotebookLM permite até **50 fontes** por caderno (até ~500 mil palavras por fonte). Para você **não precisar subir 100+ PDFs individuais**, já consolidei todo o acervo em **7 arquivos Markdown** abaixo de 1,4 MB cada em `06-pacotes-notebooklm/`:

1. Acesse https://notebooklm.google.com/ e crie o caderno **`IF Sudeste MG — Técnico e Analista de TI`**.
2. Envie os **7 pacotes** de `06-pacotes-notebooklm/`:
   - `01-edital-e-raio-x.md` — Edital Verticalizado + Raio-X das Plataformas (Tec/QC/Gran)
   - `02-legislacao-comum.md` — Todas as 12 leis/decretos do Planalto
   - `03-normas-ti-setor-publico.md` — Marco Civil, Lei Gov. Digital, IN SGD/ME nº 94/2022, eMAG, e-PING e os 4 guias PDF do PPSI 2.0
   - `04-provas-instituto-access-ti.md` — 29 provas/gabaritos de TI do Instituto ACCESS em texto
   - `05-provas-instituto-access-comum.md` — 9 provas/gabaritos comuns (Português/Legislação) de Univ. Federais (ACCESS)
   - `06-provas-if-sudeste-mg.md` — 10 provas/gabaritos históricos do IF Sudeste MG (2016 e 2019)
   - `07-provas-outros-ifs-e-bancas-ti.md` — 29 provas/gabaritos de outros IFs e bancas (IFS 2024, IF Goiano 2023, IF Sertão PE 2025, CONAB 2025, TCE-RR 2025, DPE-RS 2023, Rio Branco 2024, UFDPAR/UFT/UFNT 2023)
3. Envie também **2 PDFs originais**:
   - `Edital-10-2026-IF-Sudeste-MG-Consolidado.pdf` (opcional, para consulta literal de regras/anexos)
   - `04-provas-anteriores/01-instituto-access-ti/2023-CRM-RR-ACCESS-Administrador-de-Rede-PROVA.pdf` *(único PDF escaneado sem texto selecionável — subir o original permite que o NotebookLM faça OCR!)*

> **Resultado:** todo o acervo (~840 mil palavras + 1 PDF escaneado) entra em **apenas 9 fontes**, sobrando **41 espaços livres** no caderno para seus próprios resumos, apostilas ou anotações!

---

## Aplicativo de Estudo Estilo Duolingo + Anki (`docs/`)

O repositório agora inclui o **IF Sudeste MG Quest** em `docs/` — um PWA estático (zero build, offline, tema claro/escuro, sem vidas punindo erro) com **180 questões inéditas e atualizadas** (A–E equilibradas: 36 de cada letra) cobrindo 100% do Edital nº 10/2026:

- **Língua Portuguesa:** 30 questões (comum)
- **Legislação & Fund. Adm. Pública:** 45 questões (comum, atualizada pós-Lei 14.230/2021, Lei 14.133/2021, Lei 14.540/2023)
- **TI — Interseção 2 em 1:** 45 questões (Técnico + Analista)
- **TI — Exclusivo Técnico em TI:** 30 questões
- **TI — Exclusivo Analista Dev.:** 30 questões

### Recursos
- **Trilha modular** seguindo o edital verticalizado com filtro `Ambos (2 em 1)` / `Só Técnico em TI` / `Só Analista Dev`.
- **Repetição espaçada SM-2 (Anki):** avalie *1 Errei · 2 Difícil · 3 Bom · 4 Fácil* após cada resposta.
- **Explicação completa em toda questão:** justificativa da correta, erro das 4 incorretas, base legal/técnica e dica *Pegadinha da banca*.
- **Caderno de Erros automático** + **Modo Simulado** com pesos reais do Quadro 6 (PT × 2, LEG × 1, ESP × 2) e corte oficial (≥ 60 pts e ≥ 1 acerto em cada área).
- **Atalhos no PC:** `A`–`E` respondem · `1`–`4` avaliam SM-2 · `Enter` avança.

### Como rodar localmente
```powershell
python -m http.server 8080 -d docs
```
Depois abra http://localhost:8080 no navegador.

### Como publicar grátis no GitHub Pages (PC + Celular)
1. Inicialize o Git e suba o repositório para o GitHub (pode ser público ou privado com plano adequado — Pages grátis funciona em repositórios públicos):
   ```powershell
   git init
   git add .
   git commit -m "feat: kit de estudos e PWA IF Sudeste MG Quest"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/estudo-prova.git
   git push -u origin main
   ```
2. No GitHub: **Settings → Pages → Source: Deploy from a branch → Branch `main` / Folder `/docs` → Save**.
3. Abra a URL gerada (`https://SEU-USUARIO.github.io/estudo-prova/`) no celular:
   - **Android (Chrome):** menu ⋮ → **Instalar app** (ou *Adicionar à tela inicial*).
   - **iPhone (Safari):** Compartilhar → **Adicionar à Tela de Início**.
4. **Sincronizar progresso (PC ↔ Celular):** clique no ícone `☁️` no topo → **Exportar progresso (.json)** em um dispositivo e **Importar backup (.json)** no outro.

---

## Estrutura Completa do Repositório

```text
estudo-prova/
├── README.md                                     # Este guia
├── docs/                                         # PWA IF Sudeste MG Quest (GitHub Pages)
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── sw.js                                     # Cache offline
│   ├── css/styles.css
│   ├── icons/icon.svg
│   ├── js/                                       # sm2.js, storage.js, data-loader.js, simulado.js, app.js
│   └── data/                                     # modules.json + 5 bancos (180 questões A–E)
├── Edital-10-2026-IF-Sudeste-MG-Consolidado.pdf  # Edital oficial consolidado (75p)
├── 00-edital-verticalizado.md                    # Cronograma, pesos, interseção e checklist
├── 01-links-provas-anteriores.md                 # Status de todas as provas baixadas / opcionais
├── 05-raio-x-e-guias-plataformas.md              # Incidência e links (Tec, Qconcursos, Gran)
├── 02-legislacao-comum/                          # 12 leis/decretos oficiais em Markdown UTF-8
├── 03-legislacao-e-normas-ti/                    # 6 Markdown + 4 PDFs oficiais PPSI 2.0 (10 arquivos)
├── 04-provas-anteriores/                         # 78 PDFs únicos (0 duplicatas!)
│   ├── 01-instituto-access-ti/                   # 30 PDFs (UFFS, UNIPAMPA, UFAC, UFAPE, UFJ, Contagem, INT, etc.)
│   ├── 02-instituto-access-comum/                # 9 PDFs (Português/Legislação em Univ. Federais)
│   ├── 03-if-sudeste-mg/                         # 10 PDFs (2016 e 2019 — inclui JF e Rio Pomba)
│   └── 04-outros-ifs-e-bancas-ti/                # 29 PDFs (IFS 2024, IF Goiano 2023, IF Sertão PE, CONAB, FGV, Verbena)
└── 06-pacotes-notebooklm/                        # 7 pacotes Markdown consolidados (< 1,4 MB cada)
```

*(Os arquivos originais em `C:\Users\Kevin\Downloads` foram preservados — foram feitas cópias deduplicadas para cá.)*

---

## Prompts Prontos para Colar no NotebookLM

### 1. Simulado no estilo Instituto ACCESS (5 alternativas A–E)
> Com base exclusivamente nas fontes deste caderno (priorizando o pacote `04-provas-instituto-access-ti.md`, `05-provas-instituto-access-comum.md` e `02-legislacao-comum.md`), gere um simulado com 15 questões inéditas de múltipla escolha (A a E), seguindo a distribuição do Quadro 6 do IF Sudeste MG: 3 de Língua Portuguesa (foco em Morfologia e Sintaxe), 5 de Legislação e Fundamentos da Administração Pública (Lei 9.784, Atos, Improbidade, Lei 14.133, LRF) e 7 de Conhecimentos Específicos de Analista de TI – Desenvolvimento de Sistemas (Java/Spring Boot, PHP/Laravel, PostgreSQL, OWASP/OAuth2 e IN SGD/ME nº 94/2022). Mostre o gabarito comentado com citação exata apenas no final.

### 2. Perfil da Banca Instituto ACCESS (Estudo Reverso)
> Analise as provas em `04-provas-instituto-access-ti.md` e `05-provas-instituto-access-comum.md` e descreva o padrão do Instituto ACCESS: (a) tamanho e estilo dos enunciados; (b) assuntos mais recorrentes de TI para Técnico vs. Analista; (c) pegadinhas mais comuns em Português e Legislação; (d) ranking de prioridade Alto / Médio / Baixo retorno comparando com o `00-edital-verticalizado.md`.

### 3. Flashcards de Lei Seca (20 questões na prova!)
> Crie 30 flashcards (Pergunta / Resposta curta + artigo exato) cobrindo prazos, percentuais, quóruns, vedações e conceitos que mais caem das leis em `02-legislacao-comum.md`: CF/88 (Títulos I–IV), Lei 14.133/2021, Lei 8.429/1992, Lei 9.784/1999, Decreto 1.171/1994, LAI (12.527/2011 e Dec. 7.724/2012), LRF (LC 101/2000), LGPD (13.709/2018), Lei 14.540/2023 e Lei 12.288/2010.

### 4. Comparativo Técnico vs. Analista (IF Sudeste MG + ACCESS + IFS)
> Usando `00-edital-verticalizado.md`, `04-provas-instituto-access-ti.md`, `06-provas-if-sudeste-mg.md` e `07-provas-outros-ifs-e-bancas-ti.md`, compare como os mesmos temas (SQL/PostgreSQL, POO/UML, Java/Spring, Segurança Web, LGPD e Redes/SO) são cobrados para Técnico em TI versus Analista de TI – Desenvolvimento de Sistemas. Monte uma tabela com nível de profundidade e exemplos de cobrança.

### 5. Resumo de Normas de TI do Setor Público
> A partir de `03-normas-ti-setor-publico.md`, crie um resumo de véspera com tabelas comparativas e pontos mais cobráveis de: IN SGD/ME nº 94/2022 (fases de contratação de TIC), Lei do Governo Digital (14.129/2021), Marco Civil da Internet (12.965/2014), eMAG, e-PING e PPSI 2.0 (incluindo Privacidade e Segurança desde a Concepção e por Padrão).
