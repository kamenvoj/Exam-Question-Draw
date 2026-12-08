'use strict';
const $=id=>document.getElementById(id);
const TOPICS={okruh1:'Provoz zdravotnických zařízení',okruh2:'Zdravotnictví',okruh3:'Zdravotnická technika'};
const TOPICS_EN={okruh1:'Healthcare facility operations',okruh2:'Healthcare',okruh3:'Medical technology'};
const topicLabel=k=>lang()?(TOPICS_EN[k]||TOPICS[k]):TOPICS[k];
const COLORS={okruh1:'#2457a6',okruh2:'#087d70',okruh3:'#7540a3',main:'#2457a6',extra:'#9a5c12'};
const STORE='exam_question_draw_v1';
const LANG_STORE='exam_question_draw_language_v2';
const THEME_STORE='exam_question_draw_theme';
let currentTheme=(()=>{try{return ['slot','wheel'].includes(localStorage.getItem(THEME_STORE))?localStorage.getItem(THEME_STORE):'classic'}catch{return 'classic'}})();
let wheelAnimating=false;let wheelToken=0;let wheelBonusAnimating=false;let wheelBonusToken=0;let wheelPower=1;let wheelBonusPower=1;let slotAnimating=false;let slotTimers=[];let bonusAnimating=false;let bonusAnimationToken=0;
// Shared audio engine. Audio remains OFF by default and plays only after user interaction.
const AUDIO_STORE='exam_question_draw_audio_v1';
const audioPrefs=(()=>{try{return JSON.parse(localStorage.getItem(AUDIO_STORE))||{}}catch{return {}}})();
let audioEnabled=audioPrefs.enabled===true;
let audioVolume=Math.min(1,Math.max(0,Number.isFinite(Number(audioPrefs.volume))?Number(audioPrefs.volume):.45));
let audioContext=null;let lastSoundTick=-Infinity;
const jackpotUrl='assets/classic_casino_jackpot.wav';
const jackpot=new Audio(jackpotUrl);jackpot.preload='auto';
function audioSave(){try{localStorage.setItem(AUDIO_STORE,JSON.stringify({enabled:audioEnabled,volume:audioVolume}))}catch{}}
function audioUnlock(){if(!audioEnabled)return;try{audioContext??=new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume()}catch{}}
function audioTick(kind='wheel',strength=1){if(!audioEnabled||audioVolume===0)return;const now=performance.now();if(now-lastSoundTick<(kind==='wheel'?24:46))return;lastSoundTick=now;audioUnlock();if(!audioContext)return;
 const t0=audioContext.currentTime,osc=audioContext.createOscillator(),g=audioContext.createGain(),filter=audioContext.createBiquadFilter();
 osc.type=kind==='wheel'?'triangle':'square';osc.frequency.setValueAtTime(kind==='wheel'?1050:340,t0);osc.frequency.exponentialRampToValueAtTime(kind==='wheel'?380:120,t0+.028);
 filter.type='lowpass';filter.frequency.value=kind==='wheel'?1900:900;
 const amp=audioVolume*(kind==='wheel'?.09:.055)*Math.max(.4,Math.min(1,strength));g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),t0+.004);g.gain.exponentialRampToValueAtTime(.0001,t0+(kind==='wheel'?.033:.052));
 osc.connect(filter);filter.connect(g);g.connect(audioContext.destination);osc.start(t0);osc.stop(t0+.065);
}
function audioStopClick(){audioTick('slot',1)}
function audioJackpot(){if(!audioEnabled||!audioVolume)return;audioUnlock();jackpot.pause();jackpot.currentTime=0;jackpot.volume=Math.min(1,audioVolume*.8);jackpot.play().catch(()=>{});}
function audioLabels(){if(!$('soundSettingsTitle'))return;
 const words=lang()?['Sound effects','For Slot Machine and Wheel of Questions','Enable sounds','Volume','Play winning jingle']:['Zvukové efekty','Pro režimy Slot Machine a Wheel of Questions','Zapnout zvuky','Hlasitost','Přehrát vítěznou znělku'];
 ['soundSettingsTitle','soundSettingsHint','soundEnabledLabel','soundVolumeLabel','soundPreviewLabel'].forEach((id,i)=>$(id).textContent=words[i]);
}
function audioInit(){const enabled=$('soundEnabled'),volume=$('soundVolume');enabled.checked=audioEnabled;volume.value=Math.round(audioVolume*100);$('soundVolumeValue').textContent=Math.round(audioVolume*100)+' %';
 enabled.addEventListener('change',()=>{audioEnabled=enabled.checked;audioSave();if(audioEnabled)audioUnlock();else jackpot.pause()});
 volume.addEventListener('input',()=>{audioVolume=Number(volume.value)/100;$('soundVolumeValue').textContent=volume.value+' %';audioSave();if(jackpot&&!jackpot.paused)jackpot.volume=audioVolume*.8});
 $('soundPreview').addEventListener('click',()=>{if(!audioEnabled){enabled.checked=true;audioEnabled=true;audioSave()}audioJackpot()});audioLabels();
}
const languageSaved=(()=>{try{return JSON.parse(localStorage.getItem(LANG_STORE))||{}}catch{return {}}})();
let currentLanguage=languageSaved.manual?(languageSaved.language==='en'?'en':'cs'):'cs';
let manualLanguage=!!languageSaved.manual;
const lang=()=>currentLanguage==='en';
const translate=(cs,en)=>lang()?en:cs;
function setLanguage(code,manual=false){
 currentLanguage=code==='en'?'en':'cs';if(manual)manualLanguage=true;
 try{localStorage.setItem(LANG_STORE,JSON.stringify({language:currentLanguage,manual:manualLanguage}))}catch{}
 applyStaticLocale(currentLanguage);
 $('langCs').classList.toggle('selected',!lang());$('langEn').classList.toggle('selected',lang());
 $('langCs').setAttribute('aria-pressed',String(!lang()));$('langEn').setAttribute('aria-pressed',String(lang()));
 document.documentElement.lang=currentLanguage;
 document.title=translate('Losování zkušebních otázek','Exam Question Draw');
 $('examSelect').setAttribute('aria-label',translate('Vybraná zkouška','Selected examination'));
 $('searchInput').setAttribute('aria-label',translate('Vyhledat otázku','Search questions'));
 $('topicFilter').setAttribute('aria-label',translate('Filtr okruhu','Topic filter'));
 $('dateNow').textContent=new Date().toLocaleDateString(lang()?'en-GB':'cs-CZ');
 if(state.subjects.length)render();
 updateSlotLabels();updateAppearanceDescription();audioLabels();
}
$('langCs').addEventListener('click',()=>setLanguage('cs',true));
$('langEn').addEventListener('click',()=>setLanguage('en',true));
const persisted=(()=>{try{return JSON.parse(localStorage.getItem(STORE))||{}}catch{return {}}})();
const state={subjects:[],bank:{},selected:'',drawn:[],extra:null,started:null,sessionId:persisted.sessionId||new Date().toISOString(),history:Array.isArray(persisted.history)?persisted.history:[],noRepeat:false};
let currentPage='draw';
const fmtTime=ms=>{const s=Math.floor(Math.max(0,ms)/1000);return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(x=>String(x).padStart(2,'0')).join(':')};
const dateFmt=iso=>new Date(iso).toLocaleString(lang()?'en-GB':'cs-CZ');
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify({sessionId:state.sessionId,history:state.history}))}catch{notice(translate('Úložiště prohlížeče je nedostupné. Exportuj historii, aby se neztratila.','Browser storage is unavailable. Export your history to avoid losing it.'))}};
const notice=msg=>{const n=$('notice');n.textContent=msg;n.hidden=!msg};
async function readCsv(path){const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error(`Nelze načíst ${path} (${r.status})`);return parseCsv(await r.text())}
async function init(){
  $('dateNow').textContent=new Date().toLocaleDateString(lang()?'en-GB':'cs-CZ');
  try{
    const listed=(await readCsv('data/subjects.csv')).filter(s=>s.id&&s.label&&s.main_file);const failed=[];state.subjects=[];
    for(const s of listed){let main,extra;
      try{main=await readCsv('data/'+s.main_file);extra=s.supplementary_file?await readCsv('data/'+s.supplementary_file):[];
        validate(main,s.main_file);if(extra.length)validate(extra,s.supplementary_file);}
      catch(err){failed.push(`${s.label}: ${err.message}`);console.error(err);continue}
      state.subjects.push(s);
      state.bank[s.id]={main:main.map(x=>({topic:x.okruh||'main',number:x.cislo,title:x.nazev||'',description:x.popis||'',text:x.text_otazky||[x.nazev,x.popis].filter(Boolean).join(' — ')})),extra:extra.map(x=>({topic:'extra',number:x.cislo,title:x.nazev||'',description:x.popis||'',sourceMain:String(x.zdroj_hlavni||'').trim(),text:x.text_otazky||[x.nazev,x.popis].filter(Boolean).join(' — ')}))};
    }
    if(!state.subjects.length)throw Error('Soubor subjects.csv neobsahuje žádné zkoušky.');
    $('examSelect').replaceChildren(...state.subjects.map(s=>new Option(s.label,s.id)));
    state.selected=state.subjects[0].id;if(!manualLanguage)currentLanguage=isEnglish()?'en':'cs';setLanguage(currentLanguage);notice(failed.length?translate('Některé zkoušky se nepodařilo načíst a nejsou dostupné. ','Some examinations could not be loaded and are unavailable. ')+failed.join(' | '):'');
  }catch(e){notice(translate('Chyba načítání dat: ','Data loading error: ')+e.message+translate('. Zkontroluj soubory ve složce data (název, kódování UTF-8, oddělovač středník). Při spuštění na vlastním počítači použij Live Server, ne dvojklik na HTML.','. Check the files in the data folder (name, UTF-8 encoding, semicolon separator). When running locally, use Live Server instead of double-clicking the HTML file.'));console.error(e)}
}
function validate(rows,file){if(rows.some(r=>!r.cislo||!(r.text_otazky||r.nazev)))throw Error(`V souboru ${file} chybí číslo nebo text otázky.`)}
function subject(){return state.subjects.find(s=>s.id===state.selected)}
function isEnglish(){return String(subject()?.jazyk||'').trim().toLowerCase()==='en'}
function t(cz,en){return translate(cz,en)}
function updateExamLanguage(){
 document.documentElement.lang=currentLanguage;
 $('timerLabel').textContent=t('Čas od vylosování','Time since drawing');
 $('resetBtn').textContent=t('↺  Reset / další student','↺  Reset / Next student');
 $('repeatLabel').textContent=t('Povolit opakování otázek','Allow question repetition');
 $('supplementaryTitle').textContent=t('Doplňující otázka','Supplementary question');
 $('supplementaryNote').textContent=t('Volitelná otázka pro rozhodnutí o výsledné známce při hraničním hodnocení. Časomíra pokračuje.','Optional question to help decide a borderline final grade. The timer continues running.');
 $('extraBtn').textContent=t('Losovat doplňující otázku','Draw supplementary question');
 $('bonusCaption').textContent=t('Doplňující otázka','Supplementary question');$('bonusLeverHint').textContent=t('↓ Zatáhni za páku','↓ Pull the lever');$('bonusLever').setAttribute('aria-label',t('Zatáhnout za bonusovou páku','Pull the bonus lever'));
 $('questionsHeading').textContent=t('Seznam otázek','Question list');
 $('questionsEyebrow').textContent=t('Přehled dostupných otázek','Available examination questions');
 $('questionsDescription').textContent=t('Otázky se zobrazují vždy pouze pro zkoušku vybranou v horní liště.','Only questions for the examination selected above are displayed.');
 $('searchInput').placeholder=t('Hledat v otázkách nebo číslech…','Search questions or numbers…');
 $('repeatDialogTitle').textContent=t('Potvrzení způsobu losování','Confirm drawing method');
 $('repeatDialogText').textContent=t('Opakování otázek je vypnuté. Již vylosované otázky se v tomto zkušebním bloku vyřazují z dalšího výběru. Tím se průběžně mění množina dostupných otázek a jednotliví studenti nemají stejné pravděpodobnosti výběru jako při nezávislém losování. Pro standardní zkoušení doporučujeme opakování povolit.','Question repetition is disabled. Previously drawn questions are excluded from subsequent draws in the current examination block. Consequently, the pool of available questions changes over time and students do not face the same selection probabilities as with independent draws. We recommend allowing repetition for standard examinations.');
 $('repeatDialog').querySelector('.dialog-question').textContent=t('Chcete skutečně pokračovat v losování bez opakování?','Do you want to proceed without question repetition?');
 $('repeatCancel').textContent=t('Zrušit losování','Cancel');
 $('repeatKeepOff').textContent=t('Ano, losovat bez opakování','Yes, draw without repetition');
 $('repeatTurnOn').textContent=t('Povolit opakování a losovat','Allow repetition and draw');
}

function resetCurrent(){cancelWheel();cancelBonusAnimation();cancelSlotAnimation();finalizeCurrent();state.drawn=[];state.extra=null;state.started=null;render()}
function finalizeCurrent(){if(!state.started)return;const duration=Date.now()-state.started;for(const r of state.history){if(r.drawId===state.started&&r.durationMs==null)r.durationMs=duration}save()}
function eligible(topic,source){const all=source.filter(q=>q.topic===topic);if(!state.noRepeat)return all;const used=new Set(state.history.filter(h=>h.subject===state.selected&&h.topic===topic).map(h=>String(h.number)));return all.filter(q=>!used.has(String(q.number)))}
function pick(list){if(!list.length)return null;const arr=new Uint32Array(1);if(crypto?.getRandomValues){const range=4294967296,cut=range-(range%list.length);do{crypto.getRandomValues(arr)}while(arr[0]>=cut);return list[arr[0]%list.length]}return list[Math.floor(Math.random()*list.length)]}
function historyAdd(q,drawId){state.history.push({at:new Date().toISOString(),drawId,subject:state.selected,label:subject().label,topic:q.topic,number:q.number,text:q.text,durationMs:null});save()}
function draw(){if(!subject())return;const isSzz=subject().type==='szz';const topics=isSzz?[...document.querySelectorAll('#szzOptions input:checked')].map(x=>x.value):['main'];if(!topics.length){notice(t('Vyber alespoň jeden tematický okruh.','Select at least one topic.'));return}
  const questions=topics.map(t=>pick(eligible(t,state.bank[state.selected].main)));if(questions.some(q=>!q)){notice(t('V některém okruhu již nejsou dostupné otázky. Vypni zákaz opakování nebo zahaj nový zkušební blok.','No eligible questions remain. Allow repetition or start a new examination block.'));return}
  finalizeCurrent();state.started=Date.now();state.drawn=questions;state.extra=null;for(const q of questions)historyAdd(q,state.started);notice('');render();if(currentTheme==='slot')animateSlotDraw(questions);if(currentTheme==='wheel')animateWheelDraw(questions);
}
function drawExtra(){if(bonusAnimating)return;if(!state.started){notice(t('Nejprve vylosuj hlavní otázku.','Draw the main question first.'));return}const selectedMain=new Set(state.drawn.map(q=>String(q.number)));const candidates=eligible('extra',state.bank[state.selected].extra).filter(q=>!q.sourceMain||!selectedMain.has(q.sourceMain));const q=pick(candidates);if(!q){notice(t('Nejsou dostupné doplňující otázky z jiných tematických okruhů.','No supplementary questions are available from other topics.'));return}state.extra=q;historyAdd(q,state.started);notice('');render();if(currentTheme==='slot')animateBonusDraw(q);if(currentTheme==='wheel')animateWheelBonus(q)}
function displayQuestionNumber(q){return q.topic==='extra'&&q.sourceMain ? String(q.sourceMain) : String(q.number)}
function questionCard(q){
 const card=document.createElement('article');card.className='question-card';card.style.setProperty('--accent',COLORS[q.topic]||COLORS.main);
 const name=document.createElement('div');name.className='topic';name.textContent=topicLabel(q.topic)||(q.topic==='extra'?t('Doplňující otázka','Supplementary question'):t('Hlavní otázka','Main question'));
 const head=document.createElement('div');head.className='question-header';if(q.topic!=='extra'){const num=document.createElement('div');num.className='number';num.textContent=displayQuestionNumber(q);head.append(num)}
 if(q.title){const title=document.createElement('div');title.className='question-title';title.textContent=q.title;head.append(title)}
 card.append(name,head);
 if(q.topic==='extra'&&q.sourceMain){const origin=document.createElement('div');origin.className='supplementary-origin';origin.textContent=t(`Doplňující otázka z tematického okruhu č. ${q.sourceMain}.`,`Supplementary question from topic No. ${q.sourceMain}.`);card.append(origin)}
 if(q.description){const description=document.createElement('div');description.className='question-description';description.textContent=q.description;card.append(description)}
 else if(!q.title){const text=document.createElement('div');text.className='question-text';text.textContent=q.text;card.append(text)}
 return card;
}
function renderDraw(){const s=subject();if(!s)return;const isSzz=s.type==='szz';updateExamLanguage();$('drawTitle').textContent=isSzz?t('Státní závěrečná zkouška','State final examination'):t('Předmětová zkouška','Subject examination');$('drawSubtitle').textContent=s.label;$('szzOptions').hidden=!isSzz;$('drawBtn').textContent=isSzz?t('⚄  Losovat otázky','⚄  Draw questions'):t('⚄  Losovat hlavní otázku','⚄  Draw main question');$('supplementaryPanel').hidden=isSzz||!state.bank[s.id].extra.length;
  const cards=$('questionCards');cards.replaceChildren();cards.style.setProperty('--cols',isSzz?String(Math.max(state.drawn.length,1)):'1');if(state.drawn.length)for(const q of state.drawn)cards.append(questionCard(q));else{const empty=document.createElement('div');empty.className='empty';empty.textContent=t('Otázka dosud nebyla vylosována.','No question has been drawn yet.');cards.append(empty)}
  renderSlotIdle();renderBonusIdle();renderWheelIdle();$('extraBtn').disabled=!state.started;$('extraCard').replaceChildren();if(state.extra)$('extraCard').append(questionCard(state.extra));updateTimer();
}
function updateTimer(){if(state.started){$('timerDisplay').textContent=fmtTime(Date.now()-state.started);$('timerState').textContent=t('Zkoušení probíhá','Examination in progress')}else{$('timerDisplay').textContent='00:00:00';$('timerState').textContent=t('Připraveno','Ready')}}
function renderQuestions(){const s=subject();if(!s)return;const bank=state.bank[s.id];const entries=[...bank.main,...bank.extra];const options=s.type==='szz'?Object.entries(TOPICS).map(([value,label])=>({value,label:topicLabel(value)})):bank.extra.length?[{value:'main',label:t('Hlavní otázky','Main questions')},{value:'extra',label:t('Doplňující otázky','Supplementary questions')}]:[{value:'main',label:t('Hlavní otázky','Main questions')}];const prev=$('topicFilter').value;$('topicFilter').replaceChildren(new Option(t('Všechny okruhy / typy','All topics / types'),''),...options.map(o=>new Option(o.label,o.value)));if(options.some(o=>o.value===prev))$('topicFilter').value=prev;else $('topicFilter').value='';
  const search=$('searchInput').value.toLocaleLowerCase('cs-CZ').trim(),filter=$('topicFilter').value;const matched=entries.filter(q=>(!filter||q.topic===filter)&&(!search||`${q.number} ${q.text} ${q.title||''} ${q.description||''} ${topicLabel(q.topic)||''}`.toLocaleLowerCase('cs-CZ').includes(search)));$('questionsCount').textContent=`${matched.length} / ${entries.length} ${t("otázek","questions")}`;
  const root=$('questionsList');root.replaceChildren();for(const o of options){const group=matched.filter(q=>q.topic===o.value).sort((a,b)=>(parseInt(String(a.number).replace(/\D/g,''),10)||0)-(parseInt(String(b.number).replace(/\D/g,''),10)||0));if(!group.length)continue;const title=document.createElement('h2');title.className='group-heading';title.textContent=o.label;root.append(title);for(const q of group){const r=document.createElement('div');r.className='list-question';const n=document.createElement('b');n.textContent=q.topic==='extra'?t('Okruh '+(q.sourceMain||'–'),'Topic '+(q.sourceMain||'–')):displayQuestionNumber(q);if(q.topic==='extra')n.title=t('Tematický okruh doplňující otázky','Supplementary question topic');const content=document.createElement('span');if(q.title){const main=document.createElement('strong');main.textContent=q.title;content.append(main);if(q.description){const detail=document.createElement('small');detail.className='list-description';detail.textContent=q.description;content.append(detail)}}else content.textContent=q.text;r.append(n,content);root.append(r)}}if(!matched.length)root.textContent=t('Žádné odpovídající otázky.','No matching questions.');
}
function renderHistory(){const h=state.history;$('sessionInfo').textContent=lang()?`Examination block since ${dateFmt(state.sessionId)} · ${h.length} questions drawn`:`Zkušební blok od ${dateFmt(state.sessionId)} · ${h.length} vylosovaných otázek`;const draws=new Set(h.map(r=>r.drawId));$('stats').replaceChildren();for(const [name,value] of [[t('Losování studentů','Student draws'),draws.size],[t('Vylosovaných otázek','Questions drawn'),h.length],[t('Různých otázek','Distinct questions'),new Set(h.map(r=>r.subject+'|'+r.topic+'|'+r.number)).size]]){const b=document.createElement('div');b.className='stat';const v=document.createElement('strong');v.textContent=value;const l=document.createElement('span');l.textContent=name;b.append(v,l);$('stats').append(b)}
  const tbody=$('historyRows');tbody.replaceChildren();for(const hrow of [...h].reverse()){const tr=document.createElement('tr');for(const value of [dateFmt(hrow.at),hrow.label,topicLabel(hrow.topic)||(hrow.topic==='extra'?t('Doplňující','Supplementary'):t('Hlavní','Main')),hrow.topic==='extra' ? (state.bank[hrow.subject]?.extra.find(q=>q.number===hrow.number)?.sourceMain || hrow.number) : hrow.number,hrow.text,hrow.durationMs==null?t('Probíhá / nezakončeno','In progress / unfinished'):fmtTime(hrow.durationMs)]){const td=document.createElement('td');td.textContent=value;tr.append(td)}tbody.append(tr)}
}
function renderAbout(){$('availableSubjects').textContent=state.subjects.map(s=>s.label).join(' · ')}
function render(){renderDraw();renderQuestions();renderHistory();renderAbout()}
function switchPage(name){currentPage=name;document.querySelectorAll('.page').forEach(e=>e.hidden=e.id!=='page-'+name);document.querySelectorAll('.nav-link').forEach(e=>e.classList.toggle('active',e.dataset.page===name));if(name==='history')renderHistory()}
function escapeCsv(v){const t=String(v??'');return /[;"\r\n]/.test(t)?'"'+t.replaceAll('"','""')+'"':t}
function downloadCsv(filename,rows){const csv='\uFEFF'+rows.map(r=>r.map(escapeCsv).join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),500)}
function exportHistory(){downloadCsv('historie_losovani_'+new Date().toISOString().slice(0,10)+'.csv',[['zkusebni_blok','datum_cas','predmet','okruh_typ','cislo','text_otazky','delka_zkouseni_s'],...state.history.map(r=>[state.sessionId,r.at,r.label,TOPICS[r.topic]||r.topic,r.number,r.text,r.durationMs==null?'':Math.round(r.durationMs/1000)])])}
function exportStats(){const counts=new Map();for(const r of state.history){const key=[r.subject,r.topic,r.number].join('|');const old=counts.get(key)||{label:r.label,topic:r.topic,number:r.number,text:r.text,count:0};old.count++;counts.set(key,old)}downloadCsv('cetnosti_otazek_'+new Date().toISOString().slice(0,10)+'.csv',[['predmet','okruh_typ','cislo','text_otazky','pocet_losovani'],...[...counts.values()].map(r=>[r.label,TOPICS[r.topic]||r.topic,r.number,r.text,r.count])])}

function updateAppearanceDescription(){
 const contents={
  classic:{cs:['Základní světlý vzhled','Klasický režim je určen především pro reálné zkoušení a státní závěrečné zkoušky. Světlé karty, kontrastní text a přehledné rozložení zajišťují dobrou čitelnost i při promítání v osvětlené místnosti.','Otázky se zobrazují přímo, bez dodatečných animačních efektů.'],en:['Classic light theme','The classic mode is designed for formal examinations, including state final examinations. Light cards, high-contrast text and a clear layout support readability, even when projected in a well-lit room.','Questions are displayed immediately, without additional animation.']},
  slot:{cs:['Slot Machine – retro automat','Zábavný režim inspirovaný klasickými výherními automaty. Otázky se odhalují na animovaných válcích po zatažení za páku myší. U předmětových zkoušek je doplňující otázka součástí samostatného Bonus Round.','Tento režim slouží pro pobavení a zpestření samostatného procvičování. Symboly, páka ani animace nijak neovlivňují náhodnost či pravděpodobnost vylosování otázky.'],en:['Slot Machine – retro reels','A playful mode inspired by classic slot machines. Pull the lever with your mouse to spin animated reels and reveal the questions. Subject examinations include a separate Bonus Round for supplementary questions.','This mode is for entertainment and makes self-study more engaging. The symbols, lever and animations do not affect the random selection or probability of any question.']},
  wheel:{cs:['Wheel of Questions – kolo otázek','Zábavný režim s interaktivním losovacím kolem. Tažením myší roztočíš ovládací kolo, které spustí otáčení kol jednotlivých okruhů. Kola postupně zpomalují a zastavují u vylosovaných otázek. Doplňující otázka má vlastní bonusové kolo.','Tento režim slouží pro pobavení a zpestření samostatného procvičování. Síla roztočení, pohyb ukazatele ani animace nemění náhodnost či pravděpodobnost vylosování otázky.'],en:['Wheel of Questions – spinning wheel','A playful mode with an interactive wheel. Drag the control wheel with your mouse to spin the wheels for the selected topics. The wheels slow down and stop at the drawn questions. Supplementary questions have a separate bonus wheel.','This mode is for entertainment and makes self-study more engaging. Spin strength, pointer movement and animations do not affect the random selection or probability of any question.']}
 };
 const [title,description,note]=contents[currentTheme][lang()?'en':'cs'];
 $('appearanceDescriptionTitle').textContent=title;
 $('appearanceDescriptionText').textContent=description;
 $('appearanceDescriptionNote').textContent=note;
}
function setTheme(theme){
 cancelWheel();cancelBonusAnimation();cancelSlotAnimation();currentTheme=['classic','slot','wheel'].includes(theme)?theme:'classic';
 try{localStorage.setItem(THEME_STORE,currentTheme)}catch{}
 document.body.classList.toggle('theme-slot',currentTheme==='slot');document.body.classList.toggle('theme-wheel',currentTheme==='wheel');
 $('slotMachine').hidden=currentTheme!=='slot';$('wheelMachine').hidden=currentTheme!=='wheel';
 ['classic','slot','wheel'].forEach(x=>$('theme'+x[0].toUpperCase()+x.slice(1)).classList.toggle('selected',currentTheme===x));
 $('drawBtn').hidden=currentTheme!=='classic';$('bonusMachine').hidden=currentTheme!=='slot';$('wheelBonus').hidden=currentTheme!=='wheel';$('extraBtn').hidden=currentTheme!=='classic';
 renderBonusIdle();renderSlotIdle();renderWheelIdle();updateSlotLabels();updateAppearanceDescription();
}
function updateSlotLabels(){
 if(!$('slotSubtitle'))return;
 $('slotSubtitle').textContent=t('Zatáhni za páku a roztoč otázky','Pull the lever to spin the questions');
 $('leverHint').textContent=t('↓ Zatáhni za páku','↓ Pull the lever');
 $('slotLever').setAttribute('aria-label',t('Zatáhnout za páku a losovat','Pull the lever to draw questions'));
 $('themeClassicName').textContent=t('Klasický vzhled','Classic theme');
 $('themeClassicDesc').textContent=t('Vhodný pro SZZ a promítání','Suitable for examinations and projection');
 $('themeSlotDesc').textContent=t('Kasino automat s pákou','Casino-style slot machine with lever');
 $('themeWheelDesc').textContent=t('Interaktivní kolo s postupným zpomalováním','Interactive wheel with gradual slowdown');
 if(!slotAnimating)$('slotStatus').textContent=state.drawn.length?t('Otázky byly vylosovány','Questions drawn'):t('Připraveno k losování','Ready to draw');
 $('versionName').textContent=t('Verze 2.14','Version 2.14');
}
// Retro symbols only decorate spinning reels; the winning question is selected independently.
const SLOT_SYMBOLS=['cherry','bell','bar','diamond','star'];
function slotSymbolMarkup(key){
 const symbols={
 cherry:'<svg viewBox="0 0 100 100" role="img" aria-label="Cherries"><path d="M31 57 Q43 25 56 19 M72 58 Q59 29 56 19 M56 19 Q64 6 80 17 Q67 30 56 19" fill="none" stroke="#326b46" stroke-width="7" stroke-linecap="round"/><path d="M56 18 Q70 5 83 15 Q70 30 56 18" fill="#5a994d"/><circle cx="29" cy="69" r="20" fill="#ce3044"/><circle cx="72" cy="69" r="20" fill="#dc4050"/><circle cx="22" cy="60" r="6" fill="#ffbec1"/><circle cx="65" cy="60" r="6" fill="#ffbfc3"/></svg>',
 bell:'<svg viewBox="0 0 100 100" role="img" aria-label="Bell"><path d="M22 74 Q34 62 34 44 Q34 18 50 18 Q66 18 66 44 Q66 62 78 74 Z" fill="#e5ac42" stroke="#996422" stroke-width="5"/><path d="M27 76 H73" stroke="#84521e" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="84" r="7" fill="#b9812b"/><path d="M44 20 Q50 8 56 20" stroke="#996422" stroke-width="6" fill="none"/></svg>',
 bar:'<span class="slot-bar-symbol">BAR</span>',
 diamond:'<svg viewBox="0 0 100 100" role="img" aria-label="Diamond"><path d="M22 36 L36 19 H64 L78 36 L50 82 Z" fill="#74bed6" stroke="#1b728f" stroke-width="5"/><path d="M22 36 H78 M36 19 L43 36 L50 82 L57 36 L64 19" stroke="#e5faff" stroke-width="3" fill="none"/></svg>',
 star:'<svg viewBox="0 0 100 100" role="img" aria-label="Star"><path d="M50 12 L60 37 L87 39 L67 57 L73 84 L50 69 L27 84 L33 57 L13 39 L40 37 Z" fill="#eac454" stroke="#a67b21" stroke-width="5" stroke-linejoin="round"/></svg>'
 };
 return `<span class="slot-art slot-art-${key}">${symbols[key]}</span>`;
}
function showReelValue(display,value){
 if(value&&typeof value==='object'&&value.symbol){display.innerHTML=slotSymbolMarkup(value.symbol);display.classList.add('has-slot-symbol')}
 else{display.textContent=String(value??'–');display.classList.remove('has-slot-symbol')}
}
function randomReelDecor(candidates,fallback){
 if(Math.random()<.45)return {symbol:SLOT_SYMBOLS[Math.floor(Math.random()*SLOT_SYMBOLS.length)]};
 const q=pick(candidates);return q?q.number:fallback;
}
function cancelBonusAnimation(){bonusAnimating=false;bonusAnimationToken++;$('extraCard').classList.remove('bonus-hide-results');$('bonusLever').disabled=false;$('bonusMachine').classList.remove('spinning')}
function renderBonusIdle(){
 const machine=$('bonusMachine');if(!machine||!subject())return;
 machine.hidden=currentTheme!=='slot'||subject().type==='szz'||!state.bank[state.selected]?.extra?.length;
 if(bonusAnimating)return;
 const digit=$('bonusDigit');showReelValue(digit,state.extra?(state.extra.sourceMain||'?'):'?');
 $('bonusLever').disabled=!state.started;
 $('bonusStatus').textContent=state.extra?t('Doplňující otázka vylosována','Supplementary question drawn'):t('Volitelná doplňující otázka','Optional supplementary question');
}
function animateBonusDraw(q){
 cancelBonusAnimation();bonusAnimating=true;const token=++bonusAnimationToken;
 $('bonusLever').disabled=true;$('bonusMachine').classList.add('spinning');$('extraCard').classList.add('bonus-hide-results');
 $('bonusStatus').textContent=t('Bonusové losování…','Bonus reel spinning…');
 const display=$('bonusDigit');const candidates=state.bank[state.selected].extra.filter(x=>x.sourceMain!==String(state.drawn[0]?.number));
 const start=performance.now(),duration=1650;let last=0;
 function tick(now){
  if(!bonusAnimating||token!==bonusAnimationToken)return;
  const progress=Math.min(1,(now-start)/duration);
  if(now-last>42+progress*progress*230){
   const next=randomReelDecor(candidates,q.sourceMain||'?');
   showReelValue(display,typeof next==='object'?next:(candidates.find(x=>String(x.number)===String(next))?.sourceMain||q.sourceMain||'?'));audioTick('slot',.7);last=now;
  }
  if(progress<1)requestAnimationFrame(tick);
  else{showReelValue(display,q.sourceMain||'?');audioStopClick();audioJackpot();bonusAnimating=false;$('bonusMachine').classList.remove('spinning');$('extraCard').classList.remove('bonus-hide-results');$('bonusLever').disabled=false;$('bonusStatus').textContent=t('Bonusová otázka je uvedena níže.','Bonus question shown below.');}
 }
 requestAnimationFrame(tick);
}
function slotTopics(){const s=subject();if(!s)return[];return s.type==='szz'?[...document.querySelectorAll('#szzOptions input:checked')].map(el=>el.value):['main']}
function renderSlotIdle(){
 if(currentTheme!=='slot'||slotAnimating||!subject())return;
 const root=$('slotReels');root.replaceChildren();
 const active=slotTopics();root.style.setProperty('--slot-count',String(Math.max(1,active.length)));
 for(const key of active){
  const outer=document.createElement('div');outer.className='slot-reel';outer.style.setProperty('--reel-accent',COLORS[key]||COLORS.main);
  const label=document.createElement('span');label.className='slot-reel-label';label.textContent=topicLabel(key)||t('Hlavní otázka','Main question');
  const windowEl=document.createElement('div');windowEl.className='slot-window';
  const number=document.createElement('strong');number.className='slot-digit';number.textContent=state.drawn.find(q=>q.topic===key)?.number||'–';windowEl.append(number);
  outer.append(label,windowEl);root.append(outer);
 }
 $('slotLever').disabled=false;
}
function cancelSlotAnimation(){
 slotTimers.forEach(x=>clearTimeout(x));slotTimers=[];slotAnimating=false;
 $('slotMachine').classList.remove('spinning');$('slotLever').disabled=false;
 $('questionCards').classList.remove('slot-hide-results');
}
function animateSlotDraw(questions){
 cancelSlotAnimation();slotAnimating=true;
 $('slotMachine').classList.add('spinning');$('slotLever').disabled=true;
 $('questionCards').classList.add('slot-hide-results');
 $('slotStatus').textContent=t('Válce se otáčejí…','Reels spinning…');
 const reels=[...$('slotReels').querySelectorAll('.slot-reel')];
 reels.forEach((reel,i)=>{
   const q=questions[i];if(!q)return;
   const display=reel.querySelector('.slot-digit');const candidates=state.bank[state.selected].main.filter(x=>x.topic===q.topic);
   const start=performance.now();const duration=1500+i*570;
   function tick(now){
     if(!slotAnimating)return;
     const progress=Math.min(1,(now-start)/duration);
     const interval=42+progress*progress*230;
     if(!reel._last||now-reel._last>interval){
       showReelValue(display,randomReelDecor(candidates,q.number));if(i===0)audioTick('slot',.65);reel._last=now;
     }
     if(progress<1){requestAnimationFrame(tick)}else{
       showReelValue(display,q.number);reel.classList.add('stopped');audioStopClick();
       if(i===reels.length-1){slotAnimating=false;$('slotMachine').classList.remove('spinning');$('slotLever').disabled=false;
       $('questionCards').classList.remove('slot-hide-results');audioJackpot();$('slotStatus').textContent=t('Vylosováno! Otázky jsou uvedeny níže.','Draw complete! Your questions are shown below.');}
     }
   }
   requestAnimationFrame(tick);
 });
}
let leverStart=null;
const lever=$('slotLever');
lever.addEventListener('pointerdown',e=>{if(lever.disabled||currentTheme!=='slot')return;leverStart={id:e.pointerId,y:e.clientY,triggered:false};lever.setPointerCapture(e.pointerId);lever.classList.add('dragging');e.preventDefault()});
lever.addEventListener('pointermove',e=>{if(!leverStart||leverStart.id!==e.pointerId)return;const dy=Math.max(0,Math.min(100,e.clientY-leverStart.y));lever.style.setProperty('--lever-pull',dy+'px');lever.style.setProperty('--lever-pull-number',String(dy));if(dy>=58)leverStart.triggered=true});
function finishLever(e){if(!leverStart||leverStart.id!==e.pointerId)return;const trigger=leverStart.triggered;leverStart=null;lever.classList.remove('dragging');lever.style.setProperty('--lever-pull','0px');lever.style.setProperty('--lever-pull-number','0');if(trigger&&!slotAnimating)requestDraw()}
lever.addEventListener('pointerup',finishLever);
lever.addEventListener('pointercancel',()=>{leverStart=null;lever.classList.remove('dragging');lever.style.setProperty('--lever-pull','0px');lever.style.setProperty('--lever-pull-number','0')});
lever.addEventListener('click',e=>{if(e.detail===0&&!slotAnimating)requestDraw()}); // keyboard Enter/Space
// Independent small lever for Bonus Round.
let bonusLeverStart=null;
const bonusLever=$('bonusLever');
bonusLever.addEventListener('pointerdown',e=>{if(bonusLever.disabled||currentTheme!=='slot'||bonusAnimating)return;bonusLeverStart={id:e.pointerId,y:e.clientY,triggered:false};bonusLever.setPointerCapture(e.pointerId);bonusLever.classList.add('dragging');e.preventDefault()});
bonusLever.addEventListener('pointermove',e=>{if(!bonusLeverStart||bonusLeverStart.id!==e.pointerId)return;const dy=Math.max(0,Math.min(100,e.clientY-bonusLeverStart.y));bonusLever.style.setProperty('--lever-pull',dy+'px');bonusLever.style.setProperty('--lever-pull-number',String(dy));if(dy>=58)bonusLeverStart.triggered=true});
function bonusFinish(e){if(!bonusLeverStart||bonusLeverStart.id!==e.pointerId)return;const trigger=bonusLeverStart.triggered;bonusLeverStart=null;bonusLever.classList.remove('dragging');bonusLever.style.setProperty('--lever-pull','0px');bonusLever.style.setProperty('--lever-pull-number','0');if(trigger&&!bonusAnimating)drawExtra()}
bonusLever.addEventListener('pointerup',bonusFinish);
bonusLever.addEventListener('pointercancel',()=>{bonusLeverStart=null;bonusLever.classList.remove('dragging');bonusLever.style.setProperty('--lever-pull','0px');bonusLever.style.setProperty('--lever-pull-number','0')});
bonusLever.addEventListener('click',e=>{if(e.detail===0&&!bonusAnimating)drawExtra()});

// Wheel mode: drawing is performed by the unchanged CSV selection algorithm.
// Drag controls animation duration only; it never determines the selected question.
// Muted, classic wheel-of-fortune palette. Slice count comes exclusively from loaded CSV rows.
const WHEEL_COLORS=['#254B50','#EEE1BF','#843E38','#1D3850','#A98249','#47604B','#E5D5B1','#683D46'];
function wheelSlicePaint(count){const n=Math.max(count,1);const parts=[];for(let i=0;i<n;i++)parts.push(`${WHEEL_COLORS[i%WHEEL_COLORS.length]} ${i*100/n}% ${(i+1)*100/n}%`);return `conic-gradient(${parts.join(',')})`}
function wheelClockLabel(q){return String(q?.number??'–')}
function wheelSetRotation(el,angle){el.style.transform=`rotate(${angle}deg)`}
function wheelValues(topic){return state.bank[state.selected]?.main.filter(q=>q.topic===topic)||[]}
function wheelDisc(tag,items){
 const labels=items.map(x=>wheelClockLabel(x));const n=labels.length;
 const disc=document.createElement('div');disc.className='wheel-disc';
 disc.style.background=wheelSlicePaint(n);disc.style.setProperty('--wheel-segment-step',`${360/Math.max(n,1)}deg`);
 disc.style.setProperty('--wheel-count',String(n));
 // Always show every actual question number, including SZZ with more than 18 entries.
 labels.forEach((number,i)=>{
  const lab=document.createElement('span');lab.className='wheel-number';
  if(n>=24)lab.classList.add('wheel-number-dense');
  const a=(i+.5)*360/n;
  lab.style.transform=`translate(-50%,-50%) rotate(${a}deg) translateY(calc(-1 * var(--wheel-number-radius, 92px))) rotate(${-a}deg) rotate(var(--wheel-label-counter, 0deg))`;
  lab.textContent=number;disc.append(lab);
 });
 const hub=document.createElement('div');hub.className='wheel-hub';hub.textContent='✦';disc.append(hub);return disc
}
function renderWheelIdle(){
 if(!$('wheelMachine')||!subject())return;
 $('wheelInstruction').textContent=t('Roztoč ovládací kolo tažením myší','Spin the control wheel by dragging');
 $('wheelMasterLabel').textContent=t('OVLÁDACÍ KOLO','CONTROL WHEEL');
 $('wheelDragHint').textContent=t('Táhni po obvodu a pusť','Drag around the rim and release');
 $('wheelBonusHint').textContent=t('Roztoč bonusové kolo pro doplňující otázku','Spin the bonus wheel for a supplementary question');
 $('wheelStatus').textContent=wheelAnimating?t('Kola se otáčejí…','Wheels spinning…'):state.drawn.length?t('Vylosováno! Otázky jsou uvedeny níže.','Draw complete! Questions are shown below.'):t('Připraveno k losování','Ready to draw');
 $('wheelBonus').hidden=currentTheme!=='wheel'||subject().type==='szz'||!state.bank[state.selected]?.extra?.length;
 $('wheelBonusStatus').textContent=state.extra?t('Doplňující otázka vylosována','Supplementary question drawn'):t('Volitelné bonusové losování','Optional bonus draw');
 $('wheelBonusDisc').setAttribute('aria-disabled',String(!state.started));
 if(!wheelBonusAnimating)wheelRenderBonusDisc();
 if(wheelAnimating)return;
 const topics=subject().type==='szz'?[...document.querySelectorAll('#szzOptions input:checked')].map(x=>x.value):['main'];
 $('wheelResults').replaceChildren();$('wheelResults').style.setProperty('--wheel-cols',String(Math.min(3,Math.max(1,topics.length))));
 for(const topic of topics){const all=wheelValues(topic);const root=document.createElement('div');root.className='wheel-result';const label=document.createElement('strong');label.className='wheel-topic';label.textContent=topicLabel(topic)||t('Hlavní otázka','Main question');const face=document.createElement('div');face.className='wheel-face';const disc=wheelDisc(topic,all);const arrow=document.createElement('span');arrow.className='wheel-pointer';arrow.textContent='▼';face.append(disc,arrow);const result=document.createElement('div');result.className='wheel-caption';result.textContent=state.drawn.find(q=>q.topic===topic)?`${t('Otázka','Question')} ${state.drawn.find(q=>q.topic===topic).number}`:'—';root.append(label,face,result);$('wheelResults').append(root)}
}
function cancelWheel(){wheelToken++;wheelBonusToken++;wheelAnimating=false;wheelBonusAnimating=false;if($('questionCards'))$('questionCards').classList.remove('wheel-hide-results');if($('extraCard'))$('extraCard').classList.remove('wheel-hide-results');if($('wheelMaster'))$('wheelMaster').classList.remove('wheel-rolling');if($('wheelBonusDisc'))$('wheelBonusDisc').classList.remove('wheel-rolling')}
// Occasional suspense finish: last segment creeps across a boundary, then the pointer flicks.
// The chosen question is still determined beforehand by the original independent draw.
// A prize is chosen before the animation. The final pointer position is inside
// exactly that prize's slice. Two dramatic finishes are possible:
// CROSS: creep from the neighbouring slice and cross its actual border.
// HOLD: creep up to the opposite border of the selected slice, but do not cross.
function wheelLanding(items,q,disc,power,index,drama='normal',getKey=x=>String(x.number)){
 const n=items.length;if(!n)return null;
 const selected=items.findIndex(x=>getKey(x)===getKey(q));if(selected<0)return null;
 const step=360/n;
 // The conic gradient begins at 12 o'clock; positive rotation is clockwise.
 // At pointer 12 o'clock, selected segment i occupies rotations
 // [-(i+1)*step, -i*step]. Keep a small visible margin from the true border.
 // End clearly INSIDE the winning slice instead of visually on the divider.
 // On dramatic draws we still pass (or approach) the exact boundary.
 const edgeMargin=step*.24;
 const local=drama==='cross'?-(selected+1)*step+edgeMargin:
             drama==='hold'?-selected*step-edgeMargin:
             -(selected+.5)*step;
 const old=Number(disc.dataset.angle||0);
 const turns=4+Math.round(power*3)+index;
 const target=((local%360)+360)%360;
 const final=target+(Math.ceil((old-target)/360)+turns)*360;
 const travel=0; // continuous deceleration; no separate end phase
 return {final:final>old?final:final+360,step,travel,border:drama==='cross'?final-edgeMargin:drama==='hold'?final+edgeMargin:null,drama};
}
function wheelAnimateElement(disc,landing,duration,token,isBonus=false){return new Promise(resolve=>{
 if(!landing){resolve(false);return}
 const from=Number(disc.dataset.angle||0),start=performance.now();
 disc.style.setProperty('--wheel-label-counter','0deg');
 const pointer=disc.parentElement?.querySelector('.wheel-pointer');
 const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const dramatic=landing.drama!=='normal'&&!reduce;
 // A single continuously decelerating movement, with NO transition between
 // separate animation phases. This avoids apparent stop-and-restart.
 // The final destination lies right next to an actual segment boundary.
 // A slower continuous ease: the last few degrees stay visibly in motion.
 // Smooth, uninterrupted deceleration with velocity approaching zero at the end.
 // A single easing function is used for both regular and dramatic finishes.
 const ease=t=>1-Math.pow(1-t,2.65);
 function cleanup(ok){if(pointer)pointer.style.transform='translateX(-50%)';const orientation=((landing.final%360)+360)%360;disc.style.setProperty('--wheel-label-counter',`${-orientation}deg`);disc.dataset.angle=String(orientation);resolve(ok)}
 let previousBoundary=null;
 function tick(now){
  if(token!==(isBonus?wheelBonusToken:wheelToken)){if(pointer)pointer.style.transform='translateX(-50%)';resolve(false);return}
  const elapsed=Math.min(duration,now-start),progress=elapsed/duration;
  const angle=from+(landing.final-from)*ease(progress);
  wheelSetRotation(disc,angle);
  // Tick only when the fixed pointer passes a REAL segment divider.
  const boundary=Math.floor(angle/landing.step);
  if(previousBoundary!==null&&boundary>previousBoundary){audioTick('wheel',Math.max(.5,1-progress*.4))}
  previousBoundary=boundary;
  if(pointer){
   // Mechanical clicker: deflect slightly every time a REAL segment border
   // passes the fixed pointer, throughout the entire rotation.
   const step=landing.step;
   const phase=((angle%step)+step)%step;
   const signed=phase>step/2?phase-step:phase;
   const speed=(landing.final-from)*2.65*Math.pow(1-progress,1.65)/duration;
   const intensity=Math.min(1,Math.max(.22,speed/.65));
   const band=Math.max(.38,step*.18);
   const borderPulse=Math.exp(-Math.pow(signed/band,2));
   const saw= Math.sin(2*Math.PI*phase/step);
   let flick=(1.6*saw+3.8*borderPulse*Math.tanh(signed/(band*.55)))*intensity;
   // Extra visible flex at the final boundary crossing / near miss.
   if(dramatic && landing.border!==null && progress>.75){
    const dist=angle-landing.border;
    const envelope=Math.exp(-Math.pow(dist/Math.max(step*.26,.6),2));
    flick+= (landing.drama==='cross'?3.2:-2.1)*envelope*Math.tanh(dist/Math.max(step*.13,.3));
   }
   // Return quietly to neutral rather than snapping back on completion.
   const fade=Math.min(1,(1-progress)/.025);
   flick*=Math.max(0,fade);
   pointer.style.transform=`translateX(-50%) rotate(${flick.toFixed(2)}deg)`;
  }
  if(elapsed<duration)requestAnimationFrame(tick);else{wheelSetRotation(disc,landing.final);cleanup(true)}
 }
 requestAnimationFrame(tick);
})}
function wheelDrama(n){return n>1&&Math.random()<.48?(Math.random()<.5?'cross':'hold'):'normal'}
async function animateWheelDraw(questions){
 cancelWheel();wheelAnimating=true;const token=++wheelToken;renderWheelIdle();
 $('questionCards').classList.add('wheel-hide-results');$('wheelMaster').classList.add('wheel-rolling');
 $('wheelStatus').textContent=t('Kola se otáčejí…','Wheels spinning…');
 const cards=[...$('wheelResults').children];
 await Promise.all(questions.map((q,i)=>{
  const disc=cards[i]?.querySelector('.wheel-disc');if(!disc)return Promise.resolve(false);
  const items=wheelValues(q.topic),drama=wheelDrama(items.length);
  const landing=wheelLanding(items,q,disc,wheelPower,i,drama);
  const duration=3400+Math.round(wheelPower*1100)+i*410+(drama!=='normal'?1650:650);
  return wheelAnimateElement(disc,landing,duration,token);
 }));
 if(token!==wheelToken)return;
 wheelAnimating=false;$('questionCards').classList.remove('wheel-hide-results');$('wheelMaster').classList.remove('wheel-rolling');
 $('wheelStatus').textContent=t('Vylosováno! Otázky jsou uvedeny níže.','Draw complete! Questions are shown below.');
 questions.forEach((q,i)=>{const cap=cards[i]?.querySelector('.wheel-caption');if(cap)cap.textContent=`${t('Otázka','Question')} ${q.number}`});
}
function wheelEligibleBonus(){
 const main=new Set(state.drawn.map(q=>String(q.number)));
 const all=state.bank[state.selected]?.extra||[];
 return all.filter(q=>!q.sourceMain||!main.has(String(q.sourceMain))).filter(q=>!state.noRepeat||q===state.extra||!state.history.some(h=>h.subject===state.selected&&h.type==='extra'&&String(h.number)===String(q.number)));
}
function wheelRenderBonusDisc(){
 const root=$('wheelBonusDisc');if(!root||wheelBonusAnimating)return;
 const all=wheelEligibleBonus();
 const rotor=wheelDisc('extra',all.map((q,i)=>({number:String(i+1)})));
 rotor.id='wheelBonusRotor';rotor.classList.add('wheel-bonus-rotor');
 // Keep interactive drag surface intact and rotate only its internal wheel.
 const arrow=document.createElement('span');arrow.className='wheel-pointer';arrow.textContent='▼';
 root.replaceChildren(rotor,arrow);
 root.dataset.bonusKey=state.selected+'|'+state.drawn.map(q=>q.number).join(',')+'|'+all.length;
}
async function animateWheelBonus(q){
 wheelBonusAnimating=true;const token=++wheelBonusToken;
 const root=$('wheelBonusDisc'),disc=$('wheelBonusRotor');
 if(!disc){wheelBonusAnimating=false;return}
 $('extraCard').classList.add('wheel-hide-results');root.classList.add('wheel-rolling');
 $('wheelBonusStatus').textContent=t('Bonusové kolo se otáčí…','Bonus wheel spinning…');
 // Use every eligible supplementary QUESTION as a slice, not each source topic.
 const all=wheelEligibleBonus();
 // Both records normally have no `id`: comparing undefined === undefined
 // incorrectly matched the first supplementary question on every draw.
 // Match by the complete, stable CSV identity (number + source topic).
 const index=all.findIndex(x=>String(x.number)===String(q.number) && String(x.sourceMain)===String(q.sourceMain));
 if(index<0){
  console.error('Selected supplementary question is missing from bonus wheel',q,all);
  wheelBonusAnimating=false;root.classList.remove('wheel-rolling');$('extraCard').classList.remove('wheel-hide-results');
  $('wheelBonusStatus').textContent=t('Nelze přiřadit doplňující otázku k výseči.','Cannot match supplementary question to a wheel segment.');
  return;
 }
 const items=all.map((x,i)=>({number:String(i+1)}));
 const draw=items[index];
 const drama=wheelDrama(all.length);
 const landing=wheelLanding(items,draw,disc,wheelBonusPower,0,drama);
 const duration=3600+wheelBonusPower*950+(drama!=='normal'?1650:650);
 await wheelAnimateElement(disc,landing,duration,token,true);
 if(token!==wheelBonusToken)return;
 wheelBonusAnimating=false;root.classList.remove('wheel-rolling');$('extraCard').classList.remove('wheel-hide-results');
 $('wheelBonusStatus').textContent=t(`Doplňující otázka z okruhu ${q.sourceMain}`,`Supplementary question from topic ${q.sourceMain}`);
}
function bindWheelDrag(el,fn){let tracking=null;const center=()=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}};const angle=(e)=>{const c=center();return Math.atan2(e.clientY-c.y,e.clientX-c.x)};
 el.addEventListener('pointerdown',e=>{if(wheelAnimating||wheelBonusAnimating||el.getAttribute('aria-disabled')==='true')return;tracking={id:e.pointerId,last:angle(e),travel:0,started:performance.now()};el.setPointerCapture(e.pointerId);el.classList.add('wheel-dragging');e.preventDefault()});
 el.addEventListener('pointermove',e=>{if(!tracking||tracking.id!==e.pointerId)return;const a=angle(e);let delta=a-tracking.last;while(delta>Math.PI)delta-=2*Math.PI;while(delta< -Math.PI)delta+=2*Math.PI;tracking.travel+=Math.abs(delta);tracking.last=a;el.style.setProperty('--hand-rotation',`${Math.min(110,tracking.travel*30)}deg`)});
 function end(e){if(!tracking||tracking.id!==e.pointerId)return;const d=tracking.travel;tracking=null;el.classList.remove('wheel-dragging');el.style.removeProperty('--hand-rotation');if(d>.28)fn(Math.min(2.5,Math.max(.35,d/2.8)));}
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',()=>{tracking=null;el.classList.remove('wheel-dragging')});el.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&el.getAttribute('aria-disabled')!=='true'){e.preventDefault();fn(1)}})
}
bindWheelDrag($('wheelMaster'),power=>{if(currentTheme!=='wheel'||wheelAnimating)return;wheelPower=power;requestDraw()});
bindWheelDrag($('wheelBonusDisc'),power=>{if(currentTheme!=='wheel'||wheelBonusAnimating||!state.started)return;wheelBonusPower=power;drawExtra()});
audioInit();
$('themeClassic').addEventListener('click',()=>setTheme('classic'));
$('themeSlot').addEventListener('click',()=>setTheme('slot'));$('themeWheel').addEventListener('click',()=>setTheme('wheel'));
document.querySelectorAll('#szzOptions input').forEach(el=>el.addEventListener('change',()=>{if(currentTheme==='slot'&&!slotAnimating)renderSlotIdle();if(currentTheme==='wheel'&&!wheelAnimating)renderWheelIdle()}));

$('examSelect').addEventListener('change',e=>{resetCurrent();state.selected=e.target.value;$('searchInput').value='';$('topicFilter').value='';if(!manualLanguage)currentLanguage=isEnglish()?'en':'cs';setLanguage(currentLanguage)});document.querySelectorAll('.nav-link').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.page)));
let repeatFocusReturn=null;
function closeRepeatDialog(){ $('repeatDialog').hidden=true; (repeatFocusReturn||$('drawBtn')).focus(); }
function requestDraw(){
  if(state.noRepeat){
    repeatFocusReturn=document.activeElement;
    $('repeatDialog').hidden=false;
    $('repeatTurnOn').focus();
  }else draw();
}
$('repeatCancel').addEventListener('click',closeRepeatDialog);
$('repeatKeepOff').addEventListener('click',()=>{closeRepeatDialog();draw()});
$('repeatTurnOn').addEventListener('click',()=>{state.noRepeat=false;$('allowRepeat').checked=true;closeRepeatDialog();draw()});
$('repeatDialog').addEventListener('click',e=>{if(e.target===$('repeatDialog'))closeRepeatDialog()});
$('repeatDialog').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();closeRepeatDialog()}
  if(e.key==='Tab'){
    const controls=[$('repeatCancel'),$('repeatKeepOff'),$('repeatTurnOn')];
    const i=controls.indexOf(document.activeElement);
    if(e.shiftKey&&i===0){e.preventDefault();controls[2].focus()}
    else if(!e.shiftKey&&i===2){e.preventDefault();controls[0].focus()}
  }
});
$('drawBtn').addEventListener('click',requestDraw);$('resetBtn').addEventListener('click',resetCurrent);$('extraBtn').addEventListener('click',drawExtra);$('allowRepeat').addEventListener('change',e=>state.noRepeat=!e.target.checked);$('searchInput').addEventListener('input',renderQuestions);$('topicFilter').addEventListener('change',renderQuestions);$('exportBtn').addEventListener('click',exportHistory);$('exportStatsBtn').addEventListener('click',exportStats);
$('newSessionBtn').addEventListener('click',()=>{if(!confirm(t('Ukončit aktuální zkušební blok? Před pokračováním doporučujeme exportovat historii do CSV. Záznamy v prohlížeči budou vymazány.','End the current examination block? We recommend exporting your history to CSV first. Records stored in this browser will be deleted.')))return;resetCurrent();state.history=[];state.sessionId=new Date().toISOString();save();render()});
window.addEventListener('beforeunload',finalizeCurrent);setInterval(()=>{updateTimer();$('dateNow').textContent=new Date().toLocaleDateString(lang()?'en-GB':'cs-CZ')},1000);applyStaticLocale(currentLanguage);$('langCs').classList.toggle('selected',!lang());$('langEn').classList.toggle('selected',lang());init().then(()=>setTheme(currentTheme));
