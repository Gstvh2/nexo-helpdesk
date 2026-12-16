# Nexo · Central de TI

Uma fila de suporte com três perfis, do registro do problema ao relatório de prazos. Projeto de portfólio desenvolvido com auxílio do Codex. Use somente dados fictícios.

## Executar no Windows

Extraia o projeto e abra o PowerShell nesta pasta. Use Python 3.12.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Acesse http://127.0.0.1:8765 e escolha um perfil na área de demonstração. O primeiro início cria dez exemplos em SQLite. Para parar, use Ctrl+C. A fila persiste em demo.db. As sessões expiram em oito horas ou ao reiniciar.

1. Entre como solicitante e abra um chamado com prioridade alta.
2. Saia e entre como técnico. Abra o chamado, assuma o atendimento, comente e marque como resolvido.
3. Em Relatórios, confira o cumprimento do SLA. A exportação CSV usa a busca e o filtro da tabela, com datas em UTC. A interface usa o fuso do navegador.
4. Como administrador, use Equipe para alterar o perfil de contas cadastradas. Os três perfis de exemplo são fixos.

## Regras da demonstração

O solicitante só vê os próprios chamados. Técnicos e administradores podem atender qualquer chamado. O primeiro a assumir fica registrado como responsável. O prazo conta horas corridas desde a abertura, sem pausa. Alta tem 4h, média 12h e baixa 24h. O percentual corresponde aos resolvidos dentro do prazo divididos pelos resolvidos da mesma prioridade. Os gráficos mostram a base visível completa. Use Atualizar para buscar alterações de outros usuários.

## Desenvolvimento

React 18.3.1 e HTM 3.1.1 estão incluídos com licenças, sem etapa de compilação. A API FastAPI usa SQLite por padrão ou psycopg para PostgreSQL. Para executar os testes com um SQLite temporário, rode `.\.venv\Scripts\python.exe -m unittest -v`.

Para testar PostgreSQL, configure DATABASE_URL no ambiente com uma conexão para um banco vazio com permissão de criar tabelas. A demonstração fica desativada nesse modo. Para SQLite sem exemplos, defina DEMO=0. Em ambos, ADMIN_EMAIL indica o e-mail em minúsculas da primeira conta administrativa a cadastrar localmente. O cadastro não verifica posse de e-mail. Não compartilhe acesso nem publique o servidor.

**Limites:** projeto local, sem uso em produção. As contas de demonstração dispensam senha e podem ler todos os dados do ambiente através do perfil administrador. Não use informações reais ou credenciais reutilizadas. PostgreSQL ainda não foi testado. Antes de implantar, substitua o acesso demonstrativo e o provisionamento por e-mail por autenticação verificada, adote HTTPS, proteja o cadastro, limite tentativas e valide permissões, backup e retenção.
