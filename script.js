'use strict';
const $ = id => document.getElementById(id);
const STORAGE_KEY = 'partnerspace_personal_v1';
const hadSavedState = localStorage.getItem(STORAGE_KEY) !== null;
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const defaultHabits = [
  'Wake up on time ☀️','Drink enough water 💧','Exercise or stretch 🧘','Go for a walk 🚶',
  'Study something new 📚','Eat healthy meals 🥗','Spend time with family 💗','Sleep on time 🌙'
];
const defaultSettings = { studyMinutes:30, breakMinutes:5, waterGoal:8, waterInterval:60, routine:{wake:'06:00',sleep:'22:00',breakfast:'08:00',lunch:'13:00',dinner:'20:00',exerciseTime:'17:00'} };
function loadState(){
  try { const parsed=JSON.parse(localStorage.getItem(STORAGE_KEY)); if(parsed && typeof parsed==='object') return parsed; } catch(e){ console.warn('Could not read saved PartnerSpace data',e); }
  return {settings:{...defaultSettings},habits:defaultHabits.map((name,i)=>({id:`habit-${i+1}`,name})),days:{},messages:[],journals:[]};
}
let state=loadState();
state.settings={...defaultSettings,...(state.settings||{}),routine:{...defaultSettings.routine,...(state.settings?.routine||{})}};
state.habits=Array.isArray(state.habits)?state.habits:[];
state.days=state.days&&typeof state.days==='object'?state.days:{};
state.messages=Array.isArray(state.messages)?state.messages:[];
state.journals=Array.isArray(state.journals)?state.journals:[];
// One-time migration of the earlier PartnerSpace/Dreammate version's saved browser data.
function migrateLegacyData(){
  try{
    const oldMessages=JSON.parse(localStorage.getItem('dreammate_messages')||'[]');
    const oldJournals=JSON.parse(localStorage.getItem('dreammate_journals')||'[]');
    if(Array.isArray(oldMessages)&&!state.messages.length)state.messages=oldMessages;
    if(Array.isArray(oldJournals)&&!state.journals.length)state.journals=oldJournals;
    const oldRoutine=JSON.parse(localStorage.getItem('dreammate_routine')||'null');
    if(oldRoutine){['wake','sleep','breakfast','lunch','dinner'].forEach(k=>{if(oldRoutine[k])state.settings.routine[k]=oldRoutine[k];});}
    const utcDate=new Date().toISOString().slice(0,10);
    const oldTasks=JSON.parse(localStorage.getItem(`dreammate_tasks_${utcDate}`)||'null');
    const oldWater=JSON.parse(localStorage.getItem(`dreammate_water_${utcDate}`)||'null');
    const oldStudy=JSON.parse(localStorage.getItem(`dreammate_studyMinutes_${utcDate}`)||'null');
    const oldFitness=JSON.parse(localStorage.getItem(`dreammate_fitness_${utcDate}`)||'null');
    if(Array.isArray(oldTasks)){
      state.habits=oldTasks.map((t,i)=>({id:`migrated-${i+1}`,name:String(t.text||'Activity')}));
      const migratedDay=state.days[todayKey()]||{completed:[],water:0,studyMinutes:0,fitness:{exercise:0,walking:0}};
      migratedDay.completed=oldTasks.filter(t=>t.done).map((t,i)=>`migrated-${oldTasks.indexOf(t)+1}`);
      if(oldWater!==null)migratedDay.water=Number(oldWater)||0;
      if(oldStudy!==null)migratedDay.studyMinutes=Number(oldStudy)||0;
      if(oldFitness)migratedDay.fitness=oldFitness;
      state.days[todayKey()]=migratedDay;
    }
    saveState();
  }catch(error){console.warn('Previous saved data could not be fully migrated.',error);}
}
if(!hadSavedState)migrateLegacyData();
function saveState(){ try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(e){notify('Storage is full or unavailable. Export a backup.');console.error(e);} }
function getDay(date=todayKey()) { if(!state.days[date]) state.days[date]={completed:[],water:0,studyMinutes:0,fitness:{exercise:0,walking:0}}; const day=state.days[date]; day.completed=Array.isArray(day.completed)?day.completed:[]; day.water=Number(day.water)||0; day.studyMinutes=Number(day.studyMinutes)||0; day.fitness=day.fitness||{exercise:0,walking:0}; return day; }
let today=getDay();
let toastTimer;
function notify(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400);}
function showPage(name){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===name));document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.page===name));if(name==='reports')renderReports();window.scrollTo({top:0,behavior:'smooth'});}
window.showPage=showPage;
document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
$('today').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'});

// Habits are reusable; completion is recorded separately for each calendar day.
function renderTasks(){const list=$('task-list');list.replaceChildren();today=getDay();
  state.habits.forEach(habit=>{const row=document.createElement('div');row.className='task-row'+(today.completed.includes(habit.id)?' done':'');
    const check=document.createElement('input');check.type='checkbox';check.checked=today.completed.includes(habit.id);check.setAttribute('aria-label',`Complete ${habit.name}`);
    check.addEventListener('change',()=>{const set=new Set(today.completed);check.checked?set.add(habit.id):set.delete(habit.id);today.completed=[...set];saveState();renderTasks();});
    const label=document.createElement('span');label.textContent=habit.name;
    const edit=document.createElement('button');edit.className='edit';edit.textContent='Edit';edit.addEventListener('click',()=>{const updated=prompt('Edit this activity:',habit.name);if(updated&&updated.trim()){habit.name=updated.trim().slice(0,80);saveState();renderTasks();}});
    const del=document.createElement('button');del.className='delete';del.textContent='×';del.setAttribute('aria-label',`Delete ${habit.name}`);del.addEventListener('click',()=>{if(confirm(`Delete “${habit.name}” from your habit list? Past reports remain saved.`)){state.habits=state.habits.filter(h=>h.id!==habit.id);saveState();renderTasks();}});
    row.append(check,label,edit,del);list.append(row);
  }); updateDashboard();
}
$('task-form').addEventListener('submit',e=>{e.preventDefault();const value=$('task-input').value.trim();if(!value)return;state.habits.push({id:`h-${Date.now()}-${Math.random().toString(16).slice(2)}`,name:value.slice(0,80)});$('task-input').value='';saveState();renderTasks();notify('New activity added! 🌷');});
function completionFor(day){const total=state.habits.length;const completed=(day?.completed||[]).filter(id=>state.habits.some(h=>h.id===id)).length;return {total,completed,percent:total?Math.round(completed/total*100):0};}
function updateDashboard(){today=getDay();const c=completionFor(today);$('task-count').textContent=`${c.completed} / ${c.total}`;$('study-total').textContent=`${today.studyMinutes} min`;$('water-total').textContent=`${today.water} / ${state.settings.waterGoal}`;$('points').textContent=c.completed*10+today.studyMinutes*2;$('progress-fill').style.width=c.percent+'%';$('progress-text').textContent=c.percent===100&&c.total?'Amazing! All your habits are completed! 🎉':`${c.percent}% completed. Keep going! 💗`;}

// Water tracker and foreground reminder timer.
function updateWater(){today=getDay();const goal=Number(state.settings.waterGoal)||8;$('water-count').textContent=`${today.water} / ${goal} glasses`;$('water-fill').style.width=Math.min(100,today.water/goal*100)+'%';$('water-total').textContent=`${today.water} / ${goal}`;}
$('add-water').addEventListener('click',()=>{today.water=Math.min(99,today.water+1);saveState();updateWater();updateDashboard();notify('Great job! Stay hydrated 💧');});
$('remove-water').addEventListener('click',()=>{today.water=Math.max(0,today.water-1);saveState();updateWater();updateDashboard();});
$('water-goal').value=state.settings.waterGoal;$('water-interval').value=state.settings.waterInterval;
$('save-water-settings').addEventListener('click',()=>{const goal=Number($('water-goal').value),interval=Number($('water-interval').value);if(!Number.isInteger(goal)||goal<1||goal>30||!Number.isInteger(interval)||interval<15||interval>360){notify('Enter a goal of 1–30 and interval of 15–360 minutes.');return;}state.settings.waterGoal=goal;state.settings.waterInterval=interval;saveState();updateWater();updateDashboard();startWaterReminder();notify('Water preferences saved! 💧');});
let waterReminderTimer=null;function startWaterReminder(){clearInterval(waterReminderTimer);const minutes=Number(state.settings.waterInterval)||60;waterReminderTimer=setInterval(()=>{if(document.visibilityState==='visible'){sendNotice('Water reminder 💧','Time to drink some water and take a tiny break!');}},minutes*60000);}
function sendNotice(title,body){if('Notification'in window&&Notification.permission==='granted'){try{new Notification(title,{body,icon:'assets/partner-icon.svg'});}catch(e){notify(body);}}else notify(body);}

// Study and break timers. Use elapsed-time calculations to avoid timer drift.
function formatTime(seconds){return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
function selectedMinutes(selectId,customId,fallback){const selected=$(selectId).value;const n=selected==='custom'?Number($(customId).value):Number(selected);return Number.isFinite(n)&&n>=1&&n<=240?Math.floor(n):fallback;}
function readStudyDuration(){return selectedMinutes('duration','custom-study',state.settings.studyMinutes||30);}
function readBreakDuration(){return selectedMinutes('break-duration','custom-break',state.settings.breakMinutes||5);}
let studyRemaining=state.settings.studyMinutes*60,breakRemaining=state.settings.breakMinutes*60,studyInterval=null,breakInterval=null,studyEndAt=null,breakEndAt=null,studyRunning=false,breakRunning=false,studyPlannedMinutes=Number(state.settings.studyMinutes)||30;
const standardStudy=[15,25,30,45,60];if(standardStudy.includes(Number(state.settings.studyMinutes)))$('duration').value=String(state.settings.studyMinutes);else{$('duration').value='custom';$('custom-study').hidden=false;$('custom-study').value=state.settings.studyMinutes;}
const standardBreak=[5,10,15];if(standardBreak.includes(Number(state.settings.breakMinutes)))$('break-duration').value=String(state.settings.breakMinutes);else{$('break-duration').value='custom';$('custom-break').hidden=false;$('custom-break').value=state.settings.breakMinutes;}
function displayStudy(){ $('timer').textContent=formatTime(studyRemaining); }
function displayBreak(){ $('break-timer').textContent=formatTime(breakRemaining); }
function setStudyStatus(status,heading,message){$('study-status').textContent=status;$('study-heading').textContent=heading;$('study-message').textContent=message;}
function stopStudy(){clearInterval(studyInterval);studyInterval=null;studyRunning=false;studyEndAt=null;$('study-picture').classList.remove('studying');}
function resetStudy(){stopStudy();studyPlannedMinutes=readStudyDuration();studyRemaining=studyPlannedMinutes*60;displayStudy();setStudyStatus('READY TO STUDY? 💗',"Let's learn together!",'Choose a subject and start your study session.');}
function finishStudy(){stopStudy();studyRemaining=0;displayStudy();today=getDay();today.studyMinutes+=studyPlannedMinutes;saveState();updateDashboard();setStudyStatus('SESSION COMPLETE 🎉','You did it, partner!','Amazing work! Your break is starting now.');sendNotice('Study session completed 🎉','Time for a refreshing break.');resetBreak(true);startBreak();}
function startStudy(){if(studyRunning)return;if(studyRemaining<=0){studyPlannedMinutes=readStudyDuration();studyRemaining=studyPlannedMinutes*60;}stopBreak();studyRunning=true;studyEndAt=Date.now()+studyRemaining*1000;$('study-picture').classList.add('studying');setStudyStatus('FOCUS MODE ON 📚','You are studying '+$('subject').value,'Your partner is cheering for you. Keep going!');studyInterval=setInterval(()=>{studyRemaining=Math.max(0,Math.ceil((studyEndAt-Date.now())/1000));displayStudy();if(studyRemaining<=0)finishStudy();},250);}
$('duration').addEventListener('change',()=>{const custom=$('duration').value==='custom';$('custom-study').hidden=!custom;if(!custom){state.settings.studyMinutes=Number($('duration').value);saveState();}if(!studyRunning)resetStudy();});
$('custom-study').addEventListener('change',()=>{const n=Number($('custom-study').value);if(Number.isInteger(n)&&n>=1&&n<=240){state.settings.studyMinutes=n;saveState();if(!studyRunning)resetStudy();}});$('subject').addEventListener('change',()=>{if(!studyRunning)$('study-heading').textContent=$('subject').value;});
$('start').addEventListener('click',()=>{if($('duration').value==='custom'&&(!Number($('custom-study').value)||Number($('custom-study').value)>240)){notify('Enter a custom study time from 1 to 240 minutes.');return;}state.settings.studyMinutes=readStudyDuration();saveState();startStudy();});
$('pause').addEventListener('click',()=>{if(!studyRunning)return;studyRemaining=Math.max(0,Math.ceil((studyEndAt-Date.now())/1000));stopStudy();displayStudy();$('study-status').textContent='PAUSED ⏸';$('timer-message').textContent='Take a little rest!';});$('reset').addEventListener('click',resetStudy);
function stopBreak(){clearInterval(breakInterval);breakInterval=null;breakRunning=false;breakEndAt=null;}
function resetBreak(quiet=false){stopBreak();breakRemaining=readBreakDuration()*60;displayBreak();if(!quiet)$('break-status').textContent='Break timer is ready.';}
function startBreak(){if(breakRunning)return;if(breakRemaining<=0)breakRemaining=readBreakDuration()*60;stopStudy();breakRunning=true;breakEndAt=Date.now()+breakRemaining*1000;$('break-status').textContent='Relax, stretch and recharge! ☕';breakInterval=setInterval(()=>{breakRemaining=Math.max(0,Math.ceil((breakEndAt-Date.now())/1000));displayBreak();if(breakRemaining<=0){stopBreak();$('break-status').textContent='Break complete! Ready for another study session?';sendNotice('Break completed 🌸','Your next study session is starting now.');startStudy();}},250);}
$('break-duration').addEventListener('change',()=>{const custom=$('break-duration').value==='custom';$('custom-break').hidden=!custom;if(!custom){state.settings.breakMinutes=Number($('break-duration').value);saveState();}if(!breakRunning)resetBreak();});$('custom-break').addEventListener('change',()=>{const n=Number($('custom-break').value);if(Number.isInteger(n)&&n>=1&&n<=120){state.settings.breakMinutes=n;saveState();if(!breakRunning)resetBreak();}});
$('break-start').addEventListener('click',()=>{if($('break-duration').value==='custom'&&(!Number($('custom-break').value)||Number($('custom-break').value)>120)){notify('Enter a custom break from 1 to 120 minutes.');return;}state.settings.breakMinutes=readBreakDuration();saveState();startBreak();});$('break-pause').addEventListener('click',()=>{if(!breakRunning)return;breakRemaining=Math.max(0,Math.ceil((breakEndAt-Date.now())/1000));stopBreak();displayBreak();$('break-status').textContent='Break paused.';});$('break-reset').addEventListener('click',()=>resetBreak());

// Routine, exercise and music.
const routineIds={wake:'wake',sleep:'sleep',breakfast:'breakfast',lunch:'lunch',dinner:'dinner',exerciseTime:'exercise-time'};
function loadRoutine(){Object.entries(routineIds).forEach(([key,id])=>$(id).value=state.settings.routine[key]||defaultSettings.routine[key]);}
loadRoutine();$('save-routine').addEventListener('click',()=>{Object.entries(routineIds).forEach(([key,id])=>state.settings.routine[key]=$(id).value);saveState();notify('Your daily routine is saved! 💗');});
const fitness=getDay().fitness;$('exercise').value=fitness.exercise||'';$('walking').value=fitness.walking||'';$('fitness-result').textContent=(fitness.exercise||fitness.walking)?`Saved: ${fitness.exercise} min exercise and ${fitness.walking} min walking.`:'';
$('save-fitness').addEventListener('click',()=>{const exercise=Number($('exercise').value)||0,walking=Number($('walking').value)||0;if(exercise<0||walking<0||exercise>1440||walking>1440){notify('Enter minutes between 0 and 1440.');return;}today=getDay();today.fitness={exercise,walking};saveState();$('fitness-result').textContent=`Saved! ${exercise} minutes exercise and ${walking} minutes walking.`;notify('Activity saved! 💪');});
let audioURL=null;$('music-file').addEventListener('change',e=>{const file=e.target.files?.[0];if(!file)return;if(audioURL)URL.revokeObjectURL(audioURL);audioURL=URL.createObjectURL(file);$('audio').src=audioURL;notify('Your music is ready! 🎧');});

// Reports use calendar dates stored on this phone. Streak = consecutive days with >=1 completed habit.
function dateFromKey(key){const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d);}
function dayHasHabit(date){const d=state.days[date];return !!(d&&Array.isArray(d.completed)&&d.completed.length>0);}
function currentStreak(){let cursor=new Date();let key=todayKey();if(!dayHasHabit(key)){cursor.setDate(cursor.getDate()-1);key=todayKeyFromDate(cursor);}let count=0;while(dayHasHabit(key)&&count<5000){count++;cursor.setDate(cursor.getDate()-1);key=todayKeyFromDate(cursor);}return count;}
function todayKeyFromDate(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function renderReports(){const period=$('report-period').value;const now=new Date();let start=new Date(now.getFullYear(),now.getMonth(),now.getDate());if(period==='week'){const day=(start.getDay()+6)%7;start.setDate(start.getDate()-day);}if(period==='month')start=new Date(now.getFullYear(),now.getMonth(),1);
  let totalPossible=0,totalDone=0,study=0,active=0;Object.entries(state.days).forEach(([key,day])=>{const date=dateFromKey(key);if(date<start||date>now)return;const c=completionFor(day);totalPossible+=c.total;totalDone+=c.completed;study+=Number(day.studyMinutes)||0;if(c.completed>0)active++;});
  const percent=totalPossible?Math.round(totalDone/totalPossible*100):0;$('report-percent').textContent=percent+'%';$('report-habits').textContent=`${totalDone} / ${totalPossible}`;$('report-study').textContent=study;$('report-days').textContent=active;$('report-fill').style.width=percent+'%';$('report-summary').textContent=totalPossible?`${percent}% habit completion across ${active} active day(s) in this period.`:'No saved activity in this period yet. Start with one small habit!';$('streak-value').textContent=`${currentStreak()} day${currentStreak()===1?'':'s'}`;
}
$('report-period').addEventListener('change',renderReports);

// Messages and journal are private to this browser profile.
function renderSavedItems(containerId,items,type){const box=$(containerId);box.replaceChildren();[...items].reverse().forEach(entry=>{const item=document.createElement('div');item.className='saved-item';const meta=document.createElement('small');meta.textContent=type==='message'?`${entry.sender} · ${entry.date}`:entry.date;const content=document.createElement('p');content.textContent=entry.text;const del=document.createElement('button');del.className='delete saved-delete';del.textContent='Delete';del.addEventListener('click',()=>{if(!confirm('Delete this saved item?'))return;const arr=type==='message'?state.messages:state.journals;const index=arr.indexOf(entry);if(index>=0)arr.splice(index,1);saveState();renderSavedItems(containerId,arr,type);});item.append(meta,content,del);box.append(item);});}
$('send-message').addEventListener('click',()=>{const text=$('message-input').value.trim();if(!text){notify('Write a message first 💌');return;}state.messages.push({sender:$('sender').value,text,date:new Date().toLocaleDateString()});saveState();$('message-input').value='';renderSavedItems('messages',state.messages,'message');notify('Message saved on this phone 💗');});
$('save-journal').addEventListener('click',()=>{const text=$('journal-input').value.trim();if(!text){notify('Write a memory first 📔');return;}state.journals.push({text,date:new Date().toLocaleDateString()});saveState();$('journal-input').value='';renderSavedItems('journals',state.journals,'journal');notify('Your memory has been saved! 🌷');});

// Notifications: reminders run only while this page is open. No server push is configured.
$('enable-notifications').addEventListener('click',async()=>{if(!('Notification'in window)){$('notification-status').textContent='This browser does not support web notifications.';return;}try{const permission=await Notification.requestPermission();$('notification-status').textContent=permission==='granted'?'Notifications enabled. Water reminders run while PartnerSpace is open.':`Notification permission: ${permission}. You can change it in Chrome site settings.`;if(permission==='granted')notify('Browser notifications enabled! 🔔');}catch(e){$('notification-status').textContent='Could not request notification permission in this browser.';}});
if(!('Notification'in window))$('notification-status').textContent='Notifications are not supported by this browser.';else $('notification-status').textContent=`Notification permission: ${Notification.permission}.`;

// Backup and restore.
$('export-data').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`partnerspace-backup-${todayKey()}.json`;a.click();URL.revokeObjectURL(url);notify('Personal backup downloaded. Keep it private.');});
$('import-data').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const imported=JSON.parse(await file.text());if(!imported||typeof imported!=='object'||!Array.isArray(imported.habits)||!imported.days||typeof imported.days!=='object')throw new Error('Invalid backup');if(!confirm('Restore this backup? Your current PartnerSpace data will be replaced.'))return;state={...state,...imported};saveState();location.reload();}catch(err){notify('That backup file could not be read.');}finally{e.target.value='';}});

// Quotes and initialization.
const quotes=['Believe in yourself. Your dreams are waiting!','Small steps every day create beautiful results.','Two partners, unlimited possibilities!','You are stronger than you think.','Keep learning. Keep growing. Keep glowing!'];
$('new-quote').addEventListener('click',()=>{$('quote').textContent=quotes[Math.floor(Math.random()*quotes.length)];});
renderTasks();updateWater();displayStudy();displayBreak();renderSavedItems('messages',state.messages,'message');renderSavedItems('journals',state.journals,'journal');updateDashboard();startWaterReminder();

// Register the service worker only on localhost or HTTPS (GitHub Pages is HTTPS).
if('serviceWorker'in navigator && (location.protocol==='https:'||location.hostname==='localhost')){window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(err=>console.warn('Service worker registration failed:',err)));}
