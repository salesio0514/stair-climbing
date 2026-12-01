const $ = id => document.getElementById(id);
const STORAGE_KEY = "stair-project-records-v1";
let records = loadRecords();
let statsDate = new Date();
const pad = n => String(n).padStart(2,"0");
const localISO = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
function loadRecords(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function saveRecords(){localStorage.setItem(STORAGE_KEY,JSON.stringify(records))}
function showToast(message){const t=$("toast");t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}
function sum(arr,key){return arr.reduce((a,r)=>a+(Number(r[key])||0),0)}
function calcForm(){
  const start=Number($("startFloor").value),end=Number($("endFloor").value);
  const floors=Math.max(0,Math.abs(end-start));
  const trips=Math.max(0,Number($("roundTrips").value)||0);
  const perFloor=Math.max(0,Number($("stepsPerFloor").value)||0);
  const steps=floors*perFloor*trips;
  const height=floors*(Number($("heightPerFloor").value)||0)*trips;
  $("previewSteps").textContent=steps.toLocaleString("ko-KR");
  $("previewHeight").textContent=height.toFixed(1)+"m";
  return {floors,steps,height,trips};
}
["startFloor","endFloor","stepsPerFloor","heightPerFloor","roundTrips"].forEach(id=>$(id).addEventListener("input",calcForm));
$("activityDate").value=localISO(new Date());
$("todayDate").textContent=new Intl.DateTimeFormat("ko-KR",{month:"long",day:"numeric",weekday:"short"}).format(new Date());
calcForm();

$("activityForm").addEventListener("submit",e=>{
  e.preventDefault();
  const c=calcForm(), start=Number($("startFloor").value),end=Number($("endFloor").value);
  const min=Number($("durationMin").value)||0,sec=Number($("durationSec").value)||0;
  if(start===end){showToast("시작층과 종료층을 다르게 입력해 주세요.");return}
  if(c.floors<1||c.trips<1||c.steps<1){showToast("운동 구간과 왕복 횟수를 확인해 주세요.");return}
  if(min*60+sec<=0){showToast("운동 시간을 입력해 주세요.");return}
  const rec={id:Date.now(),date:$("activityDate").value,start,end,stepsPerFloor:Number($("stepsPerFloor").value),heightPerFloor:Number($("heightPerFloor").value),trips:c.trips,floors:c.floors*c.trips,steps:c.steps,height:c.height,duration:min*60+sec,intensity:$("intensity").value,memo:$("memo").value.trim()};
  records.push(rec);records.sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);saveRecords();renderAll();
  $("memo").value="";showToast("운동 기록을 저장했습니다.");
});
function dateRecords(date){return records.filter(r=>r.date===date)}
function streakInfo(){
  const days=[...new Set(records.map(r=>r.date))].sort();
  if(!days.length)return {current:0,best:0};
  let best=0,run=0,prev=null;
  for(const d of days){const dt=new Date(d+"T12:00:00");if(prev&&((dt-prev)/86400000===1))run++;else run=1;best=Math.max(best,run);prev=dt}
  let current=0, cursor=new Date();cursor.setHours(12,0,0,0);
  const today=localISO(cursor),yesterday=new Date(cursor);yesterday.setDate(yesterday.getDate()-1);
  if(!days.includes(today)&&!days.includes(localISO(yesterday)))return {current:0,best};
  if(!days.includes(today))cursor=yesterday;
  while(days.includes(localISO(cursor))){current++;cursor.setDate(cursor.getDate()-1)}
  return {current,best};
}
function renderHome(){
  const totalHeight=sum(records,"height"),totalFloors=sum(records,"floors");
  $("totalHeight").textContent=Math.round(totalHeight).toLocaleString("ko-KR");
  $("totalFloors").textContent=String(totalFloors).padStart(3,"0");
  const s=streakInfo();$("currentStreak").textContent=s.current;$("bestStreak").textContent=s.best;
  const today=dateRecords(localISO(new Date()));$("todaySteps").textContent=String(sum(today,"steps")).padStart(3,"0");
}
function renderRecords(){
  const month=$("recordMonth").value||localISO(new Date()).slice(0,7);
  const list=records.filter(r=>r.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
  $("recordList").innerHTML=list.map(r=>`<article class="record-item">
    <div class="record-top"><span class="record-date">${r.date} · ${r.intensity}</span><div class="record-actions"><button data-edit="${r.id}">수정</button><button data-delete="${r.id}">삭제</button></div></div>
    <div class="record-stats"><div><span>계단 수</span><strong>${r.steps.toLocaleString()}개</strong></div><div><span>상승 높이</span><strong>${r.height.toFixed(1)}m</strong></div><div><span>운동 시간</span><strong>${fmtDuration(r.duration)}</strong></div></div>
    <p class="record-memo">${escapeHTML(r.memo||"메모 없음")}</p></article>`).join("");
  $("emptyRecords").style.display=list.length?"none":"block";
  $("recordList").querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>{if(confirm("이 기록을 삭제할까요?")){records=records.filter(r=>r.id!==Number(b.dataset.delete));saveRecords();renderAll();showToast("기록을 삭제했습니다.")}}));
  $("recordList").querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editRecord(Number(b.dataset.edit))));
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fmtDuration(sec){return `${Math.floor(sec/60)}분 ${sec%60}초`}
function editRecord(id){
  const r=records.find(x=>x.id===id);if(!r)return;
  const memo=prompt("메모를 수정하세요.",r.memo||"");if(memo===null)return;
  r.memo=memo;saveRecords();renderAll();showToast("메모를 수정했습니다.");
}
function monthRecords(y,m){return records.filter(r=>{const d=new Date(r.date+"T12:00:00");return d.getFullYear()===y&&d.getMonth()===m})}
function renderStats(){
  const y=statsDate.getFullYear(),m=statsDate.getMonth(),month=monthRecords(y,m),daysInMonth=new Date(y,m+1,0).getDate();
  $("statsMonth").textContent=`${y}년 ${pad(m+1)}월`;
  const total=sum(month,"steps"),activeDays=new Set(month.map(r=>r.date)).size;
  $("monthTotal").textContent=total.toLocaleString();
  $("dailyAverage").textContent=(activeDays?total/activeDays:0).toFixed(3);
  const daily={};month.forEach(r=>daily[r.date]=(daily[r.date]||0)+r.steps);
  $("monthMax").textContent=(Math.max(0,...Object.values(daily))).toLocaleString();
  $("allTotal").textContent=sum(records,"steps").toLocaleString();
  const firstDay=new Date(y,m,1).getDay();
  let cells="";for(let i=0;i<firstDay;i++)cells+='<div class="heat-cell blank"></div>';
  const vals=Object.values(daily),max=Math.max(1,...vals);
  for(let d=1;d<=daysInMonth;d++){const v=daily[`${y}-${pad(m+1)}-${pad(d)}`]||0;const level=v===0?0:Math.min(4,Math.ceil(v/max*4));cells+=`<div class="heat-cell ${level?"level"+level:""}" title="${d}일: ${v.toLocaleString()}계단"></div>`}
  $("heatmap").innerHTML=cells;
  const weekdayNames=["일","월","화","수","목","금","토"],totals=Array(7).fill(0),counts=Array(7).fill(0);
  month.forEach(r=>{const w=new Date(r.date+"T12:00:00").getDay();totals[w]+=r.steps;counts[w]++});
  const averages=totals.map((v,i)=>counts[i]?v/counts[i]:0),maxAvg=Math.max(1,...averages);
  $("weekdayChart").innerHTML=weekdayNames.map((w,i)=>`<div class="weekday-row"><b>${w}</b><div class="weekday-track"><div class="weekday-fill" style="width:${averages[i]/maxAvg*100}%"></div></div><span class="weekday-value">${averages[i].toFixed(0)}개</span></div>`).join("");
  const today=localISO(new Date()),now=new Date(),weekStart=new Date(now);weekStart.setDate(now.getDate()-now.getDay());weekStart.setHours(0,0,0,0);
  const thisWeek=records.filter(r=>new Date(r.date+"T12:00:00")>=weekStart&&r.date<=today);
  const cal=r=>sum(r,"steps")*.11;
  $("calToday").innerHTML=cal(dateRecords(today)).toFixed(2)+'<small>kcal</small>';
  $("calWeek").innerHTML=cal(thisWeek).toFixed(2)+'<small>kcal</small>';
  $("calMonth").innerHTML=cal(monthRecords(now.getFullYear(),now.getMonth())).toFixed(2)+'<small>kcal</small>';
  $("statsHeight").textContent=sum(records,"height").toFixed(1)+"m";
  $("statsFloors").textContent=sum(records,"floors")+"층";
  $("statsDuration").textContent=fmtDuration(sum(records,"duration"));
}
function renderAll(){renderHome();renderRecords();renderStats()}
document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===btn));
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===btn.dataset.tab));
  if(btn.dataset.tab==="stats")renderStats();
}));
$("recordMonth").value=localISO(new Date()).slice(0,7);
$("recordMonth").addEventListener("change",renderRecords);
$("prevMonth").addEventListener("click",()=>{statsDate.setMonth(statsDate.getMonth()-1);renderStats()});
$("nextMonth").addEventListener("click",()=>{statsDate.setMonth(statsDate.getMonth()+1);renderStats()});
$("exportBtn").addEventListener("click",()=>{
  const blob=new Blob(["\ufeff"+JSON.stringify(records,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="stair-records.json";a.click();URL.revokeObjectURL(url);
});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./service-worker.js").catch(()=>{});
renderAll();
