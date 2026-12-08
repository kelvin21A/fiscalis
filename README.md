# Fiscalis

Fundação modular de uma plataforma de inteligência tributária para escritórios contábeis e empresas brasileiras.

## Disponível nesta etapa

- Autenticação, perfil pessoal com edição do nome de exibição e ambientes de trabalho.
- Criação de ambientes para escritórios ou empresas independentes.
- Cadastro e busca de organizações, com histórico de ações.
- Estrutura para estabelecimentos, produtos, serviços, documentos, análises e tarefas futuras.
- Arquivos fiscais em armazenamento privado e acesso aos dados protegido por RLS.

## Verificação da fundação

Em dezembro de 2026, foram verificados com uma conta de teste: criação de ambiente e empresa, leitura após recarregar, busca, edição persistente de perfil, navegação no celular e saída segura. O acesso de cliente foi exercitado sem concessão (nenhuma empresa visível) e com concessão de leitura (somente a empresa autorizada visível; edição negada). Os dados fictícios foram removidos após a verificação.

Os testes locais de validação e navegação ficam em `src/test`; execute `bun run test -- --maxWorkers=2`.

## Limites desta etapa

Importação e análise de XML, pesquisa tributária, simulação da reforma, cadastro de estabelecimentos e catálogos pela interface, convites e gestão visual de concessões ainda não estão disponíveis. As tarefas de processamento são apenas uma estrutura futura, sem consumidor ativo. Nenhuma classificação fiscal ou valor tributário é preenchido automaticamente. A confirmação por e-mail e os fluxos externos de login não foram exercitados nesta verificação.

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
