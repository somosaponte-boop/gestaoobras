# Sistema de Gestão de Obras e Manutenção · A Ponte

> Documento de concepção, versão 0.4, com as decisões das três rodadas de perguntas.
> O protótipo navegável está em `prototipo/index.html`. Basta abrir no navegador; o botão "Roteiro de demonstração" guia o teste.

---

## 1. O problema

- Uma única equipe atende **6 espaços**: A Ponte Boa Viagem, A Ponte Recife Antigo, A Ponte Casa Forte, O Pátio (Boa Viagem), Portal Boa Viagem e Portal Recife Antigo.
- Muitas demandas acontecem ao mesmo tempo: obra civil, elétrica, hidráulica, som, luz, projeção, transmissão, rede, climatização e limpeza.
- Os profissionais especializados **circulam entre espaços**. A limpeza é **fixa**: uma pessoa por espaço.
- Hoje é fácil escalar a mesma pessoa em dois endereços no mesmo dia, ou marcar um serviço cujo material ainda não chegou.
- A compra de material passa por várias pessoas sem um lugar único para acompanhar, e **não se sabe onde o material fica guardado** quando chega.

## 2. Objetivo

Um lugar só onde:
1. A gestão vê **tudo o que está acontecendo** em todos os espaços.
2. A agenda **impede** que alguém seja escalado em endereços diferentes no mesmo dia.
3. O pedido de material segue um fluxo claro, com aprovação do conselho para valores altos, até a tarefa ser liberada.
4. O profissional usa pelo **celular**.

---

## 3. Decisões tomadas

| # | Tema | Decisão |
|---|---|---|
| 1 | Horário das tarefas | Padrão **Manhã / Tarde / Noite** (e Dia todo). Opção **"Especificar horário"** com início e fim |
| 2 | Deslocamento | **Mesma rua:** Ponte BV + Pátio + Portal BV; Ponte RA + Portal RA. Casa Forte isolada |
| 3 | Compras grandes | Acima de um **limite ajustável**, a compra vai **sempre para o conselho** |
| 4 | Material recebido | Hoje fica bagunçado. O sistema passa a registrar **local de guarda + quem recebeu** |
| 5 | Prestadores | Dois tipos, conforme o acordo: **com acesso** (login próprio) ou **sem acesso** (a gestão opera por eles) |
| 6 | Cultos | Terça à noite: Ponte BV e Casa Forte. Domingo o dia todo: todos os espaços. Sábado varia (virá do sistema de eventos) |
| 7 | Espaços | São 6 espaços. BV = Boa Viagem, RA = Recife Antigo |
| 8 | Decisão do conselho | O conselho decide **em reunião**. Uma pessoa (a Secretaria) **registra a decisão** no sistema, com data e ata |
| 9 | Limite por pedido ou por projeto | **Ainda não definido.** O MVP aplica o limite por pedido; somar por projeto pode ser ligado depois |
| 10 | Domingo | **Todos os 6 espaços** ficam em uso o dia todo |
| 11 | Almoxarifado | Padrão: **Ponte BV** ou **Portal BV**. Quem recebe: **a Secretária** |
| 12 | Login | **Nome + código pelo WhatsApp**, sem senha nem e-mail |
| 13 | Eventos | Haverá um **sistema de gestão de eventos** separado e integrado a este (ver seção 14) |
| 14 | Eventos de sábado no MVP | **Ninguém cadastra.** Até o sistema de eventos existir, a agenda só conhece os cultos fixos |
| 15 | Entrega no fim de semana | Vai para o **Portal BV** e **qualquer pessoa** pode receber e registrar, inclusive pelo app do profissional |
| 16 | WhatsApp | A igreja **ainda não tem** número de WhatsApp Business. Precisa providenciar antes do lançamento (ver seção 12) |

---

## 4. Perfis de acesso

| Perfil | Quem é | O que faz |
|---|---|---|
| **Gestão** | Coordenação de infraestrutura / administração | Cria projetos e demandas, escala, resolve conflitos, configura limites, cultos e locais |
| **Financeiro** | Compras / financeiro | Analisa pedidos (valor cotado), aprova até o limite, registra compra e previsão, marca chegada |
| **Secretaria** | Secretária | Recebe o material e registra local e quem recebeu; registra as decisões do conselho (data da reunião + ata); confirma retiradas |
| *Conselho* | Membros do conselho | Não usa o sistema. Decide em reunião, olhando a lista "para levar à próxima reunião" |
| **Profissional** | Equipe da igreja e prestadores com acesso | Vê só as próprias tarefas, inicia/conclui com foto, pede material, reporta problemas |
| *Prestador sem acesso* | Empresas e autônomos sem login | Não entra no sistema. A gestão escala e registra o andamento; avisos por WhatsApp |
| *Solicitante* (fase 2) | Líderes de ministério, recepção | Abre chamados sem acesso ao resto |

## 5. Conceitos (entidades)

- **Espaço**: os 6 locais, cada um com cor e **endereço (grupo de rua)**.
- **Profissional**: nome, especialidade(s), WhatsApp, lotação (**fixa** ou **volante**) e **vínculo**: equipe da igreja / prestador com acesso / prestador sem acesso, mais a empresa, quando houver.
- **Projeto (obra)**: várias etapas, prazo, orçamento e responsável.
- **Tarefa**: etapa de projeto ou avulsa. Tem espaço, especialidade, profissional, **data + período** (manhã, tarde, noite, dia todo ou horário específico), prioridade e status.
- **Pedido de compra**: ligado a uma tarefa. Itens, valor estimado e cotado, fornecedor, previsão, se passou pelo conselho, decisão, local de guarda e quem recebeu.
- **Culto / evento**: cultos fixos semanais e eventos avulsos (sábados), por espaço e horário.
- **Histórico**: toda mudança fica registrada com quem fez e quando.

## 6. Regras de agenda

Faixas padrão usadas no cálculo: Manhã 07h–12h · Tarde 12h–18h · Noite 18h–23h. O horário específico usa o início e o fim informados.

| Situação no mesmo dia | Resultado |
|---|---|
| Mesmo espaço, horário diferente | Permitido |
| Mesmo espaço, horário sobreposto | **Aviso** ("confira se dá tempo") |
| **Mesma rua**, espaço diferente, horário diferente | **Permitido**. Aparece com contorno azul na agenda |
| Mesma rua, espaço diferente, horário sobreposto | **Bloqueado** (não dá para estar em dois lugares ao mesmo tempo) |
| **Ruas diferentes** (ex.: Boa Viagem × Recife Antigo) | **Bloqueado**: um endereço por dia |
| Pessoa com lotação fixa em outro espaço | **Bloqueado** |
| Horário de culto/evento no espaço | **Aviso** (evitar barulho ou interromper o uso) |

- **Exceção:** a Gestão pode liberar um bloqueio com **justificativa obrigatória**, que fica no histórico.
- Ao escalar, o sistema mostra a situação de cada profissional no dia (livre / mesma rua / ocupado / culto), os próximos 14 dias da pessoa e sugere o **próximo dia livre**. A sugestão também evita horários de culto.
- Conflitos criados por remarcação aparecem em vermelho na agenda e no painel até serem resolvidos.

## 7. Fluxo de compras

```
Solicitado ──► Análise do Financeiro ──┬─ valor < limite ──► Aprovado
                                       └─ valor ≥ limite ──► Aguardando conselho ──► Aprovado / Recusado
Aprovado ──► Comprado (fornecedor + previsão) ──► Chegou (local + quem recebeu) ──► Entregue ao profissional
```

| Etapa | Quem age | O que acontece |
|---|---|---|
| Solicitado | Profissional ou gestão | A tarefa vai para "aguardando material". O Financeiro é avisado |
| Análise | Financeiro informa o **valor cotado** | O sistema compara com o limite e mostra para onde o pedido vai |
| Conselho | O conselho decide em reunião; a **Secretaria registra** a decisão com data e ata | O Financeiro, o solicitante e a gestão são avisados |
| Comprado | Financeiro: fornecedor, valor pago, **previsão**, nota fiscal | Se a previsão passar sem chegada, a compra aparece como **atrasada** |
| Chegou | Normalmente a **Secretaria**; no fim de semana, **qualquer pessoa** (entrega no Portal BV). Registra local de guarda e quem recebeu, com foto opcional | A tarefa é liberada. Gestão e profissional são avisados com o local |
| Entregue | Profissional/gestão confirma a retirada | Fecha o ciclo. O valor entra no gasto do projeto |

- **Limite do conselho:** configurável pela Gestão (no protótipo, R$ 5.000). Por enquanto vale **por pedido**. A regra de somar por projeto ainda vai ser decidida e pode entrar como opção em Configurações.
- **Locais de guarda:** lista configurável. Padrão: **Almoxarifado Ponte BV** e **Almoxarifado Portal BV**. A Secretária é a responsável pelo recebimento.

### Proposta para organizar o material (item 4)
1. **Todo recebimento é registrado** no sistema: local, quem recebeu e foto. Sem isso, a tarefa não é liberada.
2. **Etiqueta com o número do pedido** e o nome da tarefa colada no material ao chegar.
3. **Retirada confirmada** pelo profissional no app. O sistema sabe que o item saiu.
4. Fase 3: controle de **estoque de consumíveis** (lâmpadas, disjuntores, cabos, tinta) com alerta de mínimo.

## 8. Prestadores de serviço

| Vínculo | Login | Como funciona |
|---|---|---|
| Equipe da igreja | Sim | Usa o app normalmente |
| **Prestador com acesso** | Sim, restrito | Vê só as próprias tarefas, inicia, conclui e pede material, como a equipe |
| **Prestador sem acesso** | Não | Aparece na agenda e entra na regra de conflito. A gestão marca início e conclusão; os avisos vão por WhatsApp |

A escolha é feita no cadastro, conforme o acordo com cada um, e pode mudar depois.

## 9. Cultos e eventos

- **Fixos:** terça à noite na Ponte BV e em Casa Forte; domingo o dia todo em **todos os 6 espaços**.
- **Variáveis:** eventos de sábado e outros **não são cadastrados no MVP**. Eles vão chegar pela integração com o sistema de eventos. Até lá, a obra de sábado precisa ser combinada à parte.
- Na agenda "Por espaço", os horários de culto aparecem hachurados. No cabeçalho de cada dia aparecem os espaços com culto.

## 10. Telas

| Tela | Perfil | Para quê |
|---|---|---|
| Painel | Gestão | Números do dia, "precisa da sua atenção" (conflitos, tarefas liberadas, pedidos no conselho, compras atrasadas, tarefas vencidas), quem está onde hoje, projetos |
| Agenda da equipe | Gestão (outros só leem) | Semana por profissional ou por espaço, com conflitos, mesma rua e cultos |
| Tarefas | Gestão | Quadro por status com filtros |
| Projetos | Gestão, Financeiro, Conselho | % concluído, gasto × orçamento, etapas e compras |
| Compras | Financeiro (Gestão acompanha) | Quadro do pedido à entrega, incluindo a coluna do conselho |
| Recebimentos | Secretaria | O que está para chegar (com atrasos) e o que está guardado esperando retirada |
| Decisões do conselho | Secretaria | Pauta "para levar à próxima reunião" com o contexto de cada pedido; registro da decisão com data e ata |
| Equipe | Gestão | Pessoas e prestadores, vínculo, lotação e semana. Cadastro |
| Espaços | Gestão | Visão por local |
| Configurações | Gestão | Limite do conselho, endereços, cultos, eventos e locais de guarda |
| App do profissional | Profissional (celular) | Hoje / Minha semana / Materiais |

## 11. Notificações

No sistema (sino) e **push no celular** (PWA). Para prestadores sem acesso, e numa fase posterior para todos, também **WhatsApp**.

- Profissional: escalado, remarcado, pedido aprovado/no conselho/comprado/chegou (com o local).
- Financeiro: novo pedido (urgente em destaque), decisão do conselho.
- Secretaria: pedido acima do limite para a pauta do conselho; chegadas previstas.
- Gestão: material chegou, compra atrasada, conflito, tarefa iniciada/concluída, problema reportado, decisões do conselho.

## 12. Arquitetura proposta (versão real)

- **Front:** React + Vite + TypeScript + Tailwind, como **PWA**, hospedado no Cloudflare Pages.
- **Back:** Supabase (Postgres + Auth + Storage para fotos e notas + Realtime para a agenda).
- **Login:** nome + código de 6 dígitos pelo WhatsApp. A sessão fica salva no celular, então o código só é pedido no primeiro acesso ou ao trocar de aparelho.
- **WhatsApp (ação pendente, a igreja ainda não tem):**
  - Providenciar um **chip/número exclusivo** para o sistema. Não pode ser um número já usado no WhatsApp comum do celular.
  - Cadastrar esse número na **API oficial do WhatsApp Business (Meta)**, diretamente ou por um provedor como a Twilio. Usar um *template* de autenticação para o código e outro para os avisos.
  - O custo é por mensagem enviada, na casa de centavos. Conferir a tabela da Meta para o Brasil na hora de contratar.
  - **Evitar** APIs não oficiais (que conectam um WhatsApp comum por QR Code): são mais baratas, mas o número pode ser banido.
  - **Plano B**, se o número atrasar: código por **SMS** no lançamento, trocando para WhatsApp depois sem mudar nada para o usuário.
- **Segurança (RLS):** profissional e prestador com acesso só veem as próprias tarefas e pedidos; Financeiro altera compras; Secretaria registra decisões do conselho e recebimentos; Gestão altera tudo.
- **Regras no banco**, não só na tela:
  - trigger de conflito de agenda (grupo de rua + sobreposição de horário, exceção só com justificativa);
  - trigger que envia o pedido ao conselho quando `valor_cotado >= limite`.

Esboço de tabelas:
```
config(limite_conselho, ...)
espacos(id, nome, cor, grupo_rua)
profissionais(id, user_id null, nome, whatsapp, especialidades[], vinculo, empresa,
              espaco_fixo_id null, ativo)
projetos(id, nome, espaco_id, descricao, orcamento, prazo, responsavel_id, status)
tarefas(id, projeto_id null, espaco_id, especialidade, titulo, descricao, prioridade,
        profissional_id null, data null, periodo, hora_inicio null, hora_fim null,
        status, excecao_justificativa null, criado_por, criado_em)
compras(id, tarefa_id, solicitante_id, itens, valor_estimado, valor_cotado, valor_pago,
        fornecedor, previsao, status, urgente, via_conselho, decisao_conselho, data_reuniao,
        ata, registrado_por,
        local_guarda_id, recebido_por, nota_fiscal_url, criado_em)
locais_guarda(id, nome, espaco_id)
-- cultos e eventos: tabelas compartilhadas com o futuro sistema de eventos
cultos(id, nome, dia_semana, periodo, hora_inicio, hora_fim, espacos[])
eventos(id, nome, data, hora_inicio, hora_fim, espacos[], origem)
historico(id, tarefa_id, compra_id null, autor_id, tipo, texto, criado_em)
anexos(id, tarefa_id null, compra_id null, url, tipo)
notificacoes(id, para_user_id, texto, link, lida, criado_em)
```

## 13. Fases

1. **MVP (o que o protótipo mostra):** cadastros, tarefas e projetos, agenda com regras de rua/horário/culto, compras com conselho, local de guarda, app do profissional, prestadores, notificações internas.
2. **Operação:** push no celular, WhatsApp, fotos antes/depois obrigatórias, chamados de líderes/recepção, relatórios (gasto por espaço/projeto, tempo de atendimento).
3. **Preventiva e estoque:** manutenções recorrentes (ar-condicionado, gerador, filtros), estoque de consumíveis com alerta de mínimo.

## 14. Integração com o futuro sistema de eventos

Haverá um segundo sistema, só para a gestão de eventos da igreja. Para os dois conversarem sem retrabalho:

- **Mesmo projeto Supabase**, com **logins e perfis compartilhados**. A Secretária, por exemplo, usa os dois com o mesmo acesso.
- **Tabelas comuns:** `espacos`, `pessoas/perfis`, `cultos` e `eventos`. O sistema de eventos passa a ser o **dono** da agenda de cultos e eventos; o de obras só lê.
- **O que um usa do outro:**
  - Obras → Eventos: um evento cadastrado bloqueia ou alerta automaticamente obra naquele espaço e horário (o que hoje é feito à mão em Configurações).
  - Eventos → Obras: o evento pode pedir montagem de som, luz, palco ou limpeza, e isso vira **tarefa** aqui, com a mesma regra de agenda e o mesmo fluxo de compras.
  - Eventos → Obras: ao reservar um espaço, o sistema avisa se há obra programada ali.
- Por isso, o MVP de obras **não tem cadastro de eventos**: só os cultos fixos. A tabela `eventos` já nasce no banco para ser preenchida pelo sistema de eventos.

## 15. Pendências

1. **Limite do conselho:** por pedido ou somando o projeto. Decisão adiada; o MVP usa por pedido.
2. **Número de WhatsApp Business** para os códigos e os avisos (ver seção 12).

Nenhuma das duas impede o início do desenvolvimento.
