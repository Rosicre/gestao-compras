# Gestão de Compras

Sistema web para organizar o processo de compras de restaurantes, começando pela operação do Dom Marv e preparado para evoluir para um produto SaaS.

## Objetivo

Centralizar o fluxo de compras em um único sistema, reduzindo controles manuais em planilhas e melhorando a rastreabilidade de cotações, pedidos, recebimentos e ocorrências.

## Primeiro objetivo funcional (MVP)

Entregar um fluxo completo e confiável:

1. Cadastro de fornecedores.
2. Cadastro de produtos e unidades.
3. Registro e comparação de cotações de até quatro fornecedores.
4. Geração e acompanhamento de pedidos de compra.
5. Registro do recebimento total ou parcial.
6. Registro e resolução de divergências e ocorrências.

## Evolução planejada

- Histórico e análise de preços por produto e fornecedor.
- Painel gerencial de compras.
- Curva ABC e apoio à análise de CMV.
- Preparação para comunicação de pedidos por WhatsApp.
- Arquitetura multiempresa (multi-tenant) para uma futura oferta SaaS.
- Recursos de inteligência artificial para apoiar decisões de compra, depois que os dados e o fluxo principal estiverem consistentes.

## Tecnologias previstas

- Next.js
- PostgreSQL
- Neon (banco de dados)
- Vercel (hospedagem)

As versões e decisões técnicas serão definidas durante a configuração inicial do projeto.

## Princípios do projeto

- Começar com uma operação real e validar cada etapa.
- Priorizar clareza, confiabilidade e facilidade de uso.
- Não armazenar senhas, tokens ou credenciais no repositório.
- Não versionar planilhas operacionais com preços, fornecedores ou outros dados comerciais reais.
- Usar variáveis de ambiente para configurações e credenciais.
- Evoluir para multiempresa sem complicar desnecessariamente a primeira versão.

## Status

**Fase 1 — Fundação do projeto.**

Próxima entrega: configurar a aplicação, preparar o banco de dados e definir a primeira estrutura de cadastros.
