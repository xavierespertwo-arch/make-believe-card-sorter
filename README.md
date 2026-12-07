# Pulse — Simulador em lote

O Pulse simula aprovações e reprovações com identificadores fictícios. O processamento roda no navegador, e as gateways simuladas são rótulos locais.

[Abrir o simulador](https://make-believe-card-sorter.lovable.app)

## Como usar

1. Na aba **Gerador**, preencha **Matriz de teste** com seis dígitos ou com os 12 dígitos de um registro do Pulse seguidos da validade em `MMAA`. Por exemplo, `453211` e `4532114986211034` escolhem a mesma matriz. Cada linha começa com a raiz e segue o formato `453211-TESTE-498621 | 10/34 | 642`. Gere 1.000 ou 5.000 registros e use **Usar no simulador** ou cole a lista na entrada.
2. Configure as gateways fictícias. Cada registro passa por todas as gateways cadastradas, na ordem da lista. A interface mostra quantos testes o próximo lote vai gerar.
3. Inicie o lote e acompanhe o progresso. Abra **Aprovadas** ou **Reprovadas** para ver os últimos resultados e use o botão de copiar para obter a lista completa.

Cada execução aceita até 10.000 registros e 100.000 resultados simulados. As aprovações se acumulam na sessão. Ao iniciar outro lote, a lista de reprovações é reiniciada.

## Desenvolvimento local

Com Node.js e npm instalados, rode estes comandos na raiz do projeto.

```sh
npm install
npm run dev
```

Use `npm test` para executar os testes, `npm run lint` para verificar o código e `npm run build` para gerar o build. O projeto usa React, TypeScript, TanStack Start e Tailwind CSS.

[Editar no Lovable](https://lovable.dev/projects/cd11619c-8df0-4dd4-968b-fb204c5bf7bf)
