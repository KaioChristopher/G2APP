# G2APP

_G2APP = gestão a dois._

Aplicativo de finanças para casal. Vocês dois usam o mesmo ambiente: o que um lança, edita ou exclui aparece na hora para o outro, sem atualizar a página.

**Stack:** React + TypeScript + Tailwind CSS · Supabase (banco, Auth, Realtime, RLS) · Netlify.

> **Importante:** o código foi escrito e revisado, e a lógica de cálculos foi testada, mas o projeto **ainda não foi compilado nem executado** (o ambiente onde foi gerado não tem acesso à internet para instalar as dependências). Siga a seção 5 ("Primeiro teste") antes de usar no dia a dia. Se `npm run build` acusar algum erro, me envie a mensagem que eu corrijo.

---

## O que você precisa configurar manualmente

1. Criar uma conta e um projeto no **Supabase** (gratuito).
2. Rodar o arquivo `schema.sql` no SQL Editor.
3. Configurar as **URLs de autenticação** no Supabase (depois de saber o endereço do Netlify).
4. Copiar **URL** e **chave anon/publishable** do Supabase.
5. Criar uma conta no **Netlify** e cadastrar as duas variáveis de ambiente.
6. Criar as contas de vocês dois e conectar com o código de convite.

---

## 1. Criar o projeto no Supabase

1. Acesse https://supabase.com e crie uma conta (pode entrar com o GitHub).
2. Clique em **New project**.
3. Preencha: **Name** `g2app`; **Database password** (use "Generate" e guarde em local seguro); **Region** `South America (São Paulo)`.
4. Clique em **Create new project** e aguarde 1 a 2 minutos.

## 2. Criar o banco de dados (SQL)

1. No menu lateral do Supabase, abra **SQL Editor** e clique em **New query**.
2. Abra o arquivo `schema.sql` deste projeto, copie **todo** o conteúdo e cole no editor.
3. Clique em **Run**. O resultado esperado é `Success. No rows returned`.

O que esse arquivo cria:

| Item | Função |
|---|---|
| `couples` | O ambiente compartilhado (nome + código de convite) |
| `profiles` | Uma linha por pessoa, ligada ao casal |
| `categories` | Categorias de despesas e receitas do casal |
| `transactions` | Despesas e receitas (valor, data, categoria, observações, quem cadastrou) |
| **Políticas RLS** | Só integrantes do casal leem e alteram os dados dele. Nada é público |
| Funções `create_couple`, `join_couple`, `regenerate_invite_code` | Criar casal, entrar com código (máximo de 2 pessoas), trocar código |
| **Realtime** | Tabelas adicionadas à publicação `supabase_realtime` |

Para conferir o Realtime: **Database → Publications → supabase_realtime** deve listar `transactions`, `categories`, `profiles` e `couples`.
Para conferir o RLS: **Authentication → Policies** mostra as políticas de cada tabela, todas com RLS ativo.

Pode rodar o arquivo de novo sem medo; ele é reexecutável.

## 3. Configurar a autenticação

Em **Authentication**:

1. **Sign In / Providers → Email**: deixe habilitado (já vem assim).
2. Decida sobre a confirmação de e-mail:
   - **Mais simples para vocês dois:** desative **Confirm email**. A conta já entra ativa.
   - Se mantiver ativada, o Supabase só envia poucos e-mails por hora no plano gratuito. Para uso real, configure um SMTP próprio em **Authentication → Emails → SMTP Settings**.
3. **URL Configuration** (faça depois de publicar no Netlify, passo 6):
   - **Site URL:** `https://SEU-SITE.netlify.app`
   - **Redirect URLs:** adicione `https://SEU-SITE.netlify.app/**` e `http://localhost:5173/**`

   Isso garante que os links de confirmação de e-mail e de recuperação de senha voltem para o seu app.

## 4. Variáveis de ambiente e conexão com o Supabase

1. No Supabase: **Project Settings → API** (ou **API Keys**).
2. Copie:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public key** (ou **publishable key**, `sb_publishable_...`) → `VITE_SUPABASE_ANON_KEY`
3. **Nunca** use a chave `service_role` / `secret`. Ela ignora o RLS e jamais deve ir para o front-end.

A chave `anon`/`publishable` é pública por desenho; quem protege os dados é o RLS do passo 2.

## 5. Primeiro teste (no seu computador)

Requisito: Node.js 18 ou superior (https://nodejs.org).

```bash
cd g2app
cp env.example .env        # Windows: copy env.example .env
# edite o .env e cole URL e chave
npm install
npm run typecheck           # confere os tipos (opcional, recomendado)
npm run dev                 # abre em http://localhost:5173
```

Para simular a build do Netlify: `npm run build`.

## Enviar para o GitHub pelo celular

1. Descompacte o ZIP no celular (app **Arquivos** → toque no ZIP → **Extrair**). Vai surgir uma pasta com ~42 arquivos soltos, sem subpastas.
2. No Chrome, abra o seu repositório novo e vazio no GitHub. Se os botões não aparecerem, ative **Versão para computador** (menu ⋮).
3. Toque em **uploading an existing file** (ou **Add file → Upload files**) e depois em **choose your files**.
4. Abra a pasta extraída, selecione **todos** os arquivos (segure um arquivo e use "Selecionar tudo") e confirme.
5. Espere os 42 arquivos aparecerem na lista, role até o fim e toque em **Commit changes**.
6. Confira: na primeira tela do repositório devem aparecer `package.json`, `index.html`, `main.tsx`, `netlify.toml`, `schema.sql` e os demais arquivos.

## 6. Publicar no Netlify

### Opção A (recomendada): via GitHub

1. Crie um repositório **novo e vazio** no GitHub e envie todos os arquivos desta pasta (veja a seção "Enviar pelo celular" abaixo). Nunca envie um arquivo `.env` com suas chaves.
2. No Netlify: **Add new site → Import an existing project → GitHub** e escolha o repositório.
3. As configurações de build já vêm do `netlify.toml` (comando `npm run build`, pasta `dist`).
4. Antes de publicar, abra **Site configuration → Environment variables** e crie:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Clique em **Deploy**. Qualquer alteração futura enviada ao GitHub publica sozinha.

### Opção B: sem GitHub (arrastar e soltar)

1. No seu computador, com o `.env` preenchido, rode `npm install` e `npm run build`.
2. Acesse https://app.netlify.com/drop e arraste a pasta **`dist`** (não a pasta do projeto).
3. As variáveis ficam embutidas na build. Nesta opção o `netlify.toml` não é lido: antes de arrastar, crie dentro de `dist` um arquivo chamado `_redirects` com o texto `/*  /index.html  200`.

Depois de publicado, volte ao passo 3 e preencha **Site URL** e **Redirect URLs** no Supabase com o endereço do Netlify.

Dica: instale no celular pelo navegador (menu → "Adicionar à tela inicial").

## 7. Convidar sua mulher

1. Você abre o app, **Criar conta** e depois **Criar nosso espaço**.
2. Vá em **Configurações**. Em "Convide seu par" aparece o código (ex.: `K7M2X-9QRTP`).
3. Toque em **Enviar convite** (compartilha um link) ou **Copiar código**.
4. Ela abre o link, cria a conta com o e-mail dela e toca em **Entrar com o código**. Se preferir, em vez do link ela escolhe "Entrar no espaço do meu par" e digita o código.
5. Pronto: os dois veem os mesmos dados. O espaço aceita **no máximo 2 pessoas**, e o código de convite deixa de funcionar quando o casal está completo.

## 8. Testar o tempo real

1. Abra o app em dois lugares: seu computador e o celular dela (ou duas janelas, uma delas anônima, cada uma com um usuário).
2. Em um deles, toque em **+** e lance: Nome `Conta de energia`, Valor `180,00`, Categoria `Energia`, Data `10/12/2026`.
3. No outro, **sem atualizar a página**, deve aparecer um aviso ("Fulano registrou a despesa…") e o painel e a lista de Lançamentos já mostram o valor.
4. Teste também editar e excluir em um lado e conferir no outro.
5. Feche e abra o app: os dados continuam lá, pois ficam no Supabase.
6. Teste de segurança: crie uma terceira conta de teste e crie outro espaço; ela não deve ver nenhum dado de vocês.

---

## Estrutura do projeto

Esta versão é **plana**: todos os arquivos ficam na mesma pasta, sem subpastas. Assim dá para enviar tudo ao GitHub pelo celular de uma vez.

```
schema.sql                      banco: tabelas, RLS, funções, Realtime (você cola no Supabase)
netlify.toml                    build e redirecionamento do site
env.example                     modelo das variáveis
index.html · main.tsx · App.tsx entrada e controle de acesso (login → convite → app)
AuthContext · CoupleContext · UIContext      autenticação, dados do casal + tempo real, interface
Login · Onboarding · Home · Transactions · Reports · Settings     telas
Shell · Sheet · TransactionSheet · CategorySheet · Charts · ...    componentes
format.ts · stats.ts · supabase.ts · ...      utilitários
```

## Segurança

- Dados protegidos por RLS: toda leitura e escrita passa por `couple_id = casal da pessoa logada`.
- Nenhuma chave secreta no código. Só a chave pública `anon`/`publishable`, via variável de ambiente.
- Ninguém altera o próprio `couple_id` diretamente; entrar em um casal só pela função `join_couple`.
- `created_by` é definido pelo servidor e não pode ser forjado nem alterado depois.
- O Realtime respeita o RLS para inserções e edições. Eventos de exclusão chegam apenas com o `id` do registro (limitação do Supabase).
- Use senhas fortes e não compartilhe o código de convite depois que o casal estiver completo.

## Limitações conhecidas

- Não há função "sair do casal" ou "remover parceiro" na interface. Se precisar, é feito pelo painel do Supabase (tabela `profiles`).
- Valores em reais (BRL) apenas; sem lançamentos recorrentes ou parcelados.
- Todos os lançamentos são carregados no aparelho (ótimo para uso de casal; para dezenas de milhares de lançamentos seria preciso paginar).

## Problemas comuns

| Sintoma | Solução |
|---|---|
| Build falha com `Rollup failed to resolve import "/main.tsx"` | O arquivo `main.tsx` não foi enviado ao GitHub. Reenvie todos os arquivos |
| Tela "Falta conectar o Supabase" | As variáveis não foram lidas. Confira os nomes e faça novo deploy |
| "Não conseguimos carregar seu perfil" | O `schema.sql` não foi executado (ou deu erro) |
| Deploy do Netlify falha por "secrets scanning" | Já tratado no `netlify.toml` (`SECRETS_SCAN_OMIT_KEYS`) |
| E-mail de confirmação não chega | Desative "Confirm email" ou configure SMTP (passo 3) |
| Não atualiza em tempo real | Confira Database → Publications → `supabase_realtime` |
| Link de e-mail abre `localhost` | Ajuste Site URL / Redirect URLs (passo 3) |
| Link de redefinir senha diz que expirou ou já foi usado | Peça um novo link e use o modelo de e-mail da seção "Redefinição de senha" |

## Redefinição de senha: configuração no Supabase

O e-mail de "Esqueci minha senha" depende de duas configurações no Supabase. Sem elas o link falha.

**1. Endereços permitidos** (Authentication → URL Configuration)
- **Site URL:** o endereço do seu site, por exemplo `https://SEU-SITE.netlify.app` (sem barra no final). Se ficar `http://localhost:3000`, o link do e-mail abre uma página que não existe.
- **Redirect URLs:** adicione os dois: `https://SEU-SITE.netlify.app/**` e `https://SEU-SITE.netlify.app`.

**2. Modelo do e-mail (recomendado, evita "link expirado")**
Alguns programas de e-mail (Gmail, Outlook, antivírus) abrem os links sozinhos para checar segurança e acabam "gastando" o link antes de você tocar. Para evitar isso, em Authentication → Email Templates → **Reset Password**, troque o conteúdo por:

```html
<h2>Redefinir senha</h2>
<p>Toque no link abaixo para criar uma nova senha no G2APP:</p>
<p><a href="{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=recovery">Criar nova senha</a></p>
<p>Se não foi você que pediu, ignore este e-mail.</p>
```

Com esse modelo, o link só é validado quando você toca em **Continuar** dentro do app. O app aceita os dois formatos de link (o padrão e este).

## Atualizações

**Atualização 3: contas a pagar, cartões, economias, modo sozinho ou casal, orçamento**
1. Primeiro rode `atualizacao-3.sql` no SQL Editor do Supabase (só adiciona tabelas e colunas; nenhum dado é perdido; já inclui as atualizações anteriores).
2. Depois envie **todos** os arquivos desta pasta ao GitHub, substituindo os de mesmo nome. O Netlify publica sozinho.

Novidades:
- **Sozinho ou em casal:** no primeiro acesso você escolhe. Em Configurações dá para passar de sozinho para casal (e voltar, enquanto o par não entrou).
- **Contas a pagar:** cadastre vencimentos, repita todo mês e marque como paga. O pagamento vira uma despesa automaticamente.
- **Cartões:** nome, limite, dia de fechamento e vencimento. Ao lançar uma despesa no cartão você escolhe qual cartão foi usado; a tela Cartões mostra a fatura atual e o disponível.
- **Economias (caixinhas):** metas, guardar, retirar e registrar rendimento. Em modo casal, cada pessoa decide se o par pode ver as suas caixinhas (chave "Mostrar minhas economias").
- **Orçamento:** limite mensal por categoria (Configurações → categoria), com alerta na tela Início e nos Relatórios.
- Navegação: Início, Lançamentos, Contas, Mais (Economias, Cartões, Relatórios, Configurações).

Observações: o saldo das caixinhas é um controle à parte e não altera o "Sobrou" do mês. A fatura do cartão soma só os gastos marcados com aquele cartão.
