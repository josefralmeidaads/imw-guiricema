---
name: excel-import-validation
description: Use ao implementar ou revisar o parser de planilhas financeiras (movimento_diario_culto_guiricema.xlsx e relatorio_financeiro_imw_guiricema.xlsx) e ao validar dados vindos dessas planilhas ou do formulário manual equivalente.
---

# Validação de importação — planilhas financeiras da igreja

## Formato 1: Movimento Diário de Culto
Aba única. Estrutura fixa (linhas podem variar, mas seções são fixas):
- `Data do Culto` — célula única
- Seção OFERTAS: 5 linhas fixas (Ofertas de Culto, Ofertas Especiais, Ofertas Construção e Reforma, Ofertas Missões, Ofertas .: Outras) + linha `Total Ofertas`
- Seção DÍZIMOS ENVELOPE: linhas dinâmicas (Nome, Rol, Valor) até uma linha `Total Dízimos`
- Seção DESPESAS: linhas dinâmicas (Nome, Data, Valor) até uma linha `Total Despesas`
- `TOTAL LÍQUIDO` = Ofertas + Dízimos − Despesas

## Formato 2: Relatório Financeiro Mensal
Aba "Relatorio" + aba "Instrucoes" (só documentação, não importar dados dela):
- Cabeçalho: mês, ano
- Seção ENTRADAS: até 12 linhas numeradas (SALDO ANTERIOR é separado, entra só no Resumo), com `TOTAL ENTRADAS`
- Seção SAÍDAS: até 20 linhas numeradas, com `TOTAL SAÍDAS`. Linha "COTA ORÇAMENTÁRIA" é sempre calculada, nunca lida da célula (mesmo que a planilha tenha uma fórmula lá — recalcular no backend, não confiar no valor da célula)
- Seção RESUMO: Total Entradas + Saldo Anterior, Total Saídas, Saldo final

## Regras de tratamento de linha
- Linha totalmente vazia (sem descrição nem valor) → ignorar silenciosamente, não é erro.
- Linha com descrição mas sem valor → erro de validação, reportar número da linha e campo faltante no resumo do `ImportJob`.
- Valor não-numérico numa célula que deveria ser número → erro de validação, mesma lógica acima.
- Datas: aceitar tanto formato de data Excel (serial number) quanto `DD/MM/AAAA` — normalizar sempre para ISO 8601 internamente.
- Nunca falhar o import inteiro por causa de uma linha inválida — processar o que for válido, listar os erros no resumo, e deixar o usuário decidir se corrige e reimporta ou segue assim.

## Idempotência
Calcular hash do arquivo (conteúdo, não nome) antes de enfileirar. Se já existe `ImportJob` com o mesmo hash e status `done`, avisar o usuário em vez de reprocessar — planilha de culto reenviada por engano é um erro comum e não deve duplicar lançamento.

## O parser e o formulário manual usam o mesmo destino
O resultado do parser (linhas validadas) deve ser convertido para exatamente o mesmo DTO que o formulário de lançamento manual envia — ambos passam pelo mesmo schema Zod e pelo mesmo use case. Ver skill `cota-orcamentaria-rule` para a regra de cota aplicada em ambos os casos.
