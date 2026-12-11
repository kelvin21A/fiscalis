# Fiscalis

Fundação modular de uma plataforma de inteligência tributária para escritórios contábeis e empresas brasileiras.

## Disponível nesta etapa

- Autenticação, perfil pessoal e ambientes isolados para escritórios ou empresas independentes.
- Empresas e estabelecimentos com CNPJ numérico ou alfanumérico validado, busca e histórico de ações.
- Consulta cadastral pública por CNPJ para preenchimento assistido, sempre sujeita à conferência do usuário.
- Perfis fiscais por vigência com regime, CNAE, UF, município e fonte de confirmação.
- Simulação do Simples Nacional por anexo, RBT12 e Fator R; cálculo por parâmetros explícitos, memória e histórico privado.
- Importação privada de XML NF-e/NFC-e com parser seguro, chave de acesso, titularidade e totais validados.
- Diagnóstico preliminar por item com NCM, CFOP, CST/CSOSN e evidências de PIS/COFINS monofásico e ICMS-ST.
- Central de ferramentas e páginas dedicadas para Monitor SEFAZ, pesquisa de NCM e consulta de CNPJ.
- Monitor oficial da NF-e para 27 UFs e servidores SVC, sem tratar falha do monitor como indisponibilidade confirmada.
- Pesquisa de NCM por famílias de triagem e fontes legais, sem atribuir enquadramento ou alíquota automaticamente.
- Validação de certificado A1 no servidor com titularidade ICP-Brasil e vigência; metadados exibidos apenas na sessão nesta etapa.
- Arquivos fiscais em armazenamento privado e acesso aos dados protegido por RLS.

## Verificação da fundação

Em dezembro de 2026, foram verificados com uma conta de teste: criação de ambiente e empresa, leitura após recarregar, busca, edição persistente de perfil, navegação no celular e saída segura. O acesso de cliente foi exercitado sem concessão (nenhuma empresa visível) e com concessão de leitura (somente a empresa autorizada visível; edição negada). Os dados fictícios foram removidos após a verificação.

Os testes locais de validação e navegação ficam em `src/test`; execute `bun run test -- --maxWorkers=2`.

## Limites desta etapa

A plataforma ainda não baixa documentos diretamente da Receita, não transmite NF-e e não emite DAS. A consulta pública de CNPJ usa dados cadastrais agregados pela BrasilAPI e não substitui a confirmação oficial. A pesquisa de NCM é uma triagem de famílias, não uma tabela fiscal completa nem recomendação automática de CST, CSOSN, CEST ou alíquota. O diagnóstico do XML evidencia o que está declarado no arquivo e não calcula economia tributária sem validação profissional.

O monitor consulta a página pública de disponibilidade da NF-e, não publica cStat e não discrimina todos os serviços de NFC-e. Falha na consulta ao monitor não confirma indisponibilidade da SEFAZ nem autoriza contingência. Os metadados do certificado A1 ainda não são persistidos; catálogos completos pela interface, convites e gestão visual de concessões permanecem para etapas futuras. As tarefas de processamento são apenas uma estrutura futura, sem consumidor ativo.

O Simples Nacional está limitado ao cenário ordinário confirmado pelo usuário: empresa com mais de 12 meses, receitas internas por competência, RBT12 consolidada até R$ 3.600.000, competências de 2018 a 2026, sem substituição tributária, monofásicos, exportação, retenção de ISS, benefícios ou sublimite excedido. Cada simulação representa uma atividade/anexo, não o DAS total; o Anexo IV não inclui CPP. CNPJ identifica o estabelecimento, mas não define regime ou alíquota. A apuração oficial exige validação profissional.

## Cooperação com outra IA de código

1. Conecte o projeto ao GitHub nas configurações do Lovable; esta etapa depende da sua conta e autorização.
2. Clone o repositório e abra no VS Code. Gemini Code Assist oferece uma modalidade gratuita; confira os limites atuais do provedor. Continue com Ollama permite usar um modelo local sem tarifa por chamada, mas exige computador compatível.
3. Peça mudanças pequenas, em uma área por vez. Oriente a IA a ler `AGENTS.md`, preservar TanStack Start, os arquivos gerados e as fronteiras de autenticação.
4. Use apenas exemplos fictícios. Não envie `.env`, sessões, chaves privadas, documentos fiscais ou dados de clientes para outra IA.
5. Execute `bunx vitest run --maxWorkers=2`, revise o resultado e sincronize as alterações com a branch conectada. Evite edições simultâneas no mesmo arquivo pelo Lovable e pela IA externa.
6. Solicite alterações de estrutura de dados e permissões pelo Lovable. A sincronização do código não publica o aplicativo automaticamente.

Exemplo de pedido: “Leia AGENTS.md e adicione testes independentes de limites das faixas do Simples Nacional, usando dados fictícios. Não altere alíquotas, autenticação, arquivos gerados nem estrutura de dados; apresente o que mudou e os testes executados.”

Não foi conectado um segundo provedor de IA ao aplicativo. Esta cooperação ocorre no desenvolvimento do código; cotas gratuitas não transferem créditos para o Lovable.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/96626ebd-02f7-432c-a54e-da31ff37761f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
