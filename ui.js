const html=htm.bind(React.createElement),{useState:S,useEffect:E}=React
const states=['Aberto','Em andamento','Resolvido'],roles=['Solicitante','Técnico','Administrador'],levels=['Alta','Média','Baixa']
const fmt=x=>new Date(x*1000).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
const mark=html`<div className="brand"><i>◈</i> Nexo</div>`
async function api(path,data={}){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Fila':'1'},body:JSON.stringify(data)})
 const v=await r.json()
 if(!r.ok)throw Error(v.detail||'Falha na operação')
 return v
}
function download(rows){
 const cell=x=>'"'+String(x).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"'
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 a.download='chamados.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function App(){
 const [db,set]=S(null),[demo,D]=S(false),[signup,G]=S(false),[err,X]=S(''),[view,V]=S('Visão geral'),[search,Q]=S(''),[filter,F]=S('Todos'),[modal,M]=S(0),[events,H]=S([]),[clock,T]=S(Date.now()/1000),[dark,K]=S(localStorage.tema==='escuro')
 E(()=>{document.body.classList.toggle('dark',dark);localStorage.tema=dark?'escuro':'claro'},[dark])
 const load=async()=>set(await api('list'))
 E(()=>{api('info').then(v=>D(v.demo));load().catch(()=>{});let timer=setInterval(()=>T(Date.now()/1000),30000);return()=>clearInterval(timer)},[])
 const run=async fn=>{X('');try{await fn()}catch(e){X(e.message)}}
 const submit=fn=>e=>{e.preventDefault();const form=e.currentTarget;run(async()=>fn(Object.fromEntries(new FormData(form)),form))}
 function reset(v='Visão geral'){V(v);M(0);Q('');F('Todos');X('')}
 const login=async(a,data)=>{await api(a,data);reset();await load()}
 const theme=html`<button onClick=${()=>K(!dark)}>${dark?'☀ Claro':'◐ Escuro'}</button>`
 if(!db)return html`<main className="login"><section>${mark}<h1>${signup?'Criar conta':'Central de TI'}</h1>
 <form onSubmit=${submit(d=>login(signup?'register':'login',d))}>
 ${signup&&html`<label>Nome<input name="name" required maxLength="60"/></label>`}
 <label>E-mail<input type="email" name="email" required/></label>
 <label>Senha<input name="password" type="password" minLength="8" placeholder="Mínimo de 8 caracteres" required/></label>
 <button className="primary">${signup?'Cadastrar':'Entrar'}</button></form>
 <button className="link" onClick=${()=>{G(!signup);X('')}}>${signup?'Voltar ao login':'Criar conta de solicitante'}</button>
 ${err&&html`<p className="red">${err}</p>`}
 ${demo&&html`<hr/><small>DEMONSTRAÇÃO · DADOS FICTÍCIOS</small><p>Explore a central sem criar conta.</p><div className="row">${[...roles].reverse().map(r=>html`<button key=${r} onClick=${()=>run(()=>login('demo',{role:r}))}>${r}</button>`)}</div>`}</section></main>`
 const {me,users,tickets}=db,staff=me.role!==roles[0],admin=me.role===roles[2],who=x=>users.find(u=>u.email===x)?.name||'Sem atribuição'
 const late=t=>!t.closed&&t.due<clock
 const selected=tickets.find(t=>t.id===modal)
 const report=view==='Relatórios'
 const rows=tickets.filter(t=>(filter==='Todos'||(filter==='Em atraso'?late(t):t.status===filter))&&[t.title,t.category,who(t.author),'#'+t.id].join(' ').toLowerCase().includes(search.toLowerCase()))
 const see=id=>run(async()=>{H(await api('history',{id}));M(id)})
 const cards=[...states,'Em atraso'].map((label,i)=>({label,n:tickets.filter(t=>i===3?late(t):t.status===label).length}))
 const cats=[...new Set(tickets.map(t=>t.category))].map(c=>[c,tickets.filter(t=>t.category===c).length]).sort((a,b)=>b[1]-a[1])
 const duration=t=>{if(t.closed)return t.closed>t.due?'Fora do SLA':'No prazo';let m=Math.ceil(Math.abs(t.due-clock)/60);return (late(t)?'−':'')+Math.floor(m/60)+'h '+m%60+'min'}
 const exp=()=>download([['ID','Assunto','Categoria','Prioridade','Status','Solicitante','Responsável','Abertura','Prazo','Conclusão'],...rows.map(t=>[t.id,t.title,t.category,t.priority,t.status,who(t.author),who(t.agent),...([t.created,t.due,t.closed].map(x=>x?new Date(x*1000).toISOString():''))])])
 const options=arr=>arr.map(x=>html`<option key=${x}>${x}</option>`)
 return html`<div className="wrap"><aside>${mark}<small>ESPAÇO DE TRABALHO</small>
 <nav>${['Visão geral','Chamados','Relatórios',...(admin?['Equipe']:[])].map((v,i)=>html`<button key=${v} className=${v===view?'active':''} onClick=${()=>reset(v)}><b>${['▦','▤','▥','◎'][i]}</b>${v}</button>`)}</nav>
 <footer><strong>${me.name}</strong><p>${me.role}</p><button onClick=${()=>run(async()=>{await api('logout');set(null);G(false);reset()})}>Sair da conta</button></footer></aside>
 <main><header><span>${demo?'Ambiente de demonstração':'Central de suporte'} · TI</span><div className="row"><button onClick=${()=>run(load)}>↻ Atualizar</button>${theme}</div></header>
 <div className="between"><h1>${view}</h1><button className="primary" onClick=${()=>{X('');M(-1)}}>＋ Novo chamado</button></div>
 ${err&&!modal&&html`<p className="red">${err}</p>`}
 ${view==='Equipe'?html`<section><h2>Pessoas e permissões</h2>${users.map(u=>html`<div className="person" key=${u.email}><div>${u.name}<p>${u.email.includes('@')?u.email:'Demonstração'}</p></div>
 <select aria-label=${'Perfil de '+u.name} value=${u.role} disabled=${!u.email.includes('@')||u.email===me.email} onChange=${e=>run(async()=>{await api('role',{email:u.email,role:e.target.value});await load()})}>${options(roles)}</select></div>`)}</section>`:html`
 ${report&&html`<section><h2>Cumprimento de SLA por prioridade</h2><p>Base completa · apenas chamados concluídos entram no cálculo do percentual.</p>
 <div className="scroll"><table><thead><tr><th>Prioridade</th><th>Em aberto</th><th>Concluídos</th><th>No prazo</th><th>SLA cumprido</th></tr></thead><tbody>
 ${levels.map(x=>{const all=tickets.filter(t=>t.priority===x),done=all.filter(t=>t.closed),ok=done.filter(t=>t.closed<=t.due).length
 return html`<tr key=${x}><td>${x}</td><td>${all.length-done.length}</td><td>${done.length}</td><td>${ok}</td><td>${done.length?Math.round(100*ok/done.length)+'%':'—'}</td></tr>`})}
 </tbody></table></div></section>`}
 ${view==='Visão geral'&&html`<div className="cards">${cards.map((c,i)=>html`<button key=${i} className=${'card c'+i+(filter===c.label?' chosen':'')} onClick=${()=>F(filter===c.label?'Todos':c.label)}><span>${['Abertos','Em andamento','Resolvidos','Em atraso'][i]}</span><strong>${c.n}</strong></button>`)}</div>
 <div className="charts"><section><h2>Volume por categoria</h2>${cats.map(([c,n])=>html`<div className="bar" key=${c}><span>${c}</span><div><i style=${{width:n/cats[0][1]*100+'%'}}></i></div><b>${n}</b></div>`)}</section>
 <section><h2>Distribuição da fila</h2><div className="ringbox"><div className="ring" style=${{background:tickets.length?'conic-gradient(#5285ed 0 '+cards[0].n/tickets.length*100+'%,#edb04e 0 '+(1-cards[2].n/tickets.length)*100+'%,#0da58f 0)':'var(--line)'}}><strong>${tickets.length}</strong></div><div>${cards.slice(0,3).map((c,i)=>html`<p key=${i} className=${'c'+i}><em></em>${c.label} · ${c.n}</p>`)}</div></div></section></div>`}
 <section className="list"><div className="between"><h2>Chamados · ${rows.length}</h2><div className="row"><input aria-label="Buscar" placeholder="Buscar chamado…" value=${search} onInput=${e=>Q(e.target.value)}/><select aria-label="Filtrar por status" value=${filter} onChange=${e=>F(e.target.value)}>${options(['Todos',...states,'Em atraso'])}</select><button onClick=${exp}>Exportar CSV</button></div></div>
 <div className="scroll"><table><thead><tr>${['Chamado','Prioridade','Status','Responsável','SLA restante'].map(x=>html`<th key=${x}>${x}</th>`)}</tr></thead>
 <tbody>${rows.map(t=>html`<tr key=${t.id} onClick=${()=>see(t.id)}><td><button className="link">#${t.id} · ${t.title}</button><p>${t.category} · ${fmt(t.created)}</p></td>
 <td className=${'c'+[3,1,0][levels.indexOf(t.priority)]}><em></em>${t.priority}</td><td><span className=${'pill c'+states.indexOf(t.status)}>${t.status}</span></td><td>${who(t.agent)}</td><td className=${late(t)||t.closed>t.due?'red':''}>${duration(t)}</td></tr>`)}</tbody></table></div>
 ${!rows.length&&html`<p>Nenhum chamado encontrado.</p>`}</section>`}
 </main>
 ${modal!==0&&html`<div className="shade" onClick=${e=>{if(e.target===e.currentTarget)M(0)}}><section role="dialog" aria-modal="true"><div className="between"><h2>${selected?'Chamado #'+modal:'Novo chamado'}</h2><button aria-label="Fechar" onClick=${()=>{M(0);X('')}}>✕</button></div>
 ${err&&html`<p className="red">${err}</p>`}
 ${!selected?html`<form onSubmit=${submit(async d=>{let {id}=await api('create',d);await load();reset('Chamados');await see(id)})}>
 <label>Assunto<input name="title" required maxLength="100"/></label><label>Categoria<select name="category">${options(['Acessos','Equipamentos','Rede','Software','Outros'])}</select></label>
 <label>Prioridade<select name="priority" defaultValue="Média">${options(levels)}</select></label>
 <p>Prazo em horas corridas · Alta 4h · Média 12h · Baixa 24h</p>
 <label>Descrição<textarea name="body" required maxLength="2000" placeholder="Use somente dados fictícios."></textarea></label><button className="primary">Criar chamado</button></form>`:html`
 <h2>${selected.title}</h2><p>${who(selected.author)} · ${selected.category} · ${selected.priority}</p><div className="note">${selected.body}</div>
 <p>${selected.status} · Prazo ${fmt(selected.due)}</p>
 ${staff&&!selected.closed&&html`<button className="primary" onClick=${()=>run(async()=>{await api('advance',{id:modal,status:selected.status});await load();await see(modal)})}>${selected.status===states[0]?'Assumir chamado':'Marcar como resolvido'}</button>`}
 <hr/><h2>Histórico</h2>${events.map(e=>html`<div className="note" key=${e.id}><p>${e.person} · ${fmt(e.stamp)}</p>${e.note}</div>`)}
 <form onSubmit=${submit(async(d,f)=>{await api('comment',{id:modal,...d});f.reset();await see(modal)})}><textarea name="note" aria-label="Comentário" required maxLength="1000" placeholder="Escreva um comentário…"></textarea><button>Comentar</button></form>`}
 </section></div>`}</div>`
}
ReactDOM.createRoot(document.getElementById('root')).render(html`<${App}/>`)
