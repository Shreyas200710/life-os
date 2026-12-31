/* LIFE OS — browser app. Google APIs use OAuth tokens held in memory only. */
const $ = id => document.getElementById(id);
const KEY='lifeos-v1';
const HEADERS={
 Goals:['id','area','title','why','targetDate','measure','progress','status','nextMilestone'],
 Tasks:['id','goalId','area','title','nextAction','minutes','deadline','status','priority','importance','urgency','dependency','createdAt','completedAt'],
 Plans:['date','start','end','title','taskId','purpose','type','status','calendarEventId']
};
let db={Goals:[],Tasks:[],Plans:[]}, tokenClient=null, accessToken=null, tokenExpiry=0, activeView='dashboard';
const todayISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const uid=prefix=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateFmt=s=>s?new Date(s+'T00:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short'}):'No deadline';
const toast=m=>{const t=$('toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',3000)};
function saveLocal(){localStorage.setItem(KEY,JSON.stringify(db))}
function loadLocal(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');db={Goals:Array.isArray(v.Goals)?v.Goals:[],Tasks:Array.isArray(v.Tasks)?v.Tasks:[],Plans:Array.isArray(v.Plans)?v.Plans:[]}}catch(e){db={Goals:[],Tasks:[],Plans:[]}}}
function score(t){
 const today=todayISO(), days=t.deadline?Math.ceil((new Date(t.deadline+'T23:59:00')-new Date())/86400000):99;
 const deadline=days<0?38:days===0?34:days<=2?27:days<=7?18:days<=14?9:0;
 const label={P1:14,P2:9,P3:4,P4:0}[t.priority]||0;
 const importance=(+t.importance||3)*6, urgency=(+t.urgency||3)*5;
 const dependency=t.dependency?4:0;
 return Math.round(importance+urgency+deadline+label+dependency);
}
function sortedTasks(){return db.Tasks.filter(t=>t.status!=='Completed'&&t.status!=='Blocked').sort((a,b)=>score(b)-score(a))}
function activeTasks(){return db.Tasks.filter(t=>t.status!=='Completed')}
function render(){
 const active=activeTasks(), done=db.Tasks.filter(t=>t.status==='Completed'), overdue=active.filter(t=>t.deadline&&t.deadline<todayISO());
 const goals=db.Goals.filter(g=>g.status!=='Archived'), progress=goals.length?Math.round(goals.reduce((a,g)=>a+(+g.progress||0),0)/goals.length):0;
 $('statActive').textContent=active.length;$('statDone').textContent=done.filter(t=>t.completedAt&&t.completedAt>=weekStart()).length;$('statOverdue').textContent=overdue.length;$('statProgress').textContent=progress+'%';
 $('aRate').textContent=(db.Tasks.length?Math.round(done.length/db.Tasks.length*100):0)+'%';$('aDone').textContent=done.length;$('aGoals').textContent=goals.length;$('aLate').textContent=overdue.length;
 const next=sortedTasks().slice(0,5);
 $('todayTasks').innerHTML=next.length?next.map(taskCard).join(''):'<div class="empty">No active tasks. Add a goal or capture your next task.</div>';
 const dayTasks=db.Plans.filter(p=>p.date===todayISO()&&p.type==='Task'), dayDone=dayTasks.filter(p=>p.status==='Completed').length;
 $('dayBadge').textContent=new Date().getDay()%6===0?'WEEKEND':'WEEKDAY';
 $('focusTitle').textContent=next[0]?.title||'Choose your most important task';$('focusText').textContent=next[0]?`Priority score ${score(next[0])}. ${next[0].nextAction||'Define the next action before starting.'}`:'Your highest-impact task will appear here.';
 $('dayProgress').style.width=(dayTasks.length?dayDone/dayTasks.length*100:0)+'%';$('dayProgressText').textContent=`${dayDone} of ${dayTasks.length} planned tasks completed`;
 $('dashGoals').innerHTML=goals.slice(0,4).map(goalCard).join('')||'<div class="empty">Add your first meaningful goal.</div>';
 $('upcoming').innerHTML=active.filter(t=>t.deadline).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,5).map(t=>`<div class="goal"><div class="goalrow"><b>${esc(t.title)}</b><span class="pill">${dateFmt(t.deadline)}</span></div><div class="goalmeta">${esc(t.area)} · ${t.deadline<todayISO()?'Overdue':'Upcoming'}</div></div>`).join('')||'<div class="empty">No deadlines recorded.</div>';
 renderTasks();renderGoals();renderPlan();renderAnalytics();renderBrief();
 $('todayLabel').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
 $('pageTitle').textContent=({dashboard:'Good morning.',tasks:'Task command.',goals:'Build what matters.',planner:'Own your day.',analytics:'Progress, made visible.',assistant:'Your thinking partner.',settings:'Your system, your rules.'})[activeView];
 $('pageSub').textContent=({dashboard:'A clear view of what matters next.',tasks:'Capture, prioritise and finish.',goals:'Long-term direction. Short-term action.',planner:'A realistic schedule built around your routine.',analytics:'Track outcomes and spot bottlenecks.',assistant:'Evidence-based recommendations from your own records.',settings:'Connect your Google account and manage your data.'})[activeView];
}
function weekStart(){const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function taskCard(t){return `<div class="task"><div class="taskbody"><div class="tasktitle">${esc(t.title)}</div><div class="taskmeta">${esc(t.area)} · ${t.deadline?'Due '+dateFmt(t.deadline):'No deadline'} · Score ${score(t)}</div></div><span class="priority ${String(t.priority||'P3').toLowerCase()}">${esc(t.priority||'P3')}</span><button class="btn" onclick="completeTask('${t.id}')">✓</button></div>`}
function goalCard(g){return `<div class="goal"><div class="goalrow"><div class="goalname">${esc(g.title)}</div><span class="pill">${+g.progress||0}%</span></div><div class="goalmeta">${esc(g.area)} · ${g.targetDate?dateFmt(g.targetDate):'No target date'}</div><div class="progress"><span style="width:${Math.max(0,Math.min(100,+g.progress||0))}%"></span></div></div>`}
function renderTasks(){
 const q=($('taskSearch')?.value||'').toLowerCase(), f=$('taskFilter')?.value||'all', p=$('priorityFilter')?.value||'all';
 const rows=db.Tasks.filter(t=>(t.title+' '+t.area).toLowerCase().includes(q)&&(f==='all'||t.status===f)&&(p==='all'||t.priority===p)).sort((a,b)=>score(b)-score(a));
 $('taskRows').innerHTML=rows.map(t=>`<tr><td><b>${esc(t.title)}</b><div class="taskmeta">${esc(t.nextAction||'')}</div></td><td>${esc(t.area)}</td><td><span class="priority ${String(t.priority).toLowerCase()}">${esc(t.priority)}</span></td><td>${dateFmt(t.deadline)}</td><td>${esc(t.status)}</td><td><b>${score(t)}</b></td><td><button class="btn" onclick="editTask('${t.id}')">Edit</button> <button class="btn" onclick="completeTask('${t.id}')">✓</button></td></tr>`).join('')||'<tr><td colspan="7">No matching tasks.</td></tr>';
}
function renderGoals(){
 $('goalCards').innerHTML=db.Goals.map(g=>`<div class="card"><div class="sectionhead"><h2>${esc(g.title)}</h2><span class="pill">${+g.progress||0}%</span></div><div class="sub">${esc(g.area)} · ${g.targetDate?dateFmt(g.targetDate):'No target date'}</div><div class="progress"><span style="width:${Math.max(0,Math.min(100,+g.progress||0))}%"></span></div><p class="hint">${esc(g.why||'No reason recorded.')}</p><p class="hint"><b>Next milestone:</b> ${esc(g.nextMilestone||'Not defined')}</p><button class="btn" onclick="updateGoal('${g.id}')">Update progress</button></div>`).join('')||'<div class="empty">No goals yet. Start with one outcome you genuinely care about.</div>';
 $('tGoal').innerHTML='<option value="">No linked goal</option>'+db.Goals.map(g=>`<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('');
 $('goalAnalytics').innerHTML=db.Goals.map(g=>goalCard(g)).join('')||'<div class="empty">No goal data yet.</div>';
}
function renderPlan(){
 const items=db.Plans.filter(p=>p.date===todayISO()).sort((a,b)=>a.start.localeCompare(b.start));
 $('plannerDate').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
 $('planCount').textContent=items.length+' BLOCKS';
 $('scheduleList').innerHTML=items.map(p=>`<div class="scheduleitem"><div class="time">${esc(p.start)}–${esc(p.end)}</div><div><b>${esc(p.title)}</b><div class="taskmeta">${esc(p.purpose||p.type)} · ${esc(p.status||'Planned')}</div>${p.type==='Task'&&p.status!=='Completed'?`<button class="btn" style="margin-top:7px" onclick="completePlanTask('${p.taskId}')">Mark complete</button>`:''}</div></div>`).join('')||'<div class="empty">No plan yet. Select “Auto-plan my day” to create your schedule.</div>';
}
function renderAnalytics(){
 const notes=[];const late=activeTasks().filter(t=>t.deadline&&t.deadline<todayISO());
 if(late.length)notes.push(`<div class="goal"><b>${late.length} overdue task(s)</b><div class="goalmeta">Review deadlines and decide what to renegotiate, reduce or complete first.</div></div>`);
 const unsized=activeTasks().filter(t=>!t.minutes||!t.nextAction);
 if(unsized.length)notes.push(`<div class="goal"><b>${unsized.length} task(s) need better definition</b><div class="goalmeta">Add an estimate and a concrete next action to make them schedulable.</div></div>`);
 if(activeTasks().length>12)notes.push('<div class="goal"><b>High active workload</b><div class="goalmeta">More than 12 active tasks. Consider parking low-impact work.</div></div>');
 if(!notes.length)notes.push('<div class="goal"><b>Workload looks manageable</b><div class="goalmeta">Keep reviewing deadlines and make sure every active task has a next action.</div></div>');
 $('healthNotes').innerHTML=notes.join('');
}
function renderBrief(){
 const tasks=sortedTasks(), overdue=activeTasks().filter(t=>t.deadline&&t.deadline<todayISO()), due=activeTasks().filter(t=>t.deadline&&t.deadline<=addDays(todayISO(),3));
 const items=[`Top recommendation: ${tasks[0]?tasks[0].title:'Add a task tied to a goal.'}`,`${overdue.length} overdue task(s) need a decision.`,` ${due.length} task(s) are due within three days.`,` ${db.Goals.length} goal(s) are being tracked.`,'Keep no more than 3 major outcomes in one day.'];
 $('briefing').innerHTML=items.map(x=>`<div class="goal">${esc(x)}</div>`).join('');
}
function addDays(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)}
function completeTask(id){const t=db.Tasks.find(x=>x.id===id);if(!t)return;t.status='Completed';t.completedAt=todayISO();saveLocal();render();syncIfConnected().catch(e=>toast('Saved locally. Sync issue: '+e.message));toast('Task marked complete.')}
function completePlanTask(id){completeTask(id);const p=db.Plans.find(x=>x.date===todayISO()&&x.taskId===id);if(p)p.status='Completed';saveLocal();render()}
function editTask(id){const t=db.Tasks.find(x=>x.id===id);if(!t)return;openTask(t)}
function openTask(t=null){$('taskModalTitle').textContent=t?'Edit task':'Add task';$('taskId').value=t?.id||'';$('tTitle').value=t?.title||'';$('tArea').value=t?.area||'Career';$('tGoal').value=t?.goalId||'';$('tDeadline').value=t?.deadline||'';$('tMinutes').value=t?.minutes||60;$('tImportance').value=t?.importance||3;$('tUrgency').value=t?.urgency||3;$('tPriority').value=t?.priority||'P2';$('tStatus').value=t?.status||'Pending';$('tNotes').value=t?.nextAction||'';$('taskModal').classList.add('open')}
function openGoal(){$('goalForm').reset();$('gProgress').value=0;$('goalModal').classList.add('open')}
function updateGoal(id){const g=db.Goals.find(x=>x.id===id);if(!g)return;const v=prompt('New progress percentage (0–100):',g.progress||0);if(v===null)return;const n=Number(v);if(!Number.isFinite(n)||n<0||n>100){toast('Enter a number from 0 to 100.');return}g.progress=n;saveLocal();render();syncIfConnected().catch(()=>{});}
$('taskForm').addEventListener('submit',e=>{e.preventDefault();const id=$('taskId').value;const old=db.Tasks.find(t=>t.id===id);const t={id:id||uid('T'),goalId:$('tGoal').value,area:$('tArea').value,title:$('tTitle').value.trim(),nextAction:$('tNotes').value.trim(),minutes:+$('tMinutes').value||60,deadline:$('tDeadline').value,status:$('tStatus').value,priority:$('tPriority').value,importance:+$('tImportance').value,urgency:+$('tUrgency').value,dependency:'',createdAt:old?.createdAt||todayISO(),completedAt:$('tStatus').value==='Completed'?(old?.completedAt||todayISO()):''};if(old)Object.assign(old,t);else db.Tasks.push(t);saveLocal();$('taskModal').classList.remove('open');render();syncIfConnected().catch(e=>toast('Saved locally; Google sync failed: '+e.message));toast('Task saved.')});
$('goalForm').addEventListener('submit',e=>{e.preventDefault();db.Goals.push({id:uid('G'),area:$('gArea').value,title:$('gTitle').value.trim(),why:$('gWhy').value.trim(),targetDate:$('gDate').value,measure:$('gMeasure').value.trim(),progress:+$('gProgress').value||0,status:'Active',nextMilestone:''});saveLocal();$('goalModal').classList.remove('open');render();syncIfConnected().catch(e=>toast('Saved locally; Google sync failed: '+e.message));toast('Goal saved.')});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).classList.remove('open'));
document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>showView(b.dataset.goto));
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if(b.dataset.action==='schedule')makePlan();if(b.dataset.action==='goal')openGoal();if(b.dataset.action==='assistant')showView('assistant');if(b.dataset.action==='review')dailyReview()});
function showView(v){activeView=v;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id==='view-'+v));document.querySelectorAll('#nav button').forEach(x=>x.classList.toggle('active',x.dataset.view===v));render()}
$('nav').addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(b)showView(b.dataset.view)});
$('addTask').onclick=$('addTaskTop').onclick=()=>openTask();$('addGoal').onclick=openGoal;
$('taskSearch').oninput=renderTasks;$('taskFilter').onchange=renderTasks;$('priorityFilter').onchange=renderTasks;
$('makePlan').onclick=makePlan;$('refreshBrief').onclick=renderBrief;
function minTime(s){const [h,m]=s.split(':').map(Number);return h*60+m}
function hhmm(m){return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`}
async function makePlan(){
 const date=todayISO(), weekday=new Date().getDay(), weekend=weekday===0||weekday===6;
 let busy=[];
 if(accessToken){try{busy=await getCalendarBusy(date)}catch(e){toast('Could not read existing Calendar events; planning without conflict checks. '+e.message)}}
 db.Plans=db.Plans.filter(p=>p.date!==date);
 const blocks=[];
 const add=(start,end,title,type,purpose='',taskId='')=>blocks.push({date,start:hhmm(start),end:hhmm(end),title,type,purpose,taskId,status:'Planned',calendarEventId:''});
 add(5*60+30,5*60+45,'Wake up & morning routine','Routine','Hydrate, hygiene and get ready');
 add(5*60+45,6*60+30,'Morning workout','Fitness','Strength, cardio or mobility');
 add(6*60+30,6*60+50,'Recovery & shower','Routine','Cool down and get ready');
 add(6*60+50,8*60+15,'Priority learning block','Focus','Highest-impact learning or academic task');
 add(8*60+15,9*60,'Breakfast & preparation','Routine','Breakfast and commute buffer');
 if(!weekend)add(9*60,16*60,'College / fixed commitment','Fixed','Protected commitment');
 let windows=weekend?[[9*60,12*60],[13*60,17*60],[18*60,20*60]]:[[17*60,18*60+30],[18*60+45,20*60+15]];
 let tasks=sortedTasks().filter(t=>t.minutes>0).slice(0,4), wi=0,cursor=windows[0][0];
 for(const t of tasks){let dur=Math.max(25,Math.min(120,+t.minutes||45)),placed=false;while(wi<windows.length){const [s,e]=windows[wi];cursor=Math.max(cursor,s);let candidate=cursor;while(candidate+dur<=e){const collision=busy.some(b=>candidate<b.end&&candidate+dur>b.start)||blocks.some(b=>candidate<minTime(b.end)&&candidate+dur>minTime(b.start));if(!collision)break;candidate+=15;}if(candidate+dur<=e){add(candidate,candidate+dur,t.title,'Task',t.nextAction,t.id);cursor=candidate+dur+15;placed=true;break;}wi++;if(wi<windows.length)cursor=windows[wi][0];}if(!placed)continue;}
 add(20*60+15,21*60,'Dinner & personal time','Personal','Eat and decompress');
 add(21*60,21*60+30,'Daily review','Review','Update tasks and plan tomorrow');
 add(21*60+30,22*60+30,'Wind down & sleep preparation','Routine','No demanding work');
 db.Plans.push(...blocks);saveLocal();render();if(accessToken){try{await syncCalendar();toast('Day planned and synced to Google Sheets and Calendar.')}catch(e){toast('Plan saved locally; Google sync issue: '+e.message)}}else{toast('Day plan created locally. Connect Google to sync Sheets and Calendar.')}
}
function dailyReview(){const open=activeTasks(),done=db.Tasks.filter(t=>t.status==='Completed');const msg=`Daily review\n\nCompleted: ${done.length}\nStill active: ${open.length}\nOverdue: ${open.filter(t=>t.deadline&&t.deadline<todayISO()).length}\n\nWhat blocked you today? What is tomorrow's one most important outcome?`;chatSay(msg,'ai');showView('assistant')}
function chatSay(text,who){const el=document.createElement('div');el.className='bubble '+who;el.textContent=text;$('chatlog').appendChild(el);$('chatlog').scrollTop=$('chatlog').scrollHeight}
function managerReply(q){
 const tasks=sortedTasks(), overdue=activeTasks().filter(t=>t.deadline&&t.deadline<todayISO()), due=activeTasks().filter(t=>t.deadline&&t.deadline<=addDays(todayISO(),2));
 const s=q.toLowerCase();
 if(/plan|schedule|day/.test(s)){makePlan();return 'I built a time-blocked plan using your 05:30 wake-up, morning workout and 09:00–16:00 weekday commitment. Check the Day Planner. The plan is a recommendation; adjust it for travel, meals and real-world commitments.'}
 if(/overdue|late|deadline/.test(s))return overdue.length?`You have ${overdue.length} overdue task(s):\n${overdue.map(t=>`• ${t.title} (score ${score(t)})`).join('\n')}\n\nFirst decide whether each is still important, needs a revised deadline, or should be dropped.`:'No overdue tasks are recorded. Check that every real deadline has been entered.';
 if(/next|important|priority|start/.test(s))return tasks.length?`Start with: ${tasks[0].title}\nPriority score: ${score(tasks[0])}/100 (relative ranking, not a probability).\nWhy: importance ${tasks[0].importance}/5, urgency ${tasks[0].urgency}/5${tasks[0].deadline?', deadline '+dateFmt(tasks[0].deadline):', no deadline recorded'}.\nNext action: ${tasks[0].nextAction||'Write a concrete 10-minute first step.'}\n\nAfter 25–50 minutes, report what changed.`:'No active tasks. Add your current commitments first.';
 if(/goal/.test(s))return db.Goals.length?`You are tracking ${db.Goals.length} goal(s):\n${db.Goals.map(g=>`• ${g.title}: ${g.progress||0}%`).join('\n')}\n\nChoose one primary goal for this week and make sure it has 2–3 concrete tasks.`:'No goals are recorded. Add one measurable outcome.';
 if(/prompt|coach|chatgpt/.test(s))return coachingPrompt();
 return `Here's the current picture:\n• ${activeTasks().length} active tasks\n• ${overdue.length} overdue\n• ${due.length} due in the next 48 hours\n• ${db.Goals.length} goals tracked\n\n${tasks[0]?`My recommendation: begin "${tasks[0].title}". ${tasks[0].nextAction||'Define its next physical action.'}`:'Add a task with a clear next action.'}\n\nI can help with: “What should I do next?”, “Plan my day”, “Show overdue tasks”, or “Review my goals”.`;
}
function coachingPrompt(){return `Act as my rigorous personal Chief of Staff. Analyse this LIFE OS snapshot and return a realistic plan. Challenge overload and explain trade-offs. Do not invent progress.\n\nROUTINE: Wake 05:30, sleep 22:30, morning workout, fixed weekday commitment 09:00–16:00, Asia/Kolkata.\n\nGOALS:\n${db.Goals.map(g=>`- ${g.title} | ${g.area} | ${g.progress||0}% | target ${g.targetDate||'not set'} | next milestone ${g.nextMilestone||'not set'}`).join('\n')||'None recorded'}\n\nTASKS:\n${sortedTasks().map(t=>`- ${t.title} | ${t.area} | ${t.priority} | score ${score(t)} | deadline ${t.deadline||'none'} | ${t.minutes} min | next action: ${t.nextAction||'not defined'}`).join('\n')||'None recorded'}\n\nReturn: top 3 priorities with rationale, realistic time-blocked plan, tasks to defer/drop, risks, and the first 10-minute action.`}
$('sendChat').onclick=sendChat;$('chatInput').addEventListener('keydown',e=>{if(e.key==='Enter')sendChat()});
function sendChat(){const q=$('chatInput').value.trim();if(!q)return;$('chatInput').value='';chatSay(q,'user');chatSay(managerReply(q),'ai')}
$('coachPrompt').onclick=()=>{const p=coachingPrompt();navigator.clipboard?.writeText(p).then(()=>toast('Coaching prompt copied. Paste it into ChatGPT.')).catch(()=>{});chatSay(p,'ai')};
$('connectTop').onclick=()=>showView('settings');
$('saveConnect').onclick=()=>{localStorage.setItem('lifeos-client', $('clientId').value.trim());localStorage.setItem('lifeos-sheet',$('spreadsheetId').value.trim());initGoogle();};
$('disconnect').onclick=()=>{accessToken=null;tokenClient=null;$('syncStatus').textContent='● Local mode';$('syncStatus').classList.remove('ok');$('googleHint').textContent='Disconnected. Local data remains on this device.';toast('Disconnected.');};
$('exportData').onclick=()=>{const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='life-os-backup.json';a.click();URL.revokeObjectURL(a.href)};
$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const v=JSON.parse(await f.text());if(!Array.isArray(v.Tasks)||!Array.isArray(v.Goals)||!Array.isArray(v.Plans))throw Error('Invalid backup format');db=v;saveLocal();render();toast('Backup imported.')}catch(err){toast(err.message)}};
$('clearLocal').onclick=()=>{if(confirm('Delete all local LIFE OS data from this browser? This does not delete Google Sheet data.')){db={Goals:[],Tasks:[],Plans:[]};saveLocal();render();toast('Local data cleared.')}};
$('syncCalendar').onclick=()=>syncCalendar().then(()=>toast('Calendar sync complete.')).catch(e=>toast(e.message));

/* Google OAuth + Sheets API. Token is kept in memory; no client secret is embedded. */
const SCOPES='https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly';
function initGoogle(){
 const clientId=localStorage.getItem('lifeos-client'),sheetId=localStorage.getItem('lifeos-sheet');
 if(!clientId||!sheetId){$('googleHint').textContent='Enter OAuth Client ID and Spreadsheet ID.';return}
 if(!window.google?.accounts?.oauth2){$('googleHint').textContent='Google sign-in library is loading. Try again in a moment.';return}
 tokenClient=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:SCOPES,callback:async(resp)=>{if(resp.error){toast('Google authorisation failed: '+resp.error);return}accessToken=resp.access_token;tokenExpiry=Date.now()+(resp.expires_in||3600)*1000;$('syncStatus').textContent='● Google connected';$('syncStatus').classList.add('ok');$('googleHint').textContent='Connected. Syncing your data…';try{await ensureSheets();await loadFromSheets();await syncCalendar();render();$('googleHint').textContent='Connected and synced.';toast('Google account connected.')}catch(e){$('googleHint').textContent='Connection succeeded, sync error: '+e.message;toast(e.message)}}});
 tokenClient.requestAccessToken({prompt:'consent'});
}
async function api(url,opts={}){if(!accessToken)throw Error('Connect Google first.');const res=await fetch(url,{...opts,headers:{...(opts.headers||{}),Authorization:'Bearer '+accessToken,'Content-Type':'application/json'}});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error?.message||'Google API error '+res.status);return data}
const sheetBase=()=>`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(localStorage.getItem('lifeos-sheet'))}`;
async function ensureSheets(){
 const info=await api(sheetBase()+'?fields=sheets.properties');
 const have=new Set((info.sheets||[]).map(s=>s.properties.title));
 const missing=Object.keys(HEADERS).filter(n=>!have.has(n));
 if(missing.length)await api(sheetBase()+':batchUpdate',{method:'POST',body:JSON.stringify({requests:missing.map(title=>({addSheet:{properties:{title}}}))})});
 for(const [name,headers] of Object.entries(HEADERS)){
  const got=await api(`${sheetBase()}/values/${encodeURIComponent(name+'!A1:Z1')}`);
  if(!got.values?.length)await api(`${sheetBase()}/values/${encodeURIComponent(name+'!A1')}:append?valueInputOption=RAW`,{method:'POST',body:JSON.stringify({values:[headers]})});
 }
}
async function readTab(name){const d=await api(`${sheetBase()}/values/${encodeURIComponent(name+'!A2:Z')}`);return (d.values||[]).map(row=>Object.fromEntries(HEADERS[name].map((h,i)=>[h,row[i]??''])))}
async function loadFromSheets(){
 const [Goals,Tasks,Plans]=await Promise.all(['Goals','Tasks','Plans'].map(readTab));
 db.Goals=Goals.map(g=>({...g,progress:+g.progress||0}));db.Tasks=Tasks.map(t=>({...t,minutes:+t.minutes||60,importance:+t.importance||3,urgency:+t.urgency||3}));db.Plans=Plans;
 saveLocal();
}
async function writeTab(name,rows){
 const headers=HEADERS[name],values=[headers,...rows.map(o=>headers.map(h=>o[h]??''))];
 await api(`${sheetBase()}/values/${encodeURIComponent(name+'!A1')}:clear`,{method:'POST',body:'{}'});
 await api(`${sheetBase()}/values/${encodeURIComponent(name+'!A1')}:append?valueInputOption=RAW&insertDataOption=OVERWRITE`,{method:'POST',body:JSON.stringify({values})});
}
async function syncIfConnected(){if(!accessToken)return;await Promise.all(['Goals','Tasks','Plans'].map(n=>writeTab(n,db[n])))}
async function getCalendarBusy(date){
 const start=new Date(`${date}T00:00:00+05:30`).toISOString();
 const end=new Date(`${date}T23:59:59+05:30`).toISOString();
 const url='https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin='+encodeURIComponent(start)+'&timeMax='+encodeURIComponent(end);
 const data=await api(url);
 return (data.items||[]).filter(e=>e.status!=='cancelled'&&!String(e.summary||'').startsWith('LIFE OS ·')).map(e=>{
  const st=e.start?.dateTime||e.start?.date, en=e.end?.dateTime||e.end?.date;
  if(!st||!en)return null;
  const a=new Date(st),b=new Date(en);
  const mins=d=>d.getHours()*60+d.getMinutes();
  return {start:mins(a),end:mins(b)};
 }).filter(Boolean);
}
async function syncCalendar(){
 if(!accessToken)throw Error('Connect Google first to sync Calendar.');
 const date=todayISO(),events=db.Plans.filter(p=>p.date===date);
 for(const p of events){
  if(p.calendarEventId)continue;
  const start=new Date(`${p.date}T${p.start}:00+05:30`),end=new Date(`${p.date}T${p.end}:00+05:30`);
  const body={summary:'LIFE OS · '+p.title,description:(p.purpose||'')+(p.taskId?'\nTask ID: '+p.taskId:''),start:{dateTime:start.toISOString()},end:{dateTime:end.toISOString()},reminders:{useDefault:true}};
  const ev=await api('https://www.googleapis.com/calendar/v3/calendars/primary/events',{method:'POST',body:JSON.stringify(body)});
  p.calendarEventId=ev.id;
 }
 await syncIfConnected();
}
function boot(){
 loadLocal();
 $('clientId').value=localStorage.getItem('lifeos-client')||'';
 $('spreadsheetId').value=localStorage.getItem('lifeos-sheet')||'';
 if(localStorage.getItem('lifeos-client')&&localStorage.getItem('lifeos-sheet'))$('googleHint').textContent='Saved Google configuration. Press Save & connect to authorise.';
 render();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
 if(localStorage.getItem('lifeos-client')&&localStorage.getItem('lifeos-sheet'))$('googleHint').textContent='Google configuration saved. Reconnect to sync.';
}
boot();
