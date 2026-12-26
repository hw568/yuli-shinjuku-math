(() => {
'use strict';
const $=id=>document.getElementById(id);
const stageNames=['伏黑受肉・接近戰','領域展開・御廚子','十種影法術・合圍','世界斬・最終攻勢'],limits=[0,100,200,250],skillIcons=['拳','蒼','赫','茈','域'];
const teacherMode=new URLSearchParams(location.search).get('teacher')==='1';let session=null,state=null,pending=false,waiting=false,lastQuestion='',lastStage=1,lastFeedback='',eventUntil=0,fx='idle',visualStage=1,stageSeq=0;
const DEFAULT_GATES=[{hits:100,rebirths:0},{hits:200,rebirths:0},{hits:250,rebirths:0}];
function gateInputs(id,gates=DEFAULT_GATES,mode='any',limit=7,recovery=true){const e=$(id);e.innerHTML='<div class="gateHeader"><span>型態</span><span>答對門檻</span><span>轉生門檻</span></div>'+gates.map((g,i)=>'<div class="gateRow"><b>第 '+(i+2)+' 型態</b><input aria-label="第 '+(i+2)+' 型態答對門檻" data-type="hits" data-i="'+i+'" type="number" min="0" max="10000" step="1" inputmode="numeric" value="'+(g.hits||'')+'" placeholder="不啟用"><input aria-label="第 '+(i+2)+' 型態轉生門檻" data-type="rebirths" data-i="'+i+'" type="number" min="0" max="10000" step="1" inputmode="numeric" value="'+(g.rebirths||'')+'" placeholder="不啟用"></div>').join('')+'<label class="gateModeLabel">變身條件<select data-gate-mode><option value="any" '+(mode==='any'?'selected':'')+'>任一條件達成</option><option value="all" '+(mode==='all'?'selected':'')+'>兩項皆達成（空白不計）</option></select></label><p class="gateHint">門檻以全場累計計算，空白或 0 表示不啟用。每次變身至少設定一項。</p><div class="reviveSettings"><label>每人轉生上限（預設 7，低於 7 採短局規則）<input data-revive-limit type="number" min="2" max="20" value="'+limit+'"></label><label class="recoverCheck"><input data-recover type="checkbox" '+(recovery?'checked':'')+'> 最後轉為虎杖後，可原地再起繼續作答（不增加轉生次數）</label></div>'}
function gateData(id){let e=$(id),gates=[0,1,2].map(i=>({hits:Number(e.querySelector('[data-type="hits"][data-i="'+i+'"]').value)||0,rebirths:Number(e.querySelector('[data-type="rebirths"][data-i="'+i+'"]').value)||0}));return{gates,gateMode:e.querySelector('[data-gate-mode]').value,reviveLimit:Number(e.querySelector('[data-revive-limit]').value),finalRecovery:e.querySelector('[data-recover]').checked}}
function gateText(g,mode='any'){let a=[];if(g?.hits)a.push('答對 '+g.hits+' 題');if(g?.rebirths)a.push('轉生 '+g.rebirths+' 次');return a.join(mode==='all'?' ＆ ':' 或 ')}
gateInputs('nextGates');
let combatToken=0,demoToken=0,demoRunning=false,selectedSkill=-1,heroLevel=0,heroAvatar='gojo',cameraZoom=1,zoomTarget=1,sceneStarted=0,sceneType='idle',cutToken=0,lastRebirth=0,panelStoryKey='',lastMove='咒力打擊';
function show(el,yes){$(el).classList.toggle('hidden',!yes)}
function displayError(msg){$(session?'gameError':'entryError').textContent=msg||''}
const choose=(r,a)=>a[Math.floor(r()*a.length)];
const int=(r,a,b)=>a+Math.floor(r()*(b-a+1));
function shuffled(r,a){a=[...a];for(let i=a.length-1;i>0;i--){let j=int(r,0,i);[a[i],a[j]]=[a[j],a[i]]}return a}
function makeQuestion(round, mode='mix', rand=Math.random){
 const r=rand, type=mode==='8-1'?int(r,0,6):mode==='8-2'?int(r,7,13):((round-1)%2===0?int(r,0,6):int(r,7,13));
 let stem,answer,wrong,explain,diagram=null,title,unit=type<=6?'8-1 間隔問題':'8-2 數形規則';
 let n=int(r,6,28), d=choose(r,[2,3,4,5,6,8,10,12,15]),end=int(r,0,2),label=['兩端都不放','只有一端放','兩端都放'][end],delta=end-1;
 if(type===0){title='端點判斷';stem=`直線長 ${n*d} 公尺，每隔 ${d} 公尺放一盞燈，${label}。共有幾盞燈？`;answer=n+delta;wrong=[n,n-1,n+1,n+2];explain=`${n*d} ÷ ${d}＝${n} 個間隔；${label}，燈數＝${n}${delta===0?'':delta===1?'＋1':'－1'}＝${answer}。`;diagram={kind:'line',ends:end};}
 if(type===1){title='反推間隔';let obj=n+delta;stem=`一條 ${n*d} 公分的緞帶上等距排 ${obj} 顆珠子，${label}。每個間隔長幾公分？`;answer=d;wrong=[d+1,d-1,d*2,d+2];explain=`珠子數 ${obj}，${label}，所以有 ${n} 個間隔；${n*d} ÷ ${n}＝${d}。`;diagram={kind:'line',ends:end}}
 if(type===2){title='封閉路徑';stem=`圓形廣場周長 ${n*d} 公尺，每隔 ${d} 公尺插一面旗，沿圓周一圈，共插幾面？`;answer=n;wrong=[n-1,n+1,n+2,n*2];explain=`封閉一圈的旗數＝間隔數，${n*d} ÷ ${d}＝${n}。`;diagram={kind:'circle'}}
 if(type===3){title='圓周間隔長';stem=`環形步道長 ${n*d} 公尺，一圈均勻放置 ${n} 個路標。兩相鄰路標的距離是多少公尺？`;answer=d;wrong=[d-1,d+1,d*2,d+2];explain=`封閉路徑有 ${n} 個間隔；${n*d} ÷ ${n}＝${d}。`;diagram={kind:'circle'}}
 if(type===4){title='指定位置距離';let a=int(r,2,9),b=a+int(r,3,14);stem=`一條走廊等距排列 ${b+3} 盞燈，每兩盞相距 ${d} 公尺，從第 ${a} 盞到第 ${b} 盞的距離是多少公尺？`;answer=(b-a)*d;wrong=[(b-a+1)*d,(b-a-1)*d,b*d,answer+d*2];explain=`${b}－${a}＝${b-a} 個間隔；${b-a} × ${d}＝${answer}。`;diagram={kind:'line',ends:2}}
 if(type===5){title='反推總長';stem=`直線步道等距擺 ${n+delta} 個石柱，${label}，每個間隔長 ${d} 公尺。步道全長幾公尺？`;answer=n*d;wrong=[(n-1)*d,(n+1)*d,(n+2)*d];explain=`先把物件數換成間隔數 ${n}，再乘間隔長；${n} × ${d}＝${answer}。`;diagram={kind:'line',ends:end}}
 if(type===6){title='間距調整';let gap=choose(r,[3,4,5,6]),newgap=gap*2,len=gap*int(r,6,12)*2;stem=`步道長 ${len} 公尺，兩端都有燈，原每 ${gap} 公尺一盞，改為每 ${newgap} 公尺一盞。減少幾盞？`;answer=len/gap-len/newgap;wrong=[answer+1,answer-1,len/newgap+2,len/gap];explain=`原來 ${len/gap+1} 盞，改後 ${len/newgap+1} 盞；相差 ${answer} 盞。`;diagram={kind:'line',ends:2}}
 if(type===7){title='循環圖案';let sy=choose(r,[['●','▲','■'],['★','◆','●','▲'],['■','●','▲','◆','★']]);let m=int(r,12,20);stem=`依照圖示的循環規律，第 ${m} 個圖案是什麼？`;answer=sy[(m-1)%sy.length];wrong=['●','▲','■','★','◆'].filter(x=>x!==answer);explain=`每 ${sy.length} 個一組；${m} ÷ ${sy.length} 的餘數為 ${m%sy.length}，餘數 0 是最後一個，得到 ${answer}。`;diagram={kind:'pattern',symbols:[...sy,...sy]}}
 if(type===8){title='車廂座位';let m=int(r,5,20),row=Math.ceil(m/4),mod=m%4;stem=`座位按圖示每排四座，第 ${m} 號位於第幾排？靠窗還是靠走道？`;answer=`第 ${row} 排・${[1,2].includes(mod)?'靠窗':'靠走道'}`;wrong=[`第 ${row} 排・${[1,2].includes(mod)?'靠走道':'靠窗'}`,`第 ${row+1} 排・靠窗`,`第 ${row+1} 排・靠走道`];explain=`每4個一組，${m} ÷ 4，向上取整為第 ${row} 排；餘 1 或 2 靠窗，餘 3 或 0 靠走道。`;diagram={kind:'seats'}}
 if(type===9){title='相連正方形';stem=`用短棒排成一列連續相連的正方形（相鄰共用一邊），排 ${n} 個需幾根短棒？`;answer=3*n+1;wrong=[4*n,3*n,3*n+4,3*n-1];explain=`第一個4根，之後每增加一個補3根；4＋3×(${n}－1)＝${answer}。`;diagram={kind:'sticks'}}
 if(type===10){title='空心正方形';stem=`花片排成空心正方形，每邊有 ${n} 個花片（包含角落），總共要幾個？`;answer=4*(n-1);wrong=[4*n,4*n-2,n*n,4*n-8];explain=`四角各重複算一次；${n}×4－4＝${answer}。`;diagram={kind:'square'}}
 if(type===11){title='逆向空心三角形';stem=`用 ${3*(n-1)} 個花片圍成空心正三角形，每邊有幾個花片（含頂點）？`;answer=n;wrong=[n-1,n+1,n+2,n*3];explain=`三邊各扣掉一個共用頂點，總數＝(每邊－1)×3；${3*(n-1)} ÷ 3＋1＝${n}。`;diagram={kind:'triangle'}}
 if(type===12){title='逆推短棒';stem=`一列相連正方形用了 ${3*n+1} 根短棒（相鄰共用一邊），共有幾個正方形？`;answer=n;wrong=[n-1,n+1,n+2,n*2];explain=`先扣掉最左端的一根，再每3根組成一格；(${3*n+1}－1)÷3＝${n}。`;diagram={kind:'sticks'}}
 if(type===13){title='循環定位';let m=int(r,10,20);stem=`依圖案規律排列，哪個算式最適合判斷第 ${m} 個圖案的位置？`;answer=`${m} ÷ 4，觀察餘數`;wrong=[`${m} ÷ 3，觀察餘數`,`${m} × 4`,`${m} ＋ 4`];explain='每4個圖案是完整一組，用除法看餘數；整除代表組內最後一個。';diagram={kind:'pattern',symbols:['◆','●','■','▲','◆','●','■','▲']}}
 let opts=shuffled(r,[answer,...shuffled(r,[...new Set(wrong.filter(x=>x!==answer))]).slice(0,3)]);if(opts.length!==4)throw Error('bad choices');
 return {id:crypto.randomUUID(),unit,title,stem,options:opts.map(String),correct:opts.indexOf(answer),explain,diagram};
}

const SKILLS=[{name:'咒力打擊',need:0,damage:45},{name:'術式順轉・蒼',need:2,damage:75},{name:'術式反轉・赫',need:4,damage:110},{name:'虛式・茈',need:7,damage:155},{name:'領域展開・無量空處',need:10,damage:215}];
const YUTA_SKILLS=[{name:'咒力斬擊',need:0,damage:85,icon:'乙'},{name:'里香・完全顯現',need:0,damage:220,icon:'里'}];
const YUJI_SKILLS=[{name:'逕庭拳',need:0,damage:95,icon:'拳'},{name:'靈魂打擊',need:0,damage:150,icon:'魂'},{name:'神秘農家樂・領域展開',need:0,damage:240,icon:'域'}];
const YUTA_GOJO_SKILLS=[{...YUTA_SKILLS[0],kind:'slash'},...SKILLS.slice(1).map((s,i)=>({...s,icon:['蒼','赫','茈','域'][i],need:0,kind:['blue','red','purple','domain'][i]}))];
const skillSet=p=>p?.avatar==='yutajo'?YUTA_GOJO_SKILLS:p?.avatar==='yuta'?YUTA_SKILLS:p?.avatar==='yuji'?YUJI_SKILLS:SKILLS;
function rankFor(p){const rate=p.total?p.correct/p.total:0;if(!p.total)return '見習咒術師';if(p.correct>=20&&rate>=.9)return '特級咒術師';if(p.correct>=15&&rate>=.8)return '一級咒術師';if(p.correct>=10&&rate>=.7)return '準一級咒術師';if(p.correct>=6&&rate>=.6)return '二級咒術師';if(p.correct>=3)return '三級咒術師';return '四級咒術師'}
const skillFor=p=>skillSet(p).filter(x=>x.need<=p.correct).at(-1);
// A question belongs to one scene. The final listed skill is its automatic move.
// Actor names, portraits and captions live in the reader, not in the save file.
const encounters = (() => {
  const move = (name, kind, icon, damage) => ({name, kind, icon, damage, need: 0});
  const reply = (name, kind) => ({name, kind});
  const scene = (hero, foe, skills, ...counters) => ({hero, foe, skills, counters});
  const jab = move('咒力打擊', 'melee', '拳', 45);
  const blue = move('術式順轉・蒼', 'blue', '蒼', 75);
  const red = move('術式反轉・赫', 'red', '赫', 110);
  const echo = move('逕庭拳', 'echo', '拳', 95);
  const strike = move('咒力直拳', 'melee', '擊', 110);
  return [
    scene('gojo', 'root', [jab, blue],
      reply('咒根纏縛', 'enemyRoot'), reply('樹刺突起', 'enemySpikes')),
    scene('gojo', 'lock', [blue, move('領域展開・無量空處', 'domain', '域', 135)],
      reply('獄門疆・封印', 'enemySeal')),
    scene('yuji', 'masks', [strike, echo],
      reply('改造人・圍攻', 'enemy'), reply('重組突襲', 'enemySpikes')),

    scene('yuji', 'yuta', [echo, strike],
      reply('乙骨・拔刀', 'enemySlash'), reply('乙骨・追擊', 'enemy')),
    scene('yuji', 'court', [move('近身格鬥', 'melee', '拳', 120)],
      reply('日車・沒收', 'enemyScales'), reply('日車・重槌', 'enemy')),
    scene('yuta', 'swarm', [move('咒力斬擊', 'slash', '斬', 140), move('里香・護衛', 'rika', '里', 170)],
      reply('蟲群合圍', 'enemyMoth'), reply('蟲刃突刺', 'enemySlash')),

    scene('yuji', 'sukuna', [strike, move('逕庭拳', 'echo', '拳', 160)],
      reply('宿儺・解', 'enemySlash'), reply('宿儺・反擊', 'enemy')),
    scene('yuji', 'web', [echo, move('踏地突進', 'melee', '擊', 165)],
      reply('宿儺・蜘蛛之絲', 'enemySpikes'), reply('宿儺・連續斬擊', 'enemySlash')),
    scene('sukuna', 'sphere', [move('適應・破球', 'slash', '破', 180)],
      reply('萬・真球', 'enemyWake'), reply('萬・液態金屬', 'enemySpikes')),

    scene('light', 'back', [move('淨光', 'blue', '光', 175), move('術式消滅', 'ladder', '梯', 210)],
      reply('獄門疆・封鎖', 'enemySeal')),
    scene('gojo', 'deep', [blue, red, move('虛式・茈', 'purple', '茈', 215)],
      reply('深海震盪', 'enemyWake'), reply('海溝咒縛', 'enemySeal')),
    scene('yuji', 'gojo', [move('並肩送行', 'salute', '送', 215)],
      reply('節奏錯開', 'enemyWait'))
  ];
})();

// Runs are isolated from classrooms. Only the caller decides where to keep a save.
// Reuse the live question generator, skill table and grading rules.
function createPractice(mode = 'mix', campaign = false) {
  const target = 12, reviveLimit = 7, seat = 1;
  const gates = [3, 6, 9].map(hits => ({hits, rebirths: 0}));
  let game = 0, phase, student, question, last, lastHit, mistakes, units;
  function lead(i,actor){
    const hero=encounters[i].hero;
    if(hero==='gojo' && actor.gojoDown>=4)return actor.yutaDown>=2?'yutajo':'yuta';
    return hero==='yuta' && actor.yutaDown>=2?'yutajo':hero;
  }
  function loadout(i,avatar){
    if(avatar===encounters[i].hero)return encounters[i].skills;
    return avatar==='yutajo'?YUTA_GOJO_SKILLS:[{...YUTA_SKILLS[0],kind:'slash'},{...YUTA_SKILLS[1],kind:'rika'}];
  }
  const stage = () => 1 + gates.filter(g => student.correct >= g.hits).length;
  const visible = ({correct, explain, ...publicFields}) => publicFields;
  // A miss keeps the current lesson. Chapter changes use hits, not attempts.
  const lesson = (correct, range = mode) =>
    !campaign ? range : correct < 3 ? '8-1' : correct < 6 ? '8-2' : 'mix';
  const cursor = correct => Math.min(correct, target - 1);
  // Resolve a turn against the scene that owned its question. Replays keep this
  // identity even when the newly unlocked question belongs to another chapter.
  function routeTurn(index, yes, bonus, misses, skill) {
    const {hero, counters} = encounters[index];
    const counter = yes ? null : counters[misses % counters.length];
    const black = bonus && hero === 'yuji' && skill.kind !== 'salute';
    return {encounter:index, kind:counter?.kind ?? (black ? 'black' : skill.kind),
      counter:counter?.name ?? null, usedSkill:skill.name, black, bonus, unlock:null};
  }
  function hitFor(result, avatar) {
    const {yes, black, damage, usedSkill, counter, bonus, kind, encounter} = result;
    return {seat, yes:Number(yes), black:Number(black), damage, skill:yes ? usedSkill : counter,
      avatar, ...(campaign ? {bonus:Number(bonus), kind, encounter} : {})};
  }

  function start(nextMode) {
    if (campaign) nextMode = 'mix';
    if (!['mix', '8-1', '8-2'].includes(nextMode)) throw Error('請選擇練習範圍');
    question = makeQuestion(1, lesson(0, nextMode));
    mode = nextMode;
    game++;
    phase = 'active';
    student = {seat, hp: 100, correct: 0, total: 0, damage: 0, streak: 0, rebirth: 0,
      ...(campaign?{gojoDown:0,yutaDown:0}:{}), avatar: campaign ? encounters[0].hero : 'gojo'};
    last = lastHit = null;
    units = new Map();
    mistakes = [];
  }

  function save() {
    if (!campaign || phase !== 'active') throw Error('只能儲存進行中的劇情戰役');
    return structuredClone({version: 1, route: 1, student, question, last, lastHit, phase, mode,
      units: [...units.values()], mistakes, game});
  }

  function resume(data) {
    // Validate an independent copy first. An unreadable checkpoint must leave
    // this instance available for a fresh start.
    const d = structuredClone(data);
    const check = ok => { if (!ok) throw Error('劇情存檔無法讀取，請重新開始戰役'); };
    const int = (n, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
    const text = s => typeof s === 'string' && s.length > 0 && s.length < 512 && !/[<>]/.test(s);
    const labels = ['8-1 間隔問題', '8-2 數形規則'];
    function validQuestion(q) {
      const diagram = q?.diagram;
      return text(q?.id) && text(q.title) && text(q.stem) && labels.includes(q.unit) &&
        Array.isArray(q.options) && q.options.length === 4 && q.options.every(text) && new Set(q.options).size === 4 &&
        ['line','circle','pattern','seats','sticks','square','triangle'].includes(diagram?.kind) &&
        (diagram.kind !== 'line' || int(diagram.ends, 0, 2)) &&
        (diagram.kind !== 'pattern' || (Array.isArray(diagram.symbols) && [6,8,10].includes(diagram.symbols.length) &&
          diagram.symbols.every(symbol => ['●','▲','■','★','◆'].includes(symbol))));
    }
    function validReview(review) {
      return validQuestion(review?.q) && int(review.choice, 0, 3) && text(review.explain) &&
        review.q.options.includes(review.answer);
    }
    check(campaign && d?.version === 1 && d.phase === 'active' && d.mode === 'mix' && int(d.game, 1));
    const s = d.student;
    check(s?.seat === seat && int(s.hp, 0, 100) && int(s.correct, 0, target-1) && int(s.total, s.correct) &&
      int(s.damage) && int(s.streak, 0, s.correct) && int(s.rebirth, 0, reviveLimit));
    const misses = s.total - s.correct;
    check(s.rebirth <= misses && (s.correct > 0) === (s.damage > 0) &&
      (misses > 0 || (s.hp === 100 && s.streak === s.correct)));
    const legacy = d.route === undefined;
    if (legacy) {
      check(s.rebirth === 5 ? s.avatar === 'yuji'
        : s.avatar === 'gojo' || (s.rebirth === 4 && s.avatar === 'yuta'));
    } else{
      check(d.route===1);
      check(int(s.gojoDown??0,0,4)&&int(s.yutaDown??0,0,2)&&(s.gojoDown||0)+(s.yutaDown||0)<=s.rebirth);
      check(s.avatar===lead(s.correct,s));
    }
    if(legacy)s.gojoDown=s.yutaDown=0;
    s.gojoDown??=0;s.yutaDown??=0;
    const q = d.question;
    check(validQuestion(q) && int(q.correct, 0, 3) && text(q.explain));
    const expected = lesson(s.correct);
    check(q.unit === (expected === 'mix' ? labels[s.total % 2] : labels[Number(expected === '8-2')]));
    check(Array.isArray(d.mistakes) && d.mistakes.length === misses &&
      d.mistakes.every(m => validReview(m) && m.q.options[m.choice] !== m.answer));
    check(Array.isArray(d.units) && d.units.length <= labels.length);
    const restored = new Map();
    let attempts = 0, hits = 0;
    for (const u of d.units) {
      check(labels.includes(u?.unit) && !restored.has(u.unit) && int(u.total,1) && int(u.correct,0,u.total));
      check(d.mistakes.filter(m => m.q.unit === u.unit).length === u.total-u.correct);
      attempts += u.total;
      hits += u.correct;
      restored.set(u.unit, u);
    }
    check(attempts === s.total && hits === s.correct);
    // The first two chapters must have been cleared in order before mixed practice.
    check((restored.get(labels[0])?.correct || 0) >= Math.min(hits, 3) &&
      (restored.get(labels[1])?.correct || 0) >= Math.min(Math.max(0, hits-3), 3));
    const l = d.last, h = d.lastHit;
    if (!s.total) check(l === null && h === null);
    else {
      check(validReview(l) && l.number === s.total && l.q.id !== q.id && l.stem === l.q.stem &&
        l.chosen === l.q.options[l.choice] && l.yes === (l.chosen === l.answer) &&
        typeof l.black === 'boolean' && int(l.lost,0,100) && int(l.damage) && text(l.usedSkill) &&
        (l.unlock === null || text(l.unlock)));
      check(l.yes ? s.streak > 0 && s.hp > 0 && l.damage > 0 && l.lost === 0 :
        s.streak === 0 && l.damage === 0 && l.lost > 0);
      check(l.yes ? l.counter === null : d.mistakes.at(-1)?.q.id === l.q.id);
      const index = s.correct - Number(l.yes), encounter = encounters[index];
      const bonus = l.yes && s.streak % 3 === 0;
      const lastPilot=legacy?encounter.hero:h?.avatar;
      const skill = loadout(index,lastPilot).find(k => k.name === l.usedSkill);
      if (legacy) {
        // v8 used the free-practice avatar table. Keep the earned score,
        // answer, streak and question, and migrate only the replay metadata.
        check(h?.seat === seat && h.yes === Number(l.yes) && h.black === Number(l.black) &&
          h.damage === l.damage && ['gojo','yuta','yuji'].includes(h.avatar) &&
          h.skill === (l.yes ? l.usedSkill : l.counter) && l.black === bonus);
        check(skillSet(h).some(k => k.name === l.usedSkill && k.need <= s.correct));
        if (!l.yes) check([counterName(1+Math.floor(index/3),misses-1),oldCounter(1+Math.floor(index/3),misses-1)].includes(l.counter));
        Object.assign(l, routeTurn(index, l.yes, bonus, misses-1, skill ?? encounter.skills.at(-1)));
        d.lastHit = hitFor(l, encounter.hero);
      } else {
        const current=lead(index,s);
        const retired=!l.yes&&s.hp===100&&((lastPilot==='gojo'&&s.gojoDown===4&&encounter.hero==='gojo')||(lastPilot==='yuta'&&s.yutaDown===2&&current==='yutajo'));
        check(skill&&(lastPilot===current||retired));
        const turn = routeTurn(index, l.yes, bonus, misses-1, skill);
        check(Object.entries(turn).every(([key, value]) => l[key] === value));
        check(Object.entries(hitFor(l, lastPilot)).every(([key, value]) => h?.[key] === value));
      }
    }
    s.avatar = lead(s.correct,s);
    ({student, question, last, lastHit, phase, mode, mistakes, game} = d);
    units = restored;
  }

  function snapshot() {
    const {total, correct, damage, rebirth, hp} = student;
    const encounter = cursor(correct);
    const skills = campaign ? loadout(encounter,student.avatar) : skillSet(student);
    const player = {...student, rank: rankFor(student), skill: campaign ? skills.at(-1).name : skillFor(student).name,
      accuracy: total ? Math.round(100 * correct / total) : 0, online: true, answered: false};
    // Callers can retain and compare previous snapshots even after the next answer.
    return structuredClone({
      role: 'student', mode, phase, game, won: correct >= target, target, ...(campaign ? {encounter} : {}),
      round: total, hits: correct, stage: stage(), gates, gateMode: 'any',
      reviveLimit, finalRecovery: true, rebirths: rebirth, lastHit,
      deadline: 0, serverTime: Date.now(), log: [], count: 1, online: 1,
      alive: Number(hp > 0), capacity: 1, answered: total, totalDamage: damage,
      players: [player], you: {...player, number: total + 1, last}, skills,
      question: phase === 'active' ? visible(question) : null,
      unitStats: [...units.values()].sort((a, b) => a.unit.localeCompare(b.unit)), mistakes
    });
  }

  function answer(data) {
    if (phase !== 'active' || student.hp <= 0) throw Error('目前無法作答，請先轉生或重新練習');
    if (data.question !== question.id) throw Error('答案已處理，請等待下一題');
    const choice = data.option;
    if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) throw Error('請選答案');
    const q = visible(question), yes = choice === question.correct;
    const correct = student.correct + Number(yes), streak = yes ? student.streak + 1 : 0;
    const bonus = yes && streak % 3 === 0;
    // The automatic move can use a skill unlocked on this hit. Manual moves
    // must already have been available when the question was shown.
    const skills = campaign ? loadout(student.correct,student.avatar) : skillSet(student);
    const selected = Number.isInteger(data.skill) ? skills[data.skill] : null;
    const best = campaign ? skills.at(-1) : skillFor({correct, avatar: student.avatar});
    const skill = selected && selected.need <= student.correct ? selected : best;
    const damage = yes ? Math.round((skill.damage + Math.min(30, streak * 3)) * (bonus ? 1.75 : 1)) : 0;
    const lost = yes ? 0 : Math.min(student.hp, 18 + stage() * 6);
    const number = student.total + 1;
    const next = correct < target ? makeQuestion(number + 1, lesson(correct)) : null;
    const review = {q, choice, answer: q.options[question.correct], explain: question.explain};
    if (!yes) mistakes.push(review);
    const priorMisses = student.total - student.correct;
    const turn = campaign ? routeTurn(student.correct, yes, bonus, priorMisses, skill) :
      {black:bonus, counter:yes ? null : counterName(stage(), priorMisses), usedSkill:skill.name,
        unlock:yes && student.avatar === 'gojo' && best.need === correct ? best.name : null};
    last = {...review, ...turn, number, yes, damage, lost, stem:q.stem, chosen:q.options[choice]};
    lastHit = hitFor(last, student.avatar);
    if (!units.has(q.unit)) units.set(q.unit, {unit: q.unit, total: 0, correct: 0});
    const unit = units.get(q.unit);
    unit.total++;
    unit.correct += Number(yes);
    student = {...student, total: number, correct, streak, hp: student.hp - lost, damage: student.damage + damage};
    if (campaign) student.avatar = lead(cursor(correct),student);
    question = next;
    if (!question) phase = 'end';
  }

  function revive(avatar) {
    if (phase !== 'active' || student.hp > 0) throw Error('目前無法轉生');
    const next = student.rebirth + 1;
    if (!campaign) {
      student.avatar=next>=7?'yuji':next>=6?'yutajo':next>=4?'yuta':'gojo';
    } else {
      if(student.avatar==='gojo')student.gojoDown++;
      if(student.avatar==='yuta')student.yutaDown++;
      student.avatar=lead(cursor(student.correct),student);
    }
    student.rebirth = Math.min(reviveLimit, next);
    student.streak = 0;
    student.hp = 100;
  }

  return function handlePractice(action, data = {}) {
    if (action === 'join' || action === 'resume') {
      if (game) throw Error('已加入這場練習');
      if (action === 'resume') resume(data);
      else start(mode);
      return {code: 'SOLO', token: 'practice', seat, state: snapshot()};
    }
    if (!game) throw Error('請先開始練習');
    switch (action) {
      case 'save': return save();
      case 'answer': answer(data); break;
      case 'rebirth': revive(data.avatar); break;
      case 'close':
        if (phase !== 'active') throw Error('練習已結算');
        phase = 'end';
        break;
      case 'restart':
        if (phase !== 'end') throw Error('結算後才能重啟');
        start(data.mode ?? mode);
        break;
      case 'state': break;
      default: throw Error('無此操作');
    }
    return {state: snapshot()};
  };
}

// Each diagram owns its controls. Only the public question data is needed.
function renderMath(container, q, solved = false) {
  const { title, stem, diagram } = q || {};
  const numbers = (String(stem).match(/\d+/g) || []).map(Number);
  const [a, b, c, d] = numbers;
  const blue = '#65d9ff', gold = '#ffd074', white = '#f4f8ff';
  const faint = '#435675', soft = '#b4c7e2', ink = '#0a101f';
  const round = n => Math.round(n * 100) / 100;
  const list = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
  const stagger = (i, n) => Math.round(760 * i / Math.max(n, 1));
  const pop = (content, ms = 0) => `<g class="mv-pop" style="--delay:${ms}ms">${content}</g>`;
  const text = (x, y, label, fill = white, size = 16, anchor = 'middle') =>
    `<text x="${round(x)}" y="${round(y)}" fill="${fill}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
  const path = (shape, stroke, width = 2, delay = null) =>
    `<path d="${shape}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"` +
    (delay === null ? '' : ` pathLength="1" class="mv-draw" style="--delay:${delay}ms"`) + '/>';
  const line = (x1, y1, x2, y2, color, weight, ms) =>
    path(`M${round(x1)} ${round(y1)}L${round(x2)} ${round(y2)}`, color, weight, ms);
  const disk = (x, y, r, color) => `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${color}"/>`;
  const frame = (x, y, w, h, stroke, fill = 'none') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}"/>`;
  const cross = (x, y, color) => line(x - 3, y - 3, x + 3, y + 3, color, 2) +
    line(x - 3, y + 3, x + 3, y - 3, color, 2);
  const point = (x, y, r, color) => disk(x, y, r + 1.5, ink) + disk(x, y, r, color);
  const pair = (upper, lower) => text(136, 38, upper, soft, 16, 'start') + text(136, 67, lower, gold, 18, 'start');
  const valid = n => Number.isInteger(n) && n >= 1 && n <= 40;
  const result = value => solved ? value : '？';

  // Keep each caption, the highlighted geometry and its arithmetic in one step.
  let steps, picture, description;
  if (!diagram || !numbers.length || numbers.some(n => !n || n > 1000)) {
    container.replaceChildren();
    return;
  }
  if (['端點判斷', '反推間隔', '反推總長'].includes(title)) {
    const ends = diagram.ends, countLights = title === '端點判斷', getGap = title === '反推間隔';
    const count = countLights ? a / b : (getGap ? b : a) - ends + 1;
    if (![0, 1, 2].includes(ends) || !valid(count) || !b) return container.replaceChildren();
    const endNote = ['兩端都不放', '只有一端放', '兩端都放'][ends];
    const op = ['－ 1', '', '＋ 1'][ends], inverse = ['＋ 1', '', '－ 1'][ends];
    const noun = countLights ? '燈' : getGap ? '珠子' : '石柱';
    const objects = count + ends - 1;
    const known = countLights ? `全長 ${a} 公尺，每段 ${b} 公尺` :
      getGap ? `緞帶長 ${a} 公分，共 ${b} 顆珠子` : `共 ${a} 個石柱，每段 ${b} 公尺`;
    const equation = countLights ? `${count} ${op} ＝ ${result(objects)} 盞燈` :
      getGap ? `${a} ÷ ${count} ＝ ${result(a / count)} 公分` :
        `${count} × ${b} ＝ ${result(count * b)} 公尺`;
    const endRule = countLights ? `燈數 ＝ 間隔數 ${op}` : `間隔數 ＝ ${noun}數 ${inverse}`;
    const formula = countLights ? `${a} ÷ ${b} ${op} ＝ ？ 盞燈` : equation;
    description = `${known}，${endNote}，叉號表示此處不放${noun}。`;
    steps = [
      [countLights ? '分段' : '看圖', countLights ? '總長除以每段長，先求間隔數。' : '兩個相鄰物件之間有一段間隔。'],
      ['端點', ['兩端都空著，間隔比物件多一個。', '只放一端，間隔數和物件數相同。', '兩端都放，物件比間隔多一個。'][ends]],
      [countLights ? '燈數' : getGap ? '段長' : '全長', countLights ? '算出間隔數後，再依端點調整。' :
        getGap ? '把緞帶總長平均分給所有間隔。' : '每個間隔一樣長，乘上間隔數。']
    ];
    picture = step => {
      const x = i => 16 + 328 * i / count, r = Math.min(5.7, 123 / count);
      const top = step === 0 ? known : step === 1 ? endNote : countLights ?
        `${a} ÷ ${b} ＝ ${result(count)} 個間隔` : `${objects} ${inverse} ＝ ${count} 個間隔`;
      const bottom = [endNote, endRule, solved ? equation : formula][step];
      return text(180, 21, top, white) + line(16, 48, 344, 48, faint, 2) +
        list(count, i => line(x(i), 48, x(i + 1), 48, i % 2 ? '#3684bf' : blue, 4, stagger(i, count))) +
        list(count + 1, i => {
          const end = !i || i === count;
          const present = !end || ends === 2 || (ends === 1 && i === count);
          const delay = step === 1 && end ? 500 : stagger(i, count) + 70;
          const color = end ? gold : step === 1 ? soft : white;
          return pop((step === 1 && end ? disk(x(i), 48, 10, '#78542b') : '') +
            (present ? point(x(i), 48, r, color) : disk(x(i), 48, r + 1.7, ink) + cross(x(i), 48, gold)), delay);
        }) + text(180, 83, bottom, gold, 17);
    };
  } else if (title === '封閉路徑' || title === '圓周間隔長') {
    const flags = title === '封閉路徑', count = flags ? a / b : b, object = flags ? '旗子' : '路標';
    if (!valid(count)) return container.replaceChildren();
    const quantity = flags ? `每段 ${b} 公尺` : `共有 ${b} 個路標`;
    description = `周長 ${a} 公尺，${quantity}。金色起點和終點重合。`;
    steps = [
      ['繞圈', '從金色起點出發，順時針走一圈。'],
      ['接合', '最後一段回到起點，不再多放一個。'],
      [flags ? '旗數' : '段長', flags ? '一段配一面旗，周長除以段長。' : '一段配一個路標，周長除以段數。']
    ];
    picture = step => {
      const xy = i => [round(62 + 37 * Math.sin(2 * Math.PI * i / count)),
        round(48 - 37 * Math.cos(2 * Math.PI * i / count))];
      const ring = list(count, i => path(`M${xy(i)}A37 37 0 0 1 ${xy(i + 1)}`,
        step === 1 && i === count - 1 ? gold : blue, 3, stagger(i, count))) +
        list(count, i => pop(point(...xy(i), Math.min(4, 71 / count), i ? white : gold), stagger(i, count))) +
        pop(path('M57 5L67 11L57 17', gold, 2.5), 790) + text(62, 54, '一圈', soft, 15);
      return ring + [
        pair(`周長 ${a} 公尺`, quantity),
        pair('首尾是同一點', `${object}數 ＝ 間隔數`),
        pair(flags ? '周長 ÷ 每段長' : '周長 ÷ 路標數', `${a} ÷ ${b} ＝ ${result(a / b)} ${flags ? '面' : '公尺'}`)
      ][step];
    };
  } else if (title === '指定位置距離') {
    if (!valid(a) || !b || !c || !d || c >= d || d > a) return container.replaceChildren();
    description = `一共 ${a} 盞燈，金色區段從第 ${c} 盞到第 ${d} 盞。`;
    steps = [
      ['定位', '找到起點和終點，只看兩者之間。'],
      ['數段', '起點還沒走出距離，從第一段開始數。'],
      ['距離', '間隔數乘上每個間隔的長度。']
    ];
    picture = step => {
      const x = i => 13 + 334 * (i - 1) / (a - 1);
      const label = [`相鄰兩盞相距 ${b} 公尺`, `${d} － ${c} ＝ ${d - c} 個間隔`,
        `${d - c} × ${b} ＝ ${result((d - c) * b)} 公尺`][step];
      return line(13, 48, 347, 48, faint, 2) +
        list(d - c, i => line(x(c + i), 48, x(c + i + 1), 48, gold, 5, stagger(i, d - c))) +
        list(a, i => point(x(i + 1), 48, 4.5, [c, d].includes(i + 1) ? gold : i + 1 < c || i + 1 > d ? faint : white)) +
        [c, d].map(i => text(Math.max(34, Math.min(326, x(i))), 20, `第 ${i} 盞`, gold, 14) +
          line(x(i), 26, x(i), 37, gold, 1.5)).join('') + text(180, 82, label, blue, 18);
    };
  } else if (title === '間距調整') {
    const before = a / b, after = a / c;
    if (!valid(before) || !valid(after) || before !== 2 * after) return container.replaceChildren();
    description = `兩條線一樣長，金色叉號是間距加倍後拿掉的燈。`;
    steps = [
      ['對齊', '起點和終點都有燈，兩排左右對齊。'],
      ['配對', '間距加倍，每兩段合成一段。'],
      ['相減', '原本的燈數減去留下的燈數。']
    ];
    picture = step => {
      const x = i => 82 + 260 * i / before;
      return text(8, 24, `每 ${b} 公尺`, soft, 14, 'start') + text(8, 57, `每 ${c} 公尺`, soft, 14, 'start') +
        line(82, 19, 342, 19, faint, 2) + line(82, 52, 342, 52, faint, 2) +
        list(before + 1, i => {
          const keep = i % 2 === 0;
          return (keep && step ? line(x(i), 22, x(i), 50, '#317593', 1.5, stagger(i, before)) : '') +
            point(x(i), 19, 4.25, keep || !step ? blue : gold) +
            pop(keep ? point(x(i), 52, 4.25, blue) : step ? cross(x(i), 52, gold) : '', stagger(i, before));
        }) + text(180, 86, [`全長 ${a} 公尺，兩端都有燈`, '金色叉號是移走的燈',
          `${before + 1} － ${after + 1} ＝ ${result(before - after)} 盞`][step], gold, 16);
    };
  } else if (title === '循環圖案' || title === '循環定位') {
    const symbols = diagram.symbols || [], size = symbols.length / 2;
    const palette = { '●': '#65d9ff', '▲': '#ffd074', '■': '#a79bff', '★': '#ff91aa', '◆': '#7de8c6' };
    if (![3, 4, 5].includes(size) || !Array.isArray(symbols) ||
        !symbols.every((s, i) => typeof s === 'string' && Object.hasOwn(palette, s) && s === symbols[i % size])) {
      return container.replaceChildren();
    }
    const remainder = a % size, position = remainder || size, locate = title === '循環定位';
    const shape = (symbol, x, y) => {
      const points = { '▲': '0,-12 12,10 -12,10', '■': '-10,-10 10,-10 10,10 -10,10',
        '★': '0,-13 3.5,-4 13,-4 5.5,2.5 8,12 0,6.5 -8,12 -5.5,2.5 -13,-4 -3.5,-4',
        '◆': '0,-13 12,0 0,13 -12,0' };
      return symbol === '●' ? disk(x, y, 10.5, palette[symbol]) :
        `<polygon points="${points[symbol]}" transform="translate(${x} ${y})" fill="${palette[symbol]}"/>`;
    };
    description = `依序為 ${symbols.join('、')}，求第 ${a} 個的位置。`;
    steps = [
      ['觀察', '從第一個圖案開始，找出重複的片段。'],
      ['分組', '數一數，一組裡有幾個圖案？'],
      ['定位', locate ? '分成完整的組後，再看剩下幾個。' : '餘數是組內位置，餘數為零就取末位。']
    ];
    picture = step => {
      const dx = Math.floor(144 / size);
      const equation = locate ? `${a} ÷ ${size}，觀察餘數` : `${a} ÷ ${size} ＝ ${Math.floor(a / size)} 餘 ${remainder} → ${symbols[position - 1]}`;
      return [0, 1].map(g => {
        const groupX = 96 + g * 168;
        return (step ? pop(frame(groupX - 79, 6, 158, 54, g ? '#5686a8' : blue, '#162c40'), g * 220) : '') +
          list(size, i => {
            const index = g * size + i;
            const x = groupX + (i - (size - 1) / 2) * dx;
            const active = step === 2 && solved && !locate && i === position - 1;
            return pop((active ? frame(x - 13, 9, 26, 48, gold, '#563f25') : '') +
              shape(symbols[index], x, 25) + text(x, 53, step ? i + 1 : index + 1, active ? gold : white, 14),
              stagger(index, symbols.length));
          });
      }).join('') + text(180, 85, [`第 ${a} 個圖案`, '兩組圖案的順序相同',
        solved ? equation : locate ? `第 ${a} 個 → 用什麼算式？` : `${a} ÷ ${size}，餘數是多少？`][step], gold, 17);
    };
  } else if (title === '車廂座位') {
    const row = Math.ceil(a / 4), pos = (a - 1) % 4 + 1, seatType = pos <= 2 ? '靠窗' : '靠走道';
    description = '每排從左至右是第 1、3、4、2 個座位。外側靠窗，中央兩座靠走道。';
    steps = [
      ['座位', '外側靠窗，內側靠走道。'],
      ['換排', '下一排同位置加 4，餘 1 或 2 靠窗。'],
      ['定位', solved ? a % 4 ? '還有餘數，排數是商加 1。' : '剛好整除，商就是排數，末座靠走道。' :
        '除以 4，有餘數時排數是商加 1。']
    ];
    picture = step => {
      const complete = solved && step === 2;
      const offset = (row - 1) * 4;
      return text(54, 16, '窗', gold, 14) + text(123, 16, '走道', blue, 14) + text(192, 16, '窗', gold, 14) +
        [0, 1].map(j => {
          const y = 22 + j * 38;
          return text(16, y + 19, j ? complete ? row : '2' : '1', soft, 16) +
            [1, 3, 4, 2].map((seat, ix) => {
              const x = [54, 89, 157, 192][ix], color = seat <= 2 ? gold : blue;
              const active = complete && j && seat === pos;
              const label = !j ? seat : complete ? seat + offset : step ? '+4' : '？';
              return pop(frame(x - 15, y, 30, 28, color, active ? color : '#17283e') +
                text(x, y + 20, label, active ? ink : white, 16), 110 * (seat - 1) + j * 380);
            }).join('');
        }).join('') + line(123, 24, 123, 87, faint, 1.5) +
        text(281, 25, `第 ${a} 號`, white, 18) +
        text(281, 53, ['每排 4 座', '同位置加 4', complete ? `${a} ÷ 4 ＝ ${Math.floor(a / 4)} 餘 ${a % 4}` : `${a} ÷ 4 餘？`][step], soft, 15) +
        text(281, 80, complete ? `第 ${row} 排・${seatType}` : '第幾排？', gold, 16);
    };
  } else if (title === '相連正方形' || title === '逆推短棒') {
    const inverse = title === '逆推短棒', count = inverse ? (a - 1) / 3 : a;
    if (!valid(count)) return container.replaceChildren();
    description = '上方放大前兩格，金色是最左邊的一根，下方是整列正方形。';
    steps = [
      ['起點', '先單獨看最左邊的金色短棒。'],
      ['接合', '左邊已經有一根，每格只補上、右、下。'],
      [inverse ? '格數' : '總數', inverse ? '扣掉最左邊的一根，其餘每三根一格。' : '每格三根，最後加回最左邊的一根。']
    ];
    picture = step => {
      const strip = (x, y, width, n, large) => {
        const thickness = large ? 4 : 2.6;
        return line(x, y, x, y + width, gold, thickness + 1, 0) +
          list(n, i => {
            const start = x + i * width;
            const color = !step || i % 2 === 0 ? blue : '#a79bff';
            return path(`M${round(start)} ${y}h${round(width)}v${round(width)}h-${round(width)}`,
              color, thickness, 80 + stagger(i, n));
          });
      };
      const size = Math.min(25, 324 / count);
      return strip(25, 10, 37, 2, true) + strip(180 - count * size / 2, 73 - size / 2, size, count, false) +
        text(230, 21, inverse ? `總共 ${a} 根短棒` : `共排 ${a} 個正方形`, white, 15) +
        text(230, 46, ['先看最左邊的 1 根', '每接一格 ＋ 3 根',
          inverse ? `(${a} － 1) ÷ 3 ＝ ${result(count)} 格` : `1 ＋ 3 × ${a} ＝ ${result(1 + 3 * a)} 根`][step], gold, 17);
    };
  } else if (title === '空心正方形' || title === '逆向空心三角形') {
    const triangle = title === '逆向空心三角形', sides = triangle ? 3 : 4;
    const edge = triangle ? a / 3 : a - 1;
    if (!valid(edge)) return container.replaceChildren();
    const vertices = triangle ? [[62, 7], [109, 88], [15, 88]] : [[22, 8], [102, 8], [102, 88], [22, 88]];
    description = `每個角和相鄰兩邊相接，${sides} 個角以金色標示。`;
    steps = [
      ['沿邊', '沿著外框順時針數，注意每個轉角。'],
      ['頂點', triangle ? '每邊只算起點，終點交給下一邊。' : '每個角都屬於兩條邊，會多算一次。'],
      [triangle ? '每邊' : '總數', triangle ? '三邊平分後，再加回該邊的終點。' : '四邊合計，扣掉重複算的四個角。']
    ];
    picture = step => {
      const radius = Math.min(4.1, 31 / edge);
      const figure = list(sides, i => {
        const [x, y] = vertices[i], [u, v] = vertices[(i + 1) % sides];
        return list(edge, j => {
          const color = !j ? gold : step === 1 && i ? faint : blue;
          return pop(disk(x + (u - x) * j / edge, y + (v - y) * j / edge,
            !j ? Math.min(5.6, radius * 1.4) : radius, color), stagger(i * edge + j, sides * edge));
        });
      });
      const rule = triangle ? `${a} ÷ 3 ＋ 1 ＝ ${result(edge + 1)} 個` : `${a} × 4 － 4 ＝ ${result(edge * 4)} 個`;
      return figure + [pair(triangle ? `總共 ${a} 個花片` : `每邊 ${a} 個花片`, `${sides} 條邊，${sides} 個角`),
        pair('轉角由兩邊共用', triangle ? '每邊先少算一個角' : '每個角只算一次'),
        pair(triangle ? '每邊都要包含兩端' : '扣除重複的角', rule)][step];
    };
  } else {
    container.replaceChildren();
    return;
  }

  container.innerHTML = `<div class="mathviz">
    <div class="mv-picture"></div>
    <div class="mv-caption" aria-live="polite" aria-atomic="true"></div>
    <div class="mv-controls" role="group" aria-label="圖解步驟">
      ${steps.map(([label], i) => `<button type="button" aria-label="第 ${i + 1} 步，${label}"><span>${i + 1}</span>${label}</button>`).join('')}
      <button type="button" class="mv-again" aria-label="重播這一步" title="重播這一步">
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 9A7 7 0 1 1 5 15M3 3V9H9" fill="none" stroke="currentColor" stroke-width="2"/></svg>重播
      </button>
    </div>
  </div>`;
  const buttons = [...container.querySelectorAll('.mv-controls button')];
  const canvas = container.querySelector('.mv-picture');
  const caption = container.querySelector('.mv-caption');
  let current = solved ? 2 : 0;
  function select(step) {
    current = step;
    buttons.slice(0, 3).forEach((button, i) => button.setAttribute('aria-pressed', String(i === step)));
    const image = picture(step);
    canvas.innerHTML = `<svg viewBox="0 0 360 96" role="img">${image}</svg>`;
    const svg = canvas.firstElementChild;
    svg.setAttribute('aria-label', description + ' ' + [...svg.querySelectorAll('text')].map(t => t.textContent).join('，'));
    caption.textContent = steps[step][1];
  }
  buttons.forEach((button, i) => { button.onclick = () => select(i === 3 ? current : i); });
  select(current);
}

let solo=null,showing=null,mistakes=[],lastRecorded='';
const modal=$('modal'),prefKey='yuli-display-v8';
let prefs={quality:'high',motion:matchMedia('(prefers-reduced-motion: reduce)').matches,autoStory:true,chapterAuto:false};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(prefKey)||'{}'))}catch{}
let reduce=prefs.motion;
function applyPrefs(){
 reduce=prefs.motion;document.body.classList.toggle('reduced',reduce);
 for(let key of ['motion','autoStory','chapterAuto'])$(key).checked=!!prefs[key];
 $('quality').value=prefs.quality;
}
applyPrefs();
// Browser-local campaign history. The live classroom and practice mode never call record().
function createChronicle() {
  const key = 'shinjuku-story-chronicle-v1';
  const rules = [
    ['spark', '咒力初醒', '在劇情模式首次答對。', 1, s => s.correct],
    ['flash', '黑閃一擊', '連續答對 3 題。', 3, s => s.bestStreak],
    ['chain', '連閃共鳴', '連續答對 6 題。', 6, s => s.bestStreak],
    ['rebound', '逆境反擊', '同一場中，答錯後重新連對 3 題。', 3, s => s.recovery],
    ['skills', '術式收藏家', '用 5 種不同的術式命中敵人。', 5, s => s.skills.length],
    ['finale', '終局對峙', '抵達第 4 章「五條悟解封」。', 4, s => s.highestStage],
    ['clear', '新宿守護者', '首次通關單人劇情。', 1, s => s.clears],
    ['perfect', '無傷凱旋', '一題都沒答錯就通關。', 1, s => s.perfect],
    ['intervals', '間隔達人', '在 8-1 間隔問題累計答對 10 題。', 10, s => s.intervals],
    ['patterns', '規律解碼師', '在 8-2 數形規則累計答對 10 題。', 10, s => s.patterns],
    ['veteran', '三戰三捷', '累計通關 3 次。', 3, s => s.clears],
    ['century', '百擊傳說', '在劇情模式累計答對 100 題。', 100, s => s.correct]
  ];
  const count = (v, cap = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(v) && v > 0 ? Math.min(v, cap) : 0;
  const date = v => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null;
  const avatar = name => ['gojo','yuta','yuji','sukuna','light','yutajo'].includes(name) ? name : 'gojo';
  const skillName = v => typeof v === 'string' && v.length > 0 && v.length <= 40;
  const blank = () => ({total:0, correct:0, streak:0, stage:0, intervals:0, patterns:0, ended:false});
  const recentLimit = 10;
  let persistent = false, storage, saved, raw;
  try {
    storage = localStorage;
    raw = storage.getItem(key);
    persistent = true;
  } catch { storage = null; }
  try { saved = JSON.parse(raw || '{}'); } catch { saved = null; }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  const attempts = count(saved.attempts);
  const correct = count(saved.correct, attempts);
  const db = {
    attempts, correct,
    bestStreak: count(saved.bestStreak, correct),
    highestStage: count(saved.highestStage, 4),
    bestAccuracy: count(saved.bestAccuracy, 100),
    clears: count(saved.clears, correct),
    perfect: count(saved.perfect, 1),
    recovery: count(saved.recovery, correct),
    intervals: count(saved.intervals, correct),
    patterns: count(saved.patterns, correct),
    skills: [...new Set((Array.isArray(saved.skills) ? saved.skills : []).filter(skillName))].slice(0, 5),
    recent: [], earned: {}, run: blank()
  };
  for (const [id] of rules) {
    const stamp = date(saved.earned?.[id]);
    if (stamp) db.earned[id] = stamp;
  }
  if (Array.isArray(saved.recent)) {
    for (const r of saved.recent.slice(0, recentLimit)) {
      const time = date(r?.time), total = count(r?.total);
      if (!time || !total) continue;
      const hits = count(r.correct, total);
      db.recent.push({time, correct:hits, total, stage:count(r.stage, 4), won:r.won === true,
        streak:count(r.streak, hits), avatar:avatar(r.avatar), rebirth:count(r.rebirth)});
    }
  }
  if (saved.run && typeof saved.run === 'object') {
    const r = saved.run, total = count(r.total, attempts), hits = count(r.correct, Math.min(correct, total));
    db.run = {total, correct:hits, streak:count(r.streak, hits), stage:count(r.stage, 4),
      intervals:count(r.intervals, hits), patterns:count(r.patterns, hits), ended:r.ended === true};
  }
  function save() {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(db));
      persistent = true;
    } catch { persistent = false; }
  }
  function badges() {
    return rules.map(([id,title,desc,goal,metric]) => ({
      id, title, desc, goal, progress: db.earned[id] ? goal : count(metric(db), goal)
    }));
  }
  function get() {
    const {bestStreak, correct, attempts, clears, bestAccuracy, highestStage} = db;
    return {bestStreak, correct, attempts, clears, bestAccuracy, highestStage, persistent,
      earned:{...db.earned}, badges:badges(), recent:db.recent.map(entry => ({...entry}))};
  }
  function completed() { return Object.keys(db.earned).length; }
  function resetRun() {
    db.run = blank();
    save();
  }
  function record(s) {
    const me = s?.you, run = db.run, final = s?.phase === 'end';
    if (!me || run.ended || (!final && s.phase !== 'active')) return [];
    const total = count(me.total), hits = count(me.correct);
    const added = total - run.total, gained = hits - run.correct;
    // A reload, rebirth or repeated frame may present the same answer. A manual
    // settlement may also arrive without a new answer and still deserves a row.
    if (!total || added < 0 || gained < 0 || gained > added || (!added && !final)) return [];
    const now = new Date().toISOString();
    if (added) {
      db.attempts += added;
      db.correct += gained;
      run.total = total;
      run.correct = hits;
      const streak = count(me.streak, hits);
      run.streak = Math.max(run.streak, streak);
      db.bestStreak = Math.max(db.bestStreak, streak);
      if (total > hits) db.recovery = Math.max(db.recovery, streak);
      const last = me.last;
      const landed = gained > 0 && !!last?.yes;
      if (landed && db.skills.length < 5 && skillName(last.usedSkill) && !db.skills.includes(last.usedSkill)) {
        db.skills.push(last.usedSkill);
      }
      // Cumulative unit counts also cover snapshots restored several answers later.
      for (const [code, field] of [['8-1', 'intervals'], ['8-2', 'patterns']]) {
        const unit = Array.isArray(s.unitStats) && s.unitStats.find(u => String(u.unit).startsWith(code));
        const delta = unit ? count(unit.correct - run[field], gained) :
          Number(landed && String(last.q?.unit).startsWith(code));
        run[field] += delta;
        db[field] += delta;
      }
    }
    run.stage = Math.max(run.stage, count(s.stage, 4));
    db.highestStage = Math.max(db.highestStage, run.stage);
    if (final) {
      run.ended = true;
      const won = !!s.won && hits > 0;
      if (won) {
        db.clears++;
        db.bestAccuracy = Math.max(db.bestAccuracy, Math.round(100 * hits / total));
        if (hits === total) db.perfect = 1;
      }
      db.recent.unshift({time:now, correct:hits, total, stage:run.stage, won,
        streak:run.streak, avatar:avatar(me.avatar), rebirth:count(me.rebirth)});
      db.recent.length = Math.min(db.recent.length, recentLimit);
    }
    const fresh = badges().filter(b => b.progress === b.goal && !db.earned[b.id]);
    for (const badge of fresh) db.earned[badge.id] = now;
    save();
    return fresh;
  }
  return {get, completed, record, resetRun};
}

// The archive is chronological. Combat on the answer screen is a separate skill drill.
const past=[
 {date:'10.31　澀谷車站',title:'澀谷事變',color:'#ff694d',unit:'8-1　間隔問題',lead:'五條悟被封進獄門疆。能解開封印的人，究竟在哪裡？',pages:[
 ['地下月台','萬聖夜，困在「帳」裡的人群呼喊五條悟的名字。為了不把一般人捲入戰鬥，他獨自走進地下車站。'],
 ['獄門疆','羂索以夏油傑的樣貌現身。五條腦中閃過與摯友相處的歲月，獄門疆的封印條件就在這一瞬間成立。'],
 ['留下的人','術師們趕去營救，羂索卻帶著獄門疆離開了澀谷。大批咒靈湧入東京，虎杖也失去了為他爭取緩刑的老師。'],
 ['伏黑的請求','虎杖為宿儺在澀谷造成的傷亡自責。伏黑找到了他，請他一起救出姊姊津美紀。兩人前往高專，尋找解封五條的方法。']]},
 {date:'11 月　東京第 1 結界',title:'死滅迴游',color:'#61e3ff',unit:'8-2　數形規則',lead:'天元交出獄門疆「裏」。虎杖與伏黑進入結界，尋找能消滅術式的「天使」。',pages:[
 ['兩個目標','羂索發動死滅迴游，津美紀也被迫成為泳者。伏黑想救姊姊，虎杖一行人還得想辦法把五條帶回來。'],
 ['獄門疆的另一面','天元保管著獄門疆「裏」，卻無法直接打開它。能消滅術式的泳者「天使」，成了他們解開封印的希望。'],
 ['一百分的用途','虎杖與伏黑進入東京第 1 結界時被分開。虎杖找上日車寬見，說服他用一百分新增規則，讓泳者可以轉讓點數。'],
 ['來栖華','天使與來栖華共用一具身體。眾人終於找到了她，天使卻提出條件，要先消滅名為「墮天」的泳者。虎杖體內的宿儺知道那是誰。']]},
 {date:'11 月　東京 → 仙台',title:'契闊與受肉',color:'#f36395',unit:'8-1 ＋ 8-2　混合',lead:'原以為津美紀就要獲救，一條意外的新規則卻讓伏黑發現了真相。',pages:[
 ['錯用的點數','眾人湊足點數，打算讓津美紀退出迴游。她卻用點數追加了能自由進出結界的規則。眼前的人，已經是受肉在她身上的「萬」。'],
 ['被遺忘的束縛','伏黑陷入動搖。宿儺趁機啟動與虎杖立下的束縛「契闊」，暫時取得身體的控制權。'],
 ['換了容器','宿儺把咒力集中在虎杖的一根手指上，迫使伏黑吞下。這次，虎杖站在宿儺對面，看到的卻是伏黑的臉。'],
 ['沉入陰影','為了壓制伏黑的抵抗，宿儺先完成「浴」，再用伏黑的十種影法術對付萬。津美紀的死亡讓伏黑的靈魂沉得更深。']]},
 {date:'11.19　獄門疆「裏」',title:'五條悟解封',color:'#a899ff',unit:'8-1 ＋ 8-2　綜合',lead:'獄門疆的正面被藏在深海。他們手裡，還有天元交付的另一面。',pages:[
 ['最後一把鑰匙','來栖華在宿儺襲擊後倖存。她與天使仍能動用消滅術式的力量，眾人決定從獄門疆「裏」解除封印。'],
 ['空無一人','天使發動術式，獄門疆「裏」消失，五條卻沒有出現在同伴面前。緊接著，地面傳來一陣劇烈震動。'],
 ['重返地面','羂索早把獄門疆的正面沉到日本海溝。重獲自由的五條從深海回來，直接找上羂索。擋在他面前的，是佔據伏黑身體的宿儺。'],
 ['約定之日','五條把決戰定在十二月二十四日。距離那一天還有一個多月，術師們各自投入準備。他們面對的難題，是如何擊敗宿儺，又把伏黑帶回來。']]}
];
const extraPages=[
 ['flash',1,'澀谷的調伏儀式','伏黑在澀谷身負重傷，召出八握劍異戒神將魔虛羅。宿儺介入儀式，察覺它能逐漸適應攻擊，趕在下一次適應前以火焰結束戰鬥。這次介入並沒有讓伏黑完成調伏。'],
 ['chain',2,'日車的判決','在日車的領域裡，虎杖承認了澀谷的罪。日車讀過證據，知道當時控制身體的是宿儺。虎杖為什麼要把責任全攬在自己身上？這個疑問改變了日車的選擇。'],
 ['rebound',2,'乙骨的約定','澀谷事變後，乙骨以立下束縛的方式接下處刑虎杖的任務。他在虎杖心跳停止的同時施展反轉術式，把人救回來，也履行了先前受五條所託、照顧後輩的約定。'],
 ['finale',4,'法陣轉動的理由','宿儺與萬交戰時，讓自己先承受攻擊，使魔虛羅的適應逐步完成。等到萬使出真球，這項能力已經能應付她的構築術式。'],
 ['clear',4,'十二月二十四日','一年前的同一天，百鬼夜行結束，五條與夏油訣別。如今五條再次選中這個日期。新宿決戰，將在同伴的送行後揭幕。'],
 ['perfect',4,'最初的一分鐘','澀谷車站裡，獄門疆要求目標在四公尺內停留一分鐘。關鍵在於，計時的標準是五條腦中的時間。重逢一瞬，回憶卻足夠漫長。這是從澀谷到新宿，改變所有人命運的一分鐘。']
];
const saga=createChronicle(),slot='shinjuku-before-v1';
let campaign=false,saveOk=true,justResumed=false,pendingChapter=0,storyPage=0,chapterShown=1,storyFromHome=false;
const getSlot=()=>{try{const d=JSON.parse(localStorage.getItem(slot));return d?.run?.version===1?d:null}catch{return null}};
function persistRun(){
 if(!campaign)return;
 try{
  if(state.phase==='active')localStorage.setItem(slot,JSON.stringify({run:solo('save'),feedback:!!showing,pendingChapter}));
  else localStorage.removeItem(slot);
  saveOk=true
 }catch{saveOk=false}
}
function soloMenu(drill=false){
 const saved=getSlot(),db=saga.get();
 $('drillOptions').open=drill;
 $('soloForm').classList.toggle('drilling',drill);
 $('resumeStory').hidden=!saved;
 $('resumeStory').textContent='繼續第 '+checkpointTitle(saved)+' →';
 $('newStory').textContent=saved?'從第 1 關重來':'開始第 1 關・花御 →';
 $('openAwards').textContent='成就 '+saga.completed()+'/12　・　特殊劇情 '+extrasUnlocked(db).length+'/6';
 $('saveNotice').textContent=db.persistent?'劇情進度與成就會自動存到這台裝置。':'目前無法儲存，關閉網頁後進度會消失。';
 openPanel('soloForm',drill?'自由修練':'單人修練')
}
function beginCampaign(resume){
 if(session||pending)return;
 const saved=getSlot();
 if(!resume&&saved&&!confirm('要從第一章重新開始嗎？目前的劇情存檔會被取代，已取得的成就會保留。'))return;
 const run=createPractice('mix',true);let joined;
 try{joined=resume?run('resume',saved.run):run('join')}catch{soloMenu();$('entryError').textContent='這份存檔無法載入。你可以重新開始，既有成就會保留。';return}
 if(!resume)saga.resetRun();
 campaign=true;solo=run;justResumed=resume;const s=joined.state;
 document.body.classList.add('campaign');
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 window.scrollTo(0,0);
 if(resume){
  lastStage=visualStage=s.stage;lastRebirth=s.you.rebirth;
  if(s.you.last){lastFeedback=s.game+':'+s.you.last.number;if((s.you.last.yes||!saved.feedback)&&s.you.hp>0)lastRecorded=lastFeedback}
  pendingChapter=0
 }
 saveSession(joined,'student');justResumed=false;
 if(resume&&saved.feedback&&s.you.last?.yes&&saved.pendingChapter===s.stage&&prefs.chapterAuto)showChapter(s.stage);
}
function extrasUnlocked(db){return extraPages.filter(([id,ch])=>db.earned[id]&&db.highestStage>=ch)}
const numbered=n=>String(n).padStart(2,'0');
const safeDate=d=>new Date(d).toLocaleDateString('zh-TW',{month:'numeric',day:'numeric'});
const signet=(i)=>{
 const glyph=[
 '<path d="M27 31 50 18 73 31 73 60 50 74 27 60Z M27 31 50 45 73 31M50 45V74M39 25 62 38V66M61 24 38 38V67M27 45 50 59 73 45"/>',
 '<circle cx="50" cy="48" r="27"/><ellipse cx="50" cy="48" rx="13" ry="27"/><path d="M23 48H77 M27 34 Q50 42 73 34 M27 62 Q50 54 73 62 M50 14 V82"/>',
 '<path d="M62 14 31 49H47L36 81 71 40H54Z M31 27 17 48 31 67 M69 27 83 48 69 67"/>',
 '<path d="M27 67 41 53M73 67 59 53M50 22V4M14 47H3M86 47H97M28 25 18 15M72 25 82 15 M24 47 A26 26 0 1 1 76 47 M12 76 Q50 25 88 76 M50 29 55 43 50 57 45 43Z"/>'
 ][i%4];
 return '<svg class="sigil" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true"><circle stroke-width="1" opacity=".6" stroke-dasharray="2 4" cx="50" cy="48" r="43"/>'+glyph+'</svg>'
};
function drawChapter(n,page=0){
 chapterShown=n;storyPage=page;const c=past[n-1],f=c.pages[page];
 $('archiveCard').style.setProperty('--ink',c.color);
 $('archiveCard').innerHTML=storyCardContent(n,page);
 for(const b of $('archiveCard').querySelectorAll('[data-still]'))b.onclick=()=>enlarge(b.dataset.still,c.title+'・第 '+(page+1)+' 格');
 $('archiveNav').innerHTML=past.map((v,i)=>'<button data-past="'+i+'" aria-pressed="'+(n===i+1)+'" '+(i>=state.stage?'disabled':'')+'>'+numbered(i+1)+'<span>'+v.title+'</span></button>').join('');
 $('pageForward').disabled=page===3;
 $('archiveExit').disabled=page===0;
 $('returnBattle').textContent=state.phase==='end'?'查看戰果':state.you.hp<=0?'回去轉生':showing?nextStep(showing.last):'回到答題 →';
 $('archiveTitle').textContent='第 '+n+' 章　／　'+c.date;
 const last=n===4&&state.won;
 $('pageFoot').textContent=last?'四章完成。下一站是班級共鬥的新宿決戰。':'第 '+(page+1)+' / 4 格　・　翻頁可看劇情，答對才會過關。';
 modal.scrollTop=0;
}
function showChapter(n){
 openPanel('pastPanel','決戰之前',true);drawChapter(n);score.cue('story')
}
$('pageForward').onclick=()=>{if(storyPage<3)drawChapter(chapterShown,storyPage+1)};
$('archiveExit').onclick=()=>{if(storyPage>0)drawChapter(chapterShown,storyPage-1)};
$('returnBattle').onclick=()=>{leaveModal();if(showing)nextQuestion()};
$('archiveNav').onclick=e=>{const b=e.target.closest('[data-past]');if(b&&!b.disabled)drawChapter(1+Number(b.dataset.past))};
$('archiveCard').onclick=e=>{const b=e.target.closest('[data-scene]');if(b)drawChapter(chapterShown,+b.dataset.scene)};
$('chooseStory').onclick=()=>beginCampaign(!!getSlot());
$('newStory').onclick=()=>beginCampaign(false);$('resumeStory').onclick=()=>beginCampaign(true);
$('openAwards').onclick=()=>awards(true);$('runAwards').onclick=()=>awards(false);
$('finalAwards').onclick=()=>awards(false);
$('returnAwards').onclick=()=>storyFromHome?soloMenu():leaveModal();
function awards(fromHome){
 storyFromHome=fromHome;
 const db=saga.get(),fresh=extrasUnlocked(db);
 openPanel('awards','成就紀錄',true);score.cue('story');
 $('awardsSummary').innerHTML=[['成就',saga.completed()+'/12'],['通關',db.clears+' 次'],['最高連擊',db.bestStreak],['累積答對',db.correct+' 題']].map(([k,v])=>'<div><strong>'+v+'</strong><small>'+k+'</small></div>').join('');
 $('secrets').innerHTML=extraPages.map(([id,n,title,body],i)=>{
  const won=fresh.some(r=>r[0]===id),badge=db.badges.find(b=>b.id===id);
  const lock=db.highestStage<n?'第 '+n+' 章 ＋ '+badge.title:badge.title;
  return '<details class="secret '+(won?'unlocked':'')+'"><summary>'+numbered(i+1)+'　'+(won?title:'未解鎖　／　'+lock)+'</summary><p>'+(won?body:badge.desc+(db.highestStage<n?' 並抵達第 '+n+' 章。':''))+'</p></details>'
 }).join('');
 $('achievements').innerHTML=db.badges.map((b,i)=>'<article class="medal '+(db.earned[b.id]?'unlocked':'')+'">'+signet(i)+'<div><b>'+esc(b.title)+'</b><small>'+esc(b.desc)+'</small><progress max="'+b.goal+'" value="'+b.progress+'"></progress><small>'+(db.earned[b.id]?'已取得　'+safeDate(db.earned[b.id]):b.progress+' / '+b.goal)+'</small></div></article>').join('');
 $('recent').innerHTML=db.recent.length?db.recent.map(g=>'<div>'+safeDate(g.time)+'　'+(g.won?'通關':'第 '+g.stage+' 章')+'　答對 '+g.correct+' / '+g.total+'　最高 '+g.streak+' 連擊</div>').join(''):'完成第一場劇情修練後會留下紀錄。';
 $('recordTotal').textContent='累計作答 '+db.attempts+' 題　／　通關最高答對率 '+db.bestAccuracy+'%';
 $('returnAwards').textContent=fromHome?'回到單人修練':'回到修練';$('runAwards').classList.remove('earned')
}
function updateCampaign(s,was){
 const fresh=saga.record(s),final=s.phase==='end',newRun=!was||s.game!==was.game,c=past[s.stage-1];
 const unlocked=extrasUnlocked(saga.get());
 if(!justResumed&&!newRun&&s.stage>was.stage)pendingChapter=s.stage;
 if(newRun&&!justResumed)pendingChapter=0;
 persistRun();setStatus('劇情闖關',true);
 if(final||newRun)history.replaceState(null,'',location.pathname+(final?'?practice=1':'?story=1'));
 $('retry').textContent='重玩第 1 關';
 $('exit').title=final?'回到單人修練':saveOk?'存檔並離開':'離開';
 $('roomCode').textContent=final?'戰果':'第 '+s.stage+' 章';
 $('modeName').textContent='決戰之前';$('bossName').textContent='術式演練';
 $('stage').textContent=c.title;$('meterName').textContent='章節進度';
 $('hitcount').textContent='答對 '+s.hits+' / 12';$('runAwards').hidden=false;
 $('stagesOpen').hidden=true;$('finalAwards').hidden=!final;
 $('runAwards').textContent='成就 '+saga.completed()+'/12';
 $('rebirthSummary').textContent=saveOk&&saga.get().persistent?(final?'已結算':'已存檔'):'暫存中';
 $('thresholds').innerHTML=past.map((v,i)=>'<span class="'+(s.stage===i+1?'now':'')+'">'+v.title+'</span>').join('');
 $('storyOpen').onclick=()=>showChapter(s.stage);
 $('roundLabel').textContent='特殊劇情 '+unlocked.length+'/6';
 $('finishSolo').textContent='提早結算';$('storyOpen').textContent='章節回顧';
 $('storyCue').hidden=final;
 if(fresh.length){
  $('runAwards').classList.add('earned');const label=fresh.map(x=>x.title).join('、');
  $('awardToast').textContent='成就解鎖　'+label+(unlocked.some(r=>fresh.some(b=>b.id===r[0]))?'　✦ 新增特殊劇情':'');
  $('awardToast').hidden=false;clearTimeout(updateCampaign.timer);updateCampaign.timer=setTimeout(()=>$('awardToast').hidden=true,4200)
 }
 if(final){
  show('victoryCard',false);$('resultTitle').textContent=s.won?'決戰之前・四章通關':'修練結算';
  $('outro').hidden=!s.won;$('finalAwards').textContent='成就紀錄　／　特殊劇情 '+unlocked.length+'/6';
  if(s.won)$('outro').innerHTML=signet(3)+'<h3>12.24　前往新宿</h3><p>五條悟赴約的日子到了。同伴為他送行，這次的修練也到了終點。</p><p>下一篇「新宿決戰」由老師開戰，全班一起參戰。</p><a href="?menu=1">回到集合畫面</a>'
 }else if(newRun&&!justResumed&&prefs.chapterAuto)showChapter(1);
 applyFight(s);

}

// The only sources are the three supplied recordings. Each runs on the same
// Web Audio clock, so mixing and impact automation continue between paint frames.
function createScore(urls, onError = () => {}, update = () => {}) {
  const buffers = new Map(), tracks = new Map();
  const limit = x => Math.max(0, Math.min(1, x));
  let ctx, master, duck, wanted = 'story', playing = '', enabled = false;
  // Scene choice is independent of automatic rotation. A HUD refresh cannot
  // restart a track, and reading a chapter preserves both combat playheads.
  const offsets=new Map();
  let scene='story', rotation, combat='fight';
  const following=key=>key==='fight'?'finale':'fight';
  function arm(){
    clearTimeout(rotation);
    if(!enabled||document.hidden||playing!==wanted||playing==='story'||!playing)return;
    const key=playing,entry=tracks.get(key);
    const remaining=entry.end-ctx.currentTime;
    rotation=setTimeout(()=>{
      if(!enabled||session!==entry.id||wanted!==key||document.hidden)return;
      if(ctx.state!=='running'||entry.end-ctx.currentTime>1.66){arm();return}
      skip()
    },Math.max(180,(remaining-1.6)*1000));
  }
  function skip(){
    if(!enabled||scene==='story')return;
    combat=following(wanted);
    switchTo(combat)
  }
  function retire(key,obj,now,fade){
    const time=obj.offset+Math.max(0,now-obj.start);
    offsets.set(key,time>=obj.duration-2.15?0:time);
    obj.source.stop(now+fade+.025);
    tracks.delete(key);
  }
  let level = .38, session = 0, change = 0, pending, voice, idle;

  // Preserve the instantaneous gain if another transition interrupts a ramp.
  function hold(param, now) {
    const v = param.value;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else param.cancelScheduledValues(now);
    param.setValueAtTime(v, now);
    return v;
  }
  function volume(v) {
    if (Number.isFinite(v)) level = limit(v);
    if (master) {
      const t = ctx.currentTime;
      hold(master.gain, t);
      master.gain.linearRampToValueAtTime(level, t + .035);
    }
    return level;
  }
  function recording(key) {
    if (!buffers.has(key)) {
      const promise = (async () => {
        if (!urls?.[key]) throw new Error('缺少配樂檔案');
        const response = await fetch(urls[key]);
        if (!response.ok) throw new Error('配樂讀取失敗 (' + response.status + ')');
        return ctx.decodeAudioData(await response.arrayBuffer());
      })();
      buffers.set(key, promise);
      promise.catch(() => buffers.delete(key));
    }
    return buffers.get(key);
  }
  function fail(err, id) {
    if (enabled && session === id) {
      disable();
      onError(err, wanted);
    }
    return false;
  }
  async function transition(key, token) {
    let buffer;
    try {
      buffer = await recording(key);
      if (!enabled || token !== change || key === playing) return enabled;
      const now = ctx.currentTime, fade = playing ? 1.42 : .34;
      if (!tracks.has(key)) {
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        // The asset's closing seconds already contain a crossfade to its opening.
        source.loopStart = key==='story'?2:1;
        source.loopEnd = buffer.duration;
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(duck);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        const offset=offsets.get(key)||0;
        source.start(now,offset);
        tracks.set(key,{source,gain,offset,start:now,duration:buffer.duration,end:now+buffer.duration-offset,id:session});
      }
      // Equal-power ramps, split into short linear segments so the next cue
      // can take over midway. No CPU timer or audio callback drives the fade.
      for (const [k, track] of tracks) {
        const param = track.gain.gain, start = hold(param, now);
        for (let i = 1; i <= 18; i++) {
          const u = i / 18, w = .5 - .5 * Math.cos(Math.PI * u);
          const v = Math.sqrt(start * start * (1 - w) + (k === key ? w : 0));
          param.linearRampToValueAtTime(v, now + fade * u);
        }
        if(k!==key)retire(k,track,now,fade);
      }
      playing = key;
      update();arm();
      return true;
    } catch (err) {
      return token === change ? fail(err, session) : enabled;
    }
  }
  function cue(key){
    if(scene===key)return;
    if(scene!=='story'&&key!=='story')combat=key;
    else if(scene==='story'&&key==='finale')combat='finale';
    scene=key;
    switchTo(key==='story'?'story':combat)
  }
  function switchTo(key) {
    if (!['story', 'fight', 'finale'].includes(key)) return;
    if (wanted === key) return;
    wanted = key;
    const token = ++change;
    if (enabled && voice && key !== playing) pending = transition(key, token);
    else arm();
  }
  // Browser policy may leave resume() pending instead of rejecting it.
  async function resume(id, force = false) {
    if (document.hidden || (!force && ctx.state === 'running')) return true;
    let timer;
    try {
      const request = ctx.resume();
      await Promise.race([request, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('請點擊音樂按鈕重新啟用播放')), 3500);
      })]);
      return true;
    } catch (err) {
      return document.hidden ? true : fail(err, id);
    } finally { clearTimeout(timer); }
  }
  async function enable() {
    if (enabled) return ctx.state === 'running' ? pending : resume(session);
    const id = ++session;
    clearTimeout(idle);
    enabled = true;
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw new Error('此瀏覽器不支援網頁音訊');
        try { ctx = new Audio({sampleRate:24000}); } catch { ctx = new Audio(); }
        master = ctx.createGain();
        master.gain.value = level;
        master.connect(ctx.destination);
        duck = ctx.createGain();
        duck.connect(master);
      }
      // Call resume synchronously from the trusted click, before any fetch.
      const start = document.hidden ? ctx.suspend().then(() => true) : resume(id);
      pending = start.then(ok => {
        if (!ok || !enabled || session !== id) return false;
        voice = true;
        return transition(wanted, ++change);
      });
      return await pending;
    } catch (err) { return fail(err, id); }
  }
  function disable() {
    clearTimeout(rotation);
    enabled = voice = false;
    playing = '';
    session++; change++;
    if (!ctx || !duck || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    duck.gain.cancelScheduledValues(now);
    duck.gain.setValueAtTime(1, now);
    for (const [key,track] of tracks) {
      const {gain}=track;
      hold(gain.gain, now);
      gain.gain.linearRampToValueAtTime(0, now + .032);
      retire(key,track,now,.035);
    }
    tracks.clear();
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (!enabled && ctx.state === 'running') ctx.suspend().catch(() => {});
    }, 100);
  }
  function impact(kind, duration, contact = .5) {
    if (!enabled || !voice || document.hidden || !Number.isFinite(duration) || duration <= 0) return;
    const now = ctx.currentTime, param = duck.gain;
    const lead = Math.max(.024, duration * .001 * limit(Number.isFinite(contact) ? contact : .5));
    const hit = now + lead;
    const strong = /purple|black|domain|fox|world|pack|echo|soul/i.test(kind);
    hold(param, now);
    param.linearRampToValueAtTime(.965, now + Math.min(.15, lead * .37));
    param.linearRampToValueAtTime(.905, hit - Math.min(.076, lead * .28));
    param.linearRampToValueAtTime(strong ? .67 : .765, hit);
    param.linearRampToValueAtTime(.86, hit + .13);
    param.linearRampToValueAtTime(1, hit + (strong ? .43 : .33));
  }
  document.addEventListener('visibilitychange', () => {
    if (!enabled || !ctx) return;
    if (document.hidden) {
      const id = session;
      duck.gain.cancelScheduledValues(ctx.currentTime);
      duck.gain.setValueAtTime(1, ctx.currentTime);
      ctx.suspend().catch(err => fail(err, id));
    } else resume(session, true).then(arm);
  });
  return {enable, disable, cue, impact, skip, current:()=>playing, isEnabled: () => enabled, volume};
}

const music=$('music'),audioKey='yuli-score-level';
let musicURL=null,level=.38;
try{const v=Number.parseFloat(localStorage.getItem(audioKey));if(v>=0&&v<=1)level=v}catch{}
const score=createScore({"story":"./assets/story.mp3","fight":"./assets/fight.mp3","finale":"./assets/finale.mp3"},()=>audioUI('未載入'),()=>audioUI());
score.volume(level);music.volume=level;
function audioUI(msg){
 const active=musicURL?!music.paused:score.isEnabled();
 const label=active?'關閉配樂':'開啟配樂';
 $('audioBtn').title=label;$('audioBtn').setAttribute('aria-label',label);$('audioBtn').setAttribute('aria-pressed',String(active));
 $('audioBtn').querySelector('span').textContent=msg||(active?'靜音':'配樂');
 $('storyMusic').textContent=msg||label;$('soundToggle').textContent=label;
 const track=score.current();
 $('musicKind').textContent=musicURL?'本機音樂':active&&track?({story:'前夜・開戰之前',fight:'交鋒・脈動',finale:'終幕・最後一擊'}[track]+'　／　3:00'):'原創配樂　／　3 首・共 9 分鐘';
 $('nextTrack').hidden=!!musicURL||!active||!track||track==='story';
 $('originalMusic').hidden=!musicURL;
}
function syncScore(){
 if(musicURL)return;
 const reading=modal.open&&(!$('pastPanel').hidden||!$('awards').hidden||!$('storyPanel').hidden||!$('soloForm').hidden);
 const story=reading||$('raid').hidden||state?.phase==='end';
 score.cue(story?'story':visualStage===4?'finale':'fight')
}
$('nextTrack').onclick=()=>score.skip();
async function toggleSound(){
 if(musicURL){if(music.paused)music.play().catch(()=>audioUI('未載入'));else music.pause();return}
 if(score.isEnabled())score.disable();else{syncScore();const ok=score.enable();audioUI('載入');if(!await ok)return}
 audioUI()
}
$('storyMusic').onclick=$('audioBtn').onclick=$('soundToggle').onclick=toggleSound;
$('soundLevel').value=Math.round(level*100);
$('soundLevel').oninput=()=>{level=+$('soundLevel').value/100;score.volume(level);music.volume=level;try{localStorage.setItem(audioKey,level)}catch{}};
$('chooseMusic').onclick=()=>$('audioFile').click();
$('originalMusic').onclick=()=>{
 music.pause();music.removeAttribute('src');URL.revokeObjectURL(musicURL);musicURL=null;$('audioFile').value='';toggleSound()
};
$('audioFile').onchange=()=>{
 const file=$('audioFile').files[0];if(!file)return;score.disable();
 if(musicURL)URL.revokeObjectURL(musicURL);musicURL=URL.createObjectURL(file);
 music.src=musicURL;music.volume=level;music.play().catch(()=>audioUI('未載入'));audioUI()
};
music.onplay=music.onpause=()=>audioUI();audioUI();
modal.addEventListener('close',()=>syncScore());

// A played question retains its own cast. Only Next turns the page.
let previewCounter=null,selectedMotion=null,playingEvent=-1,demoCategory='hero';
const castNotes=[
 ['被封鎖的月台','花御','咒根','澀谷地下五樓，花御與漏瑚夾擊五條。周遭全是民眾，五條得先打開一條能移動的路。','花御解除展延的空隙，成了五條的突破口。','gojo1','root'],
 ['只有 0.2 秒','羂索','獄門疆','列車湧出成群改造人。五條只敢讓領域存在極短的一瞬，羂索卻一直在等他停下來。','五條救下了月台上的人，自己卻被獄門疆封印。','gojo4','lock'],
 ['破碎的面孔','真人','無為轉變','五條失去聯絡。虎杖趕到澀谷，真人用改造人阻住他的去路。虎杖必須找出對方出手的間隙。','虎杖與東堂聯手逼退真人，羂索卻趁機把真人吸收了。','yujiCut','masks'],
 ['追捕令','乙骨憂太','處刑人','失去五條的庇護後，虎杖再度被判處死刑。攔在他面前的，是帶著刀回國的特級術師乙骨。','乙骨履行了處刑的束縛，也用反轉術式救回虎杖。他一直記得五條的託付。','yujiCut','yutaCut'],
 ['東京第 1 結界','日車寬見','誅伏賜死','救津美紀需要點數。虎杖在日車的領域內遭到審判，失去咒力後只能靠近身格鬥支撐。','日車知道澀谷的真相。他付出一百分，追加了讓泳者互相轉讓點數的規則。','yuji','court'],
 ['仙台的四方僵局','黑沐死','蟑螂群','另一個結界裡，乙骨要護送倖存者離開。黑沐死聞到活人的氣息，密密麻麻的蟲群開始逼近。','乙骨以反轉術式擊退黑沐死。另一邊，虎杖和伏黑終於找到了來栖華。','yutaCut','swarm'],
 ['契闊','兩面宿儺','受肉','津美紀體內的萬現身。宿儺趁伏黑動搖，發動束縛、轉移身體。虎杖抬起頭，看見了朋友的臉。','伏黑仍在抵抗。宿儺每次向同伴出手，術式的輸出就會下降。','yujiCut','bossCut1'],
 ['崩裂的地面','兩面宿儺','蜘蛛之絲','真希加入戰局，與虎杖前後夾攻。宿儺把手按向地面，腳下的街道開始像蛛網一樣裂開。','里梅築起冰霜掩護。虎杖追了上去，仍沒能把伏黑帶回來。','yuji','bossCut2'],
 ['仙台的真球','萬','構築術式・真球','視角轉向宿儺。萬把液態金屬變成沒有接觸面積的真球。這一次，他打算只用伏黑的十種影法術。','魔虛羅已經適應液態金屬，擊碎了真球。津美紀的死讓伏黑的靈魂沉入更深的陰影。','bossCut2','sphere'],
 ['獄門疆的另一面','獄門疆・裏','封印','來栖華倖存了。天使把能消滅術式的光，對準天元交出來的獄門疆「裏」。','光芒退去，原地空無一人。大家正疑惑時，地面忽然猛烈震動。','light','back'],
 ['八千公尺之下','海溝咒靈','深海封鎖','羂索把獄門疆的正面沉入日本海溝，在周圍布置結界與咒靈。五條從這裡重獲自由。','五條越過深海的封鎖，找到了羂索與宿儺。雙方把交手的日子訂在十二月二十四日。','gojo2','deep'],
 ['出發前的背影','五條悟','並肩送行','決戰當日，五條走過學生身旁。虎杖出聲叫住老師，大家終於可以伸手拍拍他的背，送他出發。','五條帶著學生的加油聲走向新宿。接下來的戰鬥，輪到全班一起上場。','yujiCut','gojo1']
];
const embodiment={1:'sealer',2:'change',4:'judge',8:'alloy'};
const relicKeys=['lock','back','court','sphere'];
const bonusKeys=['enemyFox','enemyArrow','enemyBolt','enemySpikes'];
const actorPicture={yuji:'yujiCut',yuta:'yutaCut',gojo:'gojo1',sukuna:'bossCut1',light:'gojo4',yutajo:'gojo3'};
const duelGuides={
 enemy:'體術近戰，在對方回身前貼近。',enemySlash:'解　／　飛出的斬擊切開前方建築。',enemyVeil:'以領域纏繞身體，接觸無下限。',enemyDomain:'開放式領域，用「解」與「捌」連續斬擊。',enemyAdapt:'法陣回轉代表適應進展，逐步突破無下限。',enemyHares:'從影子中放出大量兔群，遮擋五條的視線。',enemyJet:'模仿穿血的架勢，壓縮滿象的水流射出。',enemyPack:'魔虛羅、顎吐與宿儺從三方合圍。守護獸從上方出拳，雷獸從下方撲擊。',enemyShade:'宿儺借影子隱蔽身形，等待出手機會。',enemyWorld:'參考魔虛羅的適應方式，擴大斬擊的目標。'
};
const crest={lock:'封',back:'裏',court:'秤',sphere:'球',light:'光'};
function plate(key){
 if(art[key]||!crest[key])return;
 const el=document.createElement('canvas');el.width=el.height=520;
 const c=el.getContext('2d'),glow=c.createRadialGradient(260,260,25,260,260,342);
 glow.addColorStop(0,'#604154');glow.addColorStop(.6,'#19233b');glow.addColorStop(1,'#040611');
 c.fillStyle=glow;c.fillRect(0,0,520,520);
 for(let n=0;n<55;n++){const f=n*Math.PI/27.5;c.beginPath();c.moveTo(260+196*Math.sin(f),260+196*Math.cos(f));c.lineTo(260+372*Math.sin(f+.05),260+372*Math.cos(f+.05));c.strokeStyle=n%3?'#ffbc7228':'#ffb18677';c.stroke()}
 if(key==='light')beacon(c,{hx:260,hHero:548,ground:546,t:0,reduce:true});else relic2D(c,key,260,501,497,1,false,0,false,false);
 art[key]=el.toDataURL('image/webp',.94)
}
function portrait(key){
 plate(key);return bgArt(key)
}
function stageCast(i,pilot){
 const match=encounters[i],page=castNotes[i];
 playingEvent=i;visualStage=Math.floor(i/3)+1;heroAvatar=pilot||match.hero;heroLevel=heroAvatar==='gojo'||heroAvatar==='yutajo'?i===1||i>9?4:1:0;
 const hero=avatarName(heroAvatar),foe=page[1];
 $('heroBadge').style.backgroundImage=portrait(heroAvatar==='light'?'light':heroAvatar===match.hero?page[5]:actorPicture[heroAvatar]);
 $('bossBadge').style.backgroundImage=portrait(embodiment[i]||page[6]);
 focusPortrait('bossBadge',embodiment[i]||page[6]);focusPortrait('heroBadge',heroAvatar==='light'?'light':heroAvatar===match.hero?page[5]:'');
 $('heroBadgeName').textContent=hero;
 $('heroBadgeMode').textContent=heroAvatar!==match.hero?'接棒支援':i===11?'送行':match.skills.at(-1).name;
 $('bossName').textContent=foe;$('stage').textContent=page[2];
 document.querySelector('.rival small').textContent=i===11?'同行者':i===9?'解封目標':shadowCredit(i)||'對手';
 document.querySelector('.ally small').textContent='事件 '+numbered(i+1)+' / 12';
 document.querySelector('.versus').textContent=i===11?'＋':'VS';
}
function applyFight(s){
 const l=s.you.last,replay=!!l&&(!!showing||s.won),i=replay?l.encounter:s.encounter;
 stageCast(i,replay?s.lastHit.avatar:s.you.avatar);
 const c=castNotes[i],chapter=1+Math.floor(i/3),j=(i%3)+1;
 $('roomCode').textContent=s.phase==='end'?'戰果':'第 '+chapter+' 章';
 $('storyCue').innerHTML='<span>第 '+(i+1)+' 關</span><b>'+c[0]+'</b><em>看劇情　›</em>';
 $('storyCue').style.setProperty('--ink',past[chapter-1].color);
 const open=()=>{showChapter(chapter);drawChapter(chapter,j-1);if(replay){const rec=document.createElement('p');rec.className='resolution';rec.textContent=l.yes?c[4]:c[1]+'　／　'+l.counter;$('archiveCard').append(rec)}};
 $('storyCue').onclick=open;$('storyOpen').onclick=open;
 const skills=replay&&s.lastHit.avatar===encounters[i].hero?encounters[i].skills:s.skills;
 const single={...s,skills,you:{...s.you,skill:skills.at(-1).name,avatar:heroAvatar}};
 renderSkills(single);
 for(const b of $('skillGrid').children)b.disabled=replay||s.you.hp<=0;
 $('autoSkill').disabled=replay||s.you.hp<=0;
 if(replay)$('skillHint').textContent='這次發動　'+(l.counter||l.usedSkill);
 if(!replay||justResumed)$('eventBanner').textContent=battlePrompt();
 $('thresholds').innerHTML=past.map((v,n)=>'<span class="'+(chapter===n+1?'now':'')+'">'+v.title+'</span>').join('');
 if(s.won&&!document.getElementById('replayFinal')){
  const b=document.createElement('button');b.className='ghost';b.id='replayFinal';b.textContent='重看送行';
  b.onclick=()=>{lastMove=l.usedSkill;announce('並肩送行','hit',2800);$('arena').scrollIntoView({block:'center'})};
  $('outro').append(b)
 }
}
function resetCast(){
 focusPortrait('heroBadge','');focusPortrait('bossBadge','');
 playingEvent=-1;document.querySelector('.rival small').textContent='特級首領';document.querySelector('.ally small').textContent='咒術師陣營';document.querySelector('.versus').textContent='VS';$('bossName').textContent='兩面宿儺'
}
function resolveMotion(type){
 if(demoRunning)return previewCounter?.kind||demoSteps[chosenDemo]?.[6]||attackKey(lastMove,type,visualStage);
 if(campaign&&state?.you?.last?.kind)return state.you.last.kind;
 if(type==='black'&&heroAvatar==='yuji')return 'black';
 return attackKey(lastMove,type,visualStage)
}
function closeChapter(){
 const key=playingEvent;return key===11||key===9
}
function sceneHero(pose){
 if(heroAvatar==='light')return attackFrame('light',pose==='cast'||pose==='punch');
 if(heroAvatar==='sukuna')return 's'+({idle:1,dash:2,punch:3,block:4,recoil:5,cast:6}[pose]||1);
 if(heroAvatar==='yuji'&&['wind','cast'].includes(pose))return 'yuji';
 return heroSprite(pose)
}
function sceneFoe(pose){
 if(playingEvent<0)return enemySprite(pose);
 const f=encounters[playingEvent].foe;
 if(embodiment[playingEvent])return embodiment[playingEvent];
 if(crest[f])return null;
 if(f==='sukuna'||f==='web')return 's'+({idle:1,dash:2,punch:3,block:4,recoil:5,cast:6}[pose]||1);
 if(f==='yuta')return pose==='cast'||pose==='punch'?'yuta2':'yuta1';
 if(f==='gojo')return 'g1';
 return f
}
function turnDirector(kind,p,active,q){
 if(!active)return q;
 if(heroAvatar==='yuji'&&['echo','soul','melee','black'].includes(kind))return boxPose(kind,p,q);
 return q
}
function relay(s){
 const me=s.you,n=me.rebirth+1,cap=s.reviveLimit;
 if(!campaign&&cap<7)return false;
 const dead=me.avatar;
 const shattered=dead==='gojo'&&(campaign?me.gojoDown===3:n===4);
 const vessel=dead==='yuta'&&(campaign?me.yutaDown===1:n===6);
 const final=!campaign&&n>=cap;
 const name=shattered?'乙骨憂太':vessel?'乙骨・五條型態':final?'虎杖悠仁':avatarName(dead);
 $('dead').classList.toggle('broken',shattered);$('dead').classList.toggle('transfer',vessel);
 $('deadTitle').textContent=shattered?'2.5 條　／　乙骨接棒':vessel?'乙骨覺醒・五條型態':final?'最後的接棒':avatarName(dead)+'・再起';
 const over=!campaign&&n>cap&&!s.finalRecovery;
 $('deadDesc').textContent=over?'轉生已用完，等待老師結算。':shattered?'五條悟第 4 次倒下。乙骨帶著里香接下戰局，已答對的題目會保留。':vessel?'乙骨第 2 次倒下。換上五條的型態，繼承六眼與無下限術式。':dead==='gojo'?'五條已倒下 '+(campaign?me.gojoDown+1:n)+' / 4 次。第 4 次由乙骨接手。':dead==='yuta'?'乙骨已倒下 1 / 2 次。再倒下一次可進入五條型態。':'恢復 100 HP，保留本題與戰績。';
 $('rebirth').textContent=over?'等待結算':name+'・'+(shattered?'上場':vessel?'切換型態':'繼續');show('rebirthYuta',false);show('rebirth',!over);
 $('relayArt').hidden=!(shattered||vessel);
 if(shattered||vessel)$('relayArt').innerHTML='<img src="'+art[shattered?'gojo2':'yutaCut']+'" alt=""><strong>'+(shattered?'2.5 條':'六眼')+'</strong><img src="'+art[shattered?'yutaCut':'gojo4']+'" alt="">';
 return true
}
function nextRelay(s){
 const avatar=s.you.avatar;
 if(avatar==='yutajo')playCut('gojo4','乙骨憂太','繼承六眼，無下限術式啟動。','接棒・五條型態',2850);
 else if(avatar==='yuta')playCut('yutaCut','乙骨憂太','里香，我們上。','接棒・乙骨憂太',2700);
 else if(avatar==='yuji')playCut('yujiCut','虎杖悠仁','換我接手。','最後的接棒',2500)
}
function storyCardContent(n,page){
 const i=(n-1)*3+Math.min(2,page),e=castNotes[i],out=page===3;
 const [title,body]=out?past[n-1].pages[3]:[e[0],e[3]];
 let left=e[5],right=embodiment[i]||e[6];
 if(out)[left,right]=[['yujiCut','yutaCut'],['light','yuji1'],['sphere','yujiCut'],['gojo3','yuji']][n-1];
 const who=out?['虎杖悠仁　／　乙骨憂太','來栖華　／　虎杖悠仁','伏黑的處境','決戰前夕'][n-1]:avatarName(encounters[i].hero)+(i===11?'　＋　':'　VS　')+e[1];
 const label=out?'章末紀錄':numbered(i+1)+'　'+who+(shadowCredit(i)?'　·　'+shadowCredit(i):'');
 const body2=out?[past[0].pages[3][1],past[1].pages[3][1],e[4],'十二月二十四日，學生們為老師送行。五條帶著眾人的期許走向新宿。'][n-1]:body;
 plate(left);plate(right);
 const context=out? (n===4?past[3].pages[3][1]:''):past[n-1].pages[page][1];
 const details=context?'<details class="backgroundInfo"><summary>事件背景</summary><div>'+context+'</div></details>':'';
 const face=(key,idx)=>'<button class="still" data-still="'+key+'" aria-label="放大插圖 '+idx+'"><img src="'+art[key]+'" alt=""></button>';
 return '<div class="chapterArt" style="--setting:url('+art[sets10[i]||'city']+')">'+face(left,1)+face(right,2)+'</div><div class="duoCaption">'+(out?who:label)+'</div><div class="pageDots">'+['開端','交鋒','轉折','推進'].map((name,j)=>'<button data-scene="'+j+'" aria-label="第 '+(j+1)+' 格" aria-pressed="'+(j===page)+'">'+numbered(j+1)+' '+name+'</button>').join('')+'</div><h3>'+(out?['伏黑的請求','來栖華','沉入陰影','出發前夕'][n-1]:title)+'</h3><p>'+body2+'</p>'+details+(out?'':sourceNote(i))
}

function openPanel(id,name,wide=false){
 if(session&&id==='teacherForm')return;
 if(!session)waiting=id==='studentForm';
 $('modalTitle').textContent=name; $('entryError').textContent='';
 for(const panel of $('panels').children)panel.hidden=panel.id!==id;
 modal.classList.toggle('wide',wide);
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;syncScore();
 
}
function leaveModal(){if(modal.open)modal.close()}
modal.addEventListener('close',()=>{if(!session)waiting=false});
$('dismiss').onclick=leaveModal;
document.querySelectorAll('.back').forEach(b=>b.onclick=leaveModal);
$('teacherEntry').onclick=()=>location.assign('https://yuli-shinjuku-manga-raid.chang12.chatgpt.site/?teacher=1');
$('practiceChoice').onclick=()=>beginCampaign(!!getSlot());
$('drillChoice').onclick=()=>soloMenu(true);
$('recordsBtn').onclick=()=>awards(true);
$('switchStory').onclick=()=>{
 if(pending||campaign||!solo)return;
 if(state.round>0&&state.phase!=='end'&&!confirm('這次自由修練不存檔。要離開練習，進入劇情闖關嗎？'))return;
 location.assign(location.pathname+'?story=1')
};
$('guideBtn').onclick=()=>openPanel('guide','玩法說明');
$('prefs').onclick=()=>openPanel('prefsPanel','畫面與動畫');
$('donePrefs').onclick=leaveModal;
$('storyOpen').onclick=()=>openPanel('storyPanel','劇情紀錄',true);
$('stagesOpen').onclick=()=>openPanel('stages','首領型態',true);
$('rosterOpen').onclick=()=>openPanel('rosterPanel','術師小隊',true);

$('studentChoice').onclick=()=>location.assign('https://yuli-shinjuku-manga-raid.chang12.chatgpt.site/');
document.querySelectorAll('[data-solo]').forEach(b=>b.onclick=()=>{
 if(pending||session)return;
 history.replaceState(null,'',location.pathname+'?drill=1');
 solo=createPractice(b.dataset.solo);saveSession(solo('join'),'student');
});
$('retry').onclick=()=>{if(pending)return;if(campaign)saga.resetRun();command('restart')};
$('finishSolo').onclick=()=>{if(confirm(campaign?'現在結算並結束這份存檔？想要下次續玩，請改用「離開」。':'現在結算，查看這次修練的成果？'))command('close')};

$('exit').onclick=()=>{
 if(session?.role==='teacher'&&state?.phase!=='end'&&!confirm('離開教師畫面？戰鬥會繼續。'))return;
 if(solo&&(!campaign||!saveOk)&&state?.round>0&&state.phase!=='end'&&!confirm('離開會清除這次修練的紀錄。確定離開？'))return;
 if(!solo)try{sessionStorage.removeItem('shinjuku-manga-raid')}catch{}
 location.replace(location.pathname+(campaign?'?practice=1':'?menu=1'))
};
async function request(action,data={}){
 if(solo)return solo(action,data);
 throw Error('班級共鬥請由首頁的學生參戰進入。')
}
function saveSession(data,role){
 session={code:data.code,token:data.token,role,seat:data.seat||null};waiting=false;
 if(!solo)try{sessionStorage.setItem('shinjuku-manga-raid',JSON.stringify(session))}catch{}
 leaveModal();enterRaid();setState(data.state)
}
async function command(action,data={},setupRole=null){
 if(pending)return;
 pending=true;displayError('');
 try{
  const res=await request(action,data);
  if(setupRole)saveSession(res,setupRole);else setState(res.state);
 }catch(e){
  if(action==='join'&&/尚未開戰/.test(e.message)){
   if(modal.open&&!$('studentForm').hidden)waiting=true
  }else{
   if(!session&&!modal.open)openPanel('studentForm','學生參戰');
   displayError(e.message);
   if(action==='answer'&&/已處理/.test(e.message))setTimeout(poll,100)
  }
 }finally{
  pending=false;
  if(state?.phase==='active'&&state.you?.hp>0&&!showing)for(const b of $('options').children)b.disabled=false;
 }
}
let pollBusy=false;
function setStatus(label,live=false){$('status').textContent=label;$('status').classList.toggle('live',live)}
async function poll(){if(!solo&&!demoRunning)setStatus('選擇模式',true)}
function loopPoll(){poll().finally(()=>setTimeout(loopPoll,document.hidden?11000:session?.role==='teacher'?1600:2400+Math.random()*1000))}
function displayQuestion(q,answered){
 if(!q)return;
 $('qUnit').textContent=q.unit;$('qTitle').textContent=q.title;$('question').textContent=q.stem;
 renderMath($('diagram'),q,!!answered);
 syncPlayQuestion(answered);
 $('options').innerHTML=q.options.map((v,i)=>'<button class="option" data-index="'+i+'"><i>'+String.fromCharCode(65+i)+'</i><span>'+esc(v)+'</span></button>').join('');
 for(const b of $('options').children){
  const i=+b.dataset.index;
  if(answered){
   b.disabled=true;
   if(q.options[i]===answered.answer)b.classList.add('ok');
   else if(q.options[i]===answered.chosen)b.classList.add('bad');
  }else b.onclick=()=>{
   if(pending||showing||state?.question?.id!==q.id||state.you.hp<=0)return;
   closeComic();b.classList.add('chosen');
   for(const x of $('options').children)x.disabled=true;
   command('answer',{question:q.id,option:i,skill:selectedSkill}).then(()=>{if(!showing)b.classList.remove('chosen')});
  }
 }
 if(!answered)$('feedback').replaceChildren();show('feedback',!!answered);
 if(answered){
  const l=answered;
  $('feedback').classList.toggle('miss',!l.yes);
  $('feedback').innerHTML='<b>'+(l.yes?(l.black?'黑閃！':'命中！')+'　'+esc(l.usedSkill)+' ＋'+l.damage:esc(l.counter||'宿儺反擊')+'　HP −'+l.lost+'　你選了 '+esc(l.chosen))+'</b><p>正解　<strong>'+esc(l.answer)+'</strong><br>'+esc(l.explain)+'</p>'+(l.unlock?'<p>解鎖術式　'+esc(l.unlock)+'</p>':'')+(state.you.hp>0?'<button id="nextQuestion" class="primary">下一題</button>':'');
  if($('nextQuestion'))$('nextQuestion').onclick=nextQuestion;
  const replay=document.createElement('button');replay.id='replayMove';replay.className='ghost';replay.textContent='重播招式';
  replay.onclick=()=>{closeComic();lastMove=l.counter||l.usedSkill||'咒力打擊';if(campaign)stageCast(l.encounter,state.lastHit.avatar);announce(l.yes?(l.black?'黑閃・':'')+lastMove:lastMove,l.yes?l.black?'black':'hit':'enemy',1650)};
  $('feedback').append(replay);
  if(campaign){
   const headline=$('feedback').querySelector('b');
   headline.textContent='第 '+(l.encounter+1)+' 關'+(l.yes?'通過':'答錯')+'　'+(l.yes?(l.black?'黑閃・':'')+l.usedSkill+' ＋'+l.damage:l.counter+'　HP −'+l.lost);
   if($('nextQuestion'))$('nextQuestion').textContent=nextStep(l);
  }
  if(solo&&(state.you.hp<=0||matchMedia('(max-width:659px)').matches)){
   const target=state.you.hp>0?$('nextQuestion'):$('dead');
   requestAnimationFrame(()=>{if(showing?.last===l&&!modal.open&&target?.getBoundingClientRect().bottom>innerHeight)target.scrollIntoView({block:'nearest'})})
  }
 }
}
function nextQuestion(){
 if(!showing||state.phase!=='active'||state.you?.hp<=0)return;
 showing=null;closeComic();combatToken++;$('hitWord').textContent='';$('eventBanner').textContent='雙方對峙';
 lastQuestion=state.question.id;displayQuestion(state.question,null);
 if(campaign){selectedSkill=-1;sceneType='idle';eventUntil=0;selectedMotion=null;applyFight(state);syncScore();const n=pendingChapter;pendingChapter=0;persistRun();if(n&&prefs.chapterAuto)showChapter(n)}$('clock').textContent=state.you.number;
 if(window.scrollY>0)window.scrollTo({top:0,behavior:'instant'})
}
function syncQuestion(s,was){
 const me=s.you;if(!me)return;
 if(!s.question){
   const l=me.last;
   if(l?.q&&!l.yes&&!solo&&lastRecorded!==s.game+':'+l.number){
    mistakes.push({q:l.q,answer:l.answer,explain:l.explain,choice:l.choice});
    lastRecorded=s.game+':'+l.number;
   }
   return;
 }
 const last=me.last,uid=s.game+':'+last?.number,back=me.hp>0&&was?.you?.hp===0;
 if(back){showing=null;lastQuestion='';if(matchMedia('(max-width:1020px)').matches)window.scrollTo(0,0)}
 if(last&&lastRecorded!==uid&&!back){
  const q=last.q||(was?.question?.stem===last.stem?was.question:null);
  lastRecorded=uid;
  if(q){
   showing={q,last};
   if(!last.yes&&!solo)mistakes.push({q,answer:last.answer,explain:last.explain,choice:q.options.indexOf(last.chosen)});
   displayQuestion(q,last)
  }
 }
 if(!showing&&s.question.id!==lastQuestion){
  lastQuestion=s.question.id;displayQuestion(s.question,null)
 }
 if(showing)$('clock').textContent=showing.last.number;
 show('dead',me.hp<=0);
 if(me.hp<=0){renderRebirth(s);for(const b of $('options').children)b.disabled=true}
}
function showReview(list){
 const box=$('review');
 box.replaceChildren();
 if(!list?.length)return;
 const h=document.createElement('h3');h.textContent='錯題回顧　'+list.length+' 題';box.append(h);
 list.forEach((m,i)=>{
  const item=document.createElement('details');
  item.innerHTML='<summary>'+esc(m.q.unit)+' · '+esc(m.q.title)+'</summary><p>'+esc(m.q.stem)+'</p><div class="reviewChart"></div><p>你選了 '+esc(m.q.options[m.choice])+'　正解 '+esc(m.answer)+'</p><p>'+esc(m.explain)+'</p>';
  item.ontoggle=()=>{if(item.open)renderMath(item.querySelector('.reviewChart'),m.q,true)};
  box.append(item)
 })
}
document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||modal.open||!state?.you||state.phase!=='active'||pending)return;
 if(e.key==='Enter'&&showing&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();nextQuestion();return}
 const k=e.key.toLowerCase(),idx=['a','b','c','d'].indexOf(k);
 if(!showing&&(idx>=0||/^[1-4]$/.test(k))){e.preventDefault();$('options').children[idx<0?+k-1:idx]?.click()}
});

$('closeGame').onclick=()=>{if(confirm('確定結束自由作答並結算全場戰績？'))command('close')};
$('restart').onclick=()=>{if(confirm('重啟後本局戰績將清除，學生留在戰場。確定重啟？'))command('restart',gateData('nextGates'))};
$('rebirth').onclick=()=>command('rebirth',{avatar:'gojo'});$('rebirthYuta').onclick=()=>command('rebirth',{avatar:'yuta'});
function setState(s){if(!s)return;if(state&&(s.game<state.game||(s.game===state.game&&s.you&&state.you&&s.you.number<state.you.number)||(s.game===state.game&&(s.serverTime<state.serverTime||(state.phase==='end'&&s.phase==='active')))))return;
 const was=state;state=s;const final=s.phase==='end',me=s.you,teacher=session.role==='teacher';document.body.classList.toggle('soloPlay',!!solo);document.body.classList.toggle('playing',!teacher&&!final);positionPlayActions();show('gamePanel',true);show('exit',true);show('teacherEntry',false);show('battlePreview',false);if(demoRunning)stopDemo();
 if(was&&s.game!==was.game){window.scrollTo(0,0);showing=null;lastRecorded='';lastQuestion='';mistakes=[];leaveModal()}
 show('finishSolo',!!solo&&!final);show('retry',!!solo&&final);show('rosterOpen',!solo);
 setStatus(solo?'自由修練':teacher?'教師連線中':'共鬥中',true);
 $('meterName').textContent=solo?'自由修練':'全場命中';
 $('switchStory').hidden=!solo||campaign;
 if(solo&&!campaign)$('switchStory').textContent=getSlot()?'繼續劇情 →':'劇情闖關 →';
 $('modeName').textContent=solo?'修練':'數學術式';
 if(solo)$('gateIntro').textContent='每答對 3 題推進一個階段。答對 12 題即通關。';
 $('roomCode').textContent=final?'戰鬥已結算':teacher?'戰鬥監控':'術師 '+session.seat;$('roundLabel').textContent=s.round+' 次全場作答';$('clockLabel').textContent=teacher?'全場作答':'我的題次';$('clock').textContent=teacher?s.round:me?.number??'--';
 $('bossName').textContent='兩面宿儺';$('stage').textContent='0'+visualStage+'・'+stageNames[visualStage-1];$('hitcount').textContent=s.hits+' / '+s.target+' 命中';$('rebirthSummary').textContent='全場轉生 '+(s.rebirths||0)+' 次';$('bossfill').style.width=Math.min(100,s.hits/s.target*100)+'%';const gs=s.gates||DEFAULT_GATES;$('thresholds').innerHTML='<span>初始</span>'+gs.map((g,i)=>'<span>'+['Ⅱ','Ⅲ','Ⅳ'][i]+' '+(g.hits?g.hits+' 擊':'')+(g.rebirths?' / '+g.rebirths+' 生':'')+'</span>').join('')+'<span>目標 '+s.target+'</span>';const ticks=$('bossline').querySelectorAll('.bossbar > em');gs.forEach((g,i)=>{ticks[i].style.display=g.hits&&g.hits<=s.target?'block':'none';ticks[i].style.left=Math.min(100,(g.hits||0)/s.target*100)+'%'})
 show('lobby',teacher&&!final);show('questionArea',!teacher&&!final&&!!s.question);show('settlement',final);show('teacherTools',teacher&&!final);show('restart',teacher&&final);show('restartGateDetails',teacher&&final);if(teacher&&final&&(!was||was.phase!=='end'))gateInputs('nextGates',s.gates,s.gateMode,s.reviveLimit,s.finalRecovery);show('personal',!teacher&&!final);
 $('lobbyPlayers').innerHTML='<div class="statTiles"><div><b>'+s.online+'</b><span>在線術師</span></div><div><b>'+s.hits+'</b><span>有效命中</span></div><div><b>'+s.totalDamage+'</b><span>總傷害</span></div><div><b>'+s.round+'</b><span>累計作答</span></div><div><b>'+(s.rebirths||0)+'</b><span>累計轉生</span></div><div><b>'+s.stage+' / 4</b><span>首領型態</span></div></div>'+(s.hits>=s.target?'<p class="victoryNote">共同命中已達標！繼續推進至最終型態即可自動勝利。</p>':'<p class="muted">每位學生依自己的進度作答，教師無須控制回合。</p>');
if(solo){$('roomCode').textContent=final?'戰果':s.mode==='mix'?'混合':s.mode;$('roundLabel').textContent=s.round+' 次作答';$('rebirthSummary').textContent='轉生 '+s.rebirths+' 次'}
 syncQuestion(s,was);

 if(me){if(was?.you?.avatar!==me.avatar)selectedSkill=-1;heroAvatar=me.avatar||'gojo';$('hpRow').innerHTML='<b>HP '+me.hp+'/100</b><div class="hpTrack"><i style="width:'+me.hp+'%"></i></div><span>答對 '+me.correct+'｜連擊 '+me.streak+'｜轉生 '+me.rebirth+'/'+s.reviveLimit+'</span>';renderSkills(s)}
 if(final){if(me){$('clockLabel').textContent='已作答';$('clock').textContent=me.total}$('resultTitle').textContent=s.won?'戰鬥勝利・領域解除！':'戰鬥結算'; $('resultSummary').textContent='全場命中 '+s.hits+' 次｜作答 '+s.round+' 次｜轉生 '+(s.rebirths||0)+' 次';show('victoryCard',!!s.won&&!solo);if(s.won)$('victoryCrop').style.backgroundImage=bgArt(art.victory?'victory':'gojo1');renderLearning(s,me,teacher);if(!teacher&&(!was||was.phase!=='end'))showReview(solo?s.mistakes:mistakes);
 if(solo){$('resultTitle').textContent=s.won?'修練通關':'修練結算';$('resultSummary').textContent='答對 '+s.hits+' 題，作答 '+s.round+' 次，轉生 '+s.rebirths+' 次';$('rankings').hidden=true}
 $('rankings').innerHTML='<div class="rankRow"><b>術師</b><b>答對</b><b>答對率</b><b>評級</b></div>'+[...s.players].sort((a,b)=>b.correct-a.correct||b.accuracy-a.accuracy).map(p=>'<div class="rankRow '+(me&&p.seat===me.seat?'myRank':'')+'"><b>'+p.seat+'</b><span>'+p.correct+'/'+p.total+'</span><span>'+p.accuracy+'%</span><span>'+esc(p.rank)+'</span></div>').join('')}
 if(was&&s.game!==was.game){visualStage=1;lastStage=1;lastFeedback='';selectedSkill=-1;heroLevel=0;heroAvatar='gojo';lastRebirth=0;stageSeq++;combatToken++;closeComic();announce('重新集結・最強的約定','stage',1400)}
 const novel=me?.last&&lastFeedback!==s.game+':'+me.last.number;
 if(novel){lastMove=me.last.counter||me.last.usedSkill||me.last.unlock||me.skill||'咒力打擊';heroLevel=me?.avatar==='gojo'?Math.max(0,s.skills.findIndex(k=>k.name===me.skill)):0}
 const transformed=s.stage>lastStage;visualStage=s.stage;
 $('bossName').textContent='兩面宿儺';$('stage').textContent='0'+visualStage+'・'+stageNames[visualStage-1];
 if(!final||s.won){
  if(novel){const l=me.last;closeComic();announce(l.yes?(l.black?'黑閃・連續三擊':lastMove+' ＋'+l.damage):lastMove+'・HP −'+l.lost,l.black?'black':l.yes?'hit':'enemy',1650);
   if(!solo&&!final&&!transformed&&prefs.autoStory){if(l.unlock)afterBattle(()=>playCut(heroArt(heroLevel),'五條悟',heroLevel===4?'領域展開，無量空處。':l.unlock+'！','術式覺醒',2400),1650);
   else if(!l.yes&&me.hp===0)afterBattle(()=>playCut('sukuna'+s.stage,'宿儺','還沒結束吧？','術師倒下・可轉生',2500),1650)}
  }else if(teacher&&was&&s.round>was.round){lastMove=s.lastHit?.skill||'咒力打擊';heroAvatar=s.lastHit?.avatar||'gojo';closeComic();announce(s.lastHit?.yes===0?lastMove:(s.lastHit?.black?'黑閃・':'')+'全場命中 ＋'+Math.max(1,s.hits-was.hits),s.lastHit?.yes===0?'enemy':s.lastHit?.black?'black':'hit',1650)}
  else if(!solo&&transformed)announce('宿儺・'+stageNames[s.stage-1],'stage',1600)
 }
 if(!solo&&transformed&&!final&&prefs.autoStory){if(!novel&&!(teacher&&was&&s.round>was.round))announce('宿儺・'+stageNames[s.stage-1],'stage',1600);afterBattle(()=>storyScene(s.stage),1750)}
 if(me?.last)lastFeedback=s.game+':'+me.last.number;
 if(!final&&me&&(me.rebirth>lastRebirth||was?.you?.hp===0&&me.hp>0)){lastRebirth=me.rebirth;closeComic();announce('轉生・'+avatarName(me.avatar),'revive',1700);if(prefs.autoStory&&me.avatar!==was?.you?.avatar)afterBattle(()=>nextRelay(s),1450)}
 else if(me&&was?.you?.hp===0&&me.hp>0&&me.avatar==='yuji'){announce('虎杖・再次站起','revive',1600)}
 if(!was&&!final&&s.stage===1&&!solo&&prefs.autoStory&&!me?.last){announce('最強之戰・集結','stage',1200);afterBattle(()=>sequence(storyFrames[0],chapters[0].title),1250)}
 if(!solo&&final&&was?.phase!=='end'&&prefs.autoStory){if(s.won){if(!novel&&!(teacher&&was&&s.round>was.round))announce('勝利・共同戰果','stage',1400);afterBattle(()=>playCut(art.victory?'victory':'gojo1','五條悟','全班完成了最後一擊，這一戰是大家的勝利！','終章・共同的勝利',6500),1750)}else playCut('gojo2','五條悟','今天的戰鬥到此，帶著經驗再戰。','終章・戰鬥結算',3800)}
 lastStage=s.stage;renderRoster();renderStages();if(!solo)renderStory(s);else if(!campaign)$('storyOpen').hidden=true;updateHUD(s);if(campaign)updateCampaign(s,was);syncScore();
}
function esc(x){return String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function announce(msg,type,duration){
 const isAttack=['hit','black','enemy'].includes(type);
 selectedMotion=isAttack?resolveMotion(type):null;const key=selectedMotion||'melee';
 if(isAttack){duration=moves[key][0]*(demoRunning?demoSpeed:1);syncScore();score.impact(key,duration,moves[key][1])}
 combatToken++;fx=type;sceneType=type;sceneStarted=performance.now();eventUntil=sceneStarted+duration;$('eventBanner').textContent=msg;const token=combatToken;
 $('hitWord').textContent='';
 if(isAttack&&!demoRunning){
  const word=type==='black'?(heroAvatar==='yuji'?'黑閃':'黑閃・'+lastMove):type==='enemy'?lastMove.replace('宿儺・',''):lastMove;
  setTimeout(()=>{if(token!==combatToken)return;
   const el=$('hitWord');el.textContent=word;el.style.color=type==='enemy'?'#ffb6b6':'#fff';
   if(!reduce)el.animate([{opacity:0,translate:'0 12px',scale:.88},{opacity:1,translate:'0 0',scale:1,offset:.16},{opacity:1,offset:.72},{opacity:0,translate:'0 -12px'}],{duration:duration*.53});
  },duration*Math.max(.06,moves[key][1]-.25));
  setTimeout(()=>{if(token===combatToken)$('hitWord').textContent=''},duration*.9)
 }
 setTimeout(()=>{if(token===combatToken&&!demoRunning)$('eventBanner').textContent=state?.phase==='end'?(state.won?'全場勝利':'戰鬥已結算'):campaign?battlePrompt():'雙方對峙・準備下一擊'},duration+60)}
function afterBattle(fn,ms){const token=combatToken;setTimeout(()=>{if(token===combatToken&&prefs.autoStory&&!modal.open)fn()},Math.max(ms,eventUntil-performance.now()+55))}
function renderLearning(s,me,teacher){let units=s.unitStats||[],sum=s.round?Math.round(s.hits/s.round*100):0;const unitCards=units.length?units.map(u=>{const rate=u.total?Math.round(u.correct/u.total*100):0;return '<div class="unitResult"><div><b>'+esc(u.unit)+'</b><span>'+u.correct+'/'+u.total+' · '+rate+'%</span></div><div class="unitTrack"><i style="width:'+rate+'%"></i></div></div>'}).join(''):'<p class="muted">沒有可用的單元作答統計。</p>';let individual=me?'<div class="gradeBadge"><span>個人咒術師評鑑</span><strong>'+esc(me.rank)+'</strong><div>'+me.correct+' 題答對 · '+me.accuracy+'% 正確率 · 轉生 '+me.rebirth+' 次</div></div>':'<div class="gradeBadge"><span>全班學習總結</span><strong>'+sum+'% 正確率</strong><div>'+s.hits+' 題答對 · '+(s.round-s.hits)+' 題待再練習</div></div>';
 let weakness=units.filter(u=>u.total).sort((a,b)=>a.correct/a.total-b.correct/b.total)[0],hint=weakness?(weakness.correct/weakness.total<.8?'建議再練習：'+weakness.unit+'。':'已作答單元表現穩定，可進一步挑戰變化題。'):'完成更多題目即可累積學習紀錄。';
 $('learningReport').innerHTML=individual+'<h3>單元學習結果</h3>'+unitCards+'<p class="learnHint">'+esc(hint)+'</p><details class="rankRules"><summary>咒術師評級依據（本次遊戲）</summary><p>特級：20 題且 90% 以上；一級：15 題且 80% 以上；準一級：10 題且 70% 以上；二級：6 題且 60% 以上；三級：至少答對 3 題；四級：已作答但未達三級。尚未作答為見習。</p></details>'}
function renderRoster(){let ps=state?.players||[];$('onlineCount').textContent=(state?.online||0)+' / 300';$('roster').innerHTML=ps.length?ps.map(p=>'<div class="fighter '+(p.hp<=0?'fallen':p.online?'active':'')+'"><b>'+p.seat+'</b><span class="state">'+(p.hp<=0?'陣亡':!p.online?'離線':'答對 '+p.correct)+'</span><div class="health"><i style="width:'+p.hp+'%"></i></div></div>').join(''):'<div class="emptyRoster">等候匿名術師連線。最多 300 位同場，不需代碼或座號。</div>';$('battlelog').innerHTML=(state?.log||[]).map(x=>'<div>R'+String(x.round).padStart(2,'0')+'　命中 '+x.good+'　傷害 '+x.total+'　未命中 '+x.miss+'</div>').join('')}
function enlarge(key,title){
 const img=$('fullPage');img.src=art[mangaKey(key)];img.alt=title;$('artTitle').textContent=title;
 $('artViewer').showModal()
}
$('artClose').onclick=()=>$('artViewer').close();
$('victoryCrop').onclick=()=>enlarge('victory','終章・共同的勝利');
$('demoGallery').onclick=()=>{holdDemo();$('stagesOpen').click()};
$('demoStory').onclick=()=>{holdDemo();renderStory({stage:4,phase:'end',won:true});$('storyOpen').click()};
function holdDemo(){paused=true;demoToken++;$('playAll').textContent='自動輪播'}
let cardsKey='';
function renderStages(){
 const gates=state?.gates||DEFAULT_GATES,mode=state?.gateMode||'any';
 const key=JSON.stringify([visualStage,gates,mode,lateForm()]);if(cardsKey===key)return;cardsKey=key;
 $('stageCards').innerHTML=stageNames.map((x,i)=>{
  const current=visualStage===i+1;
  return '<button data-portrait="'+i+'" class="stageCard '+(current?'current':'')+'" aria-label="放大'+esc(x)+'"><img class="stagePortrait" src="'+art[lateForm()&&i>=2?'bossCut'+(i+1):duelArt(i+1)]+'" alt=""><span class="stageInfo"><span class="stageNo">0'+(i+1)+(current?'<small>當前</small>':'')+'</span><b>'+esc(x)+'</b><strong>'+(i===0?'起始':esc(gateText(gates[i-1],mode)))+'</strong><span class="counterList">'+enemySets[i].map(k=>enemyNames[k]).join('、')+'</span></span></button>'
 }).join('');
 for(const b of $('stageCards').children)b.onclick=()=>enlarge(lateForm()&&+b.dataset.portrait>=2?'bossCut'+(+b.dataset.portrait+1):duelArt(+b.dataset.portrait+1),stageNames[+b.dataset.portrait])
}
const chapters=[
{title:'序章・最強的約定',a:'會贏哦。',b:'讓我見識一下吧。',desc:'12 月 24 日，新宿。五條悟抵達戰場，數學術師集結。答對題目，發動第一道咒力打擊。',art:'gojo1',enemy:'sukuna1',need:0},
{title:'第二幕・領域對決',a:'你才是挑戰者。',b:'有意思，來吧。',desc:'全場累積 100 次有效命中，開放式領域從外側斬開結界。五條調整結界條件，尋找反擊的瞬間。',art:'gojo2',enemy:'sukuna2',need:100},
{title:'第三幕・三方合圍',a:'術式順轉、術式反轉。',b:'那我也拿出全力。',desc:'200 次命中，魔虛羅逐漸適應無下限。宿儺放出顎吐，三面夾擊五條。',art:'gojo3',enemy:'sukuna3',need:200},
{title:'終幕・最後一擊',a:'領域展開，無量空處。',b:'伏魔御廚子！',desc:'250 次命中，宿儺將斬擊擴展到空間。全班趕在最後一擊之前完成共同目標，就能解鎖共鬥勝利結局。',art:'gojo4',enemy:'sukuna4',need:250}
];
function avatarName(a){if(a==='sukuna')return '兩面宿儺';if(a==='light')return '天使・來栖華';if(a==='yutajo')return '乙骨・五條型態';return a==='yuta'?'乙骨憂太':a==='yuji'?'虎杖悠仁':'五條悟'}
function avatarCut(a,level){if(a==='yutajo')return 'gojo4';return a==='yuta'?'yutaCut':a==='yuji'?'yujiCut':heroArt(level)}
function renderRebirth(s){if(relay(s))return;$('relayArt').hidden=true;let me=s.you,limit=s.reviveLimit||5,n=me.rebirth+1;
 const second=n===limit-1,final=n===limit,after=n>limit;
 $('deadTitle').textContent=after?'最後的術師倒下':final?'最終轉生・虎杖悠仁':second?'轉生分歧・選擇術師':'術師陣亡';
 $('deadDesc').textContent=after?(s.finalRecovery?'虎杖可以恢復 HP 繼續作答，不再增加轉生次數。':'轉生次數已用完，等待老師結算。'):final?'最後一次轉生固定為虎杖，解鎖神秘農家樂・領域展開。':second?'選擇保留五條悟的術式，或者轉生為乙骨憂太並召喚里香。答對數與全場戰績均保留。':'轉生恢復 100 HP，答對數與解鎖術式保留。剩餘 '+(limit-me.rebirth)+' 次。';
 $('rebirth').textContent=after?'虎杖再次站起':final?'轉生・虎杖悠仁':second?'維持五條悟':'轉生・五條悟';show('rebirth',!after||s.finalRecovery);show('rebirthYuta',second);}
function heroArt(level){return level>=4?'gojo4':level>=3?'gojo3':level>=1?'gojo2':'gojo1'}
const storyFrames=[
 [['gojo1','五條悟','會贏哦。'],['sukuna1','兩面宿儺','最強？就讓我看看你真正的實力。'],['gojo2','五條悟','你們先解開術式，我來打開戰線。'],['gojo1','五條悟','每一題都是一擊，就從第一題開始吧。']],
 [['scene4','兩面宿儺','伏魔御廚子。這裡沒有封閉的外殼。'],['gojo4','五條悟','領域展開，無量空處。'],['gojo2','五條悟','外側會被打破，那就縮小結界。'],['fightCounter','兩面宿儺','領域交鋒的同時，適應也在進行。']],
 [['scene2','兩面宿儺','法陣每轉一次，就更接近破解無下限。'],['fightBlue','五條悟','先用蒼壓縮距離。'],['fightRed','五條悟','赫會從後方繞回來。'],['fightBlack','五條悟','趁現在，黑閃！']],
 [['sukuna2','兩面宿儺','魔虛羅已經示範了斬斷空間的方法。'],['s6','兩面宿儺','不會讓你有機會把蒼和赫合在一起。'],['gojo3','五條悟','讓蒼和赫在上空碰撞。'],['fightPurple','共鬥分歧','虛式・茈！下一道斬擊將改變戰局，讓同伴接上最後一棒。']]
];
let cutAdvance=null;
function duelArt(stage){return ['bossCut1','bossCut2','s6','s3'][stage-1]}
function mangaKey(key){const m=/^sukuna([1-4])$/.exec(key);return m?duelArt(+m[1]):key}
function lateForm(){return playingEvent<0&&heroAvatar!=='gojo'&&visualStage>=3}
function rivalArt(){return lateForm()?'bossCut'+visualStage:'sukuna'+visualStage}
function bgArt(key){const resolved=mangaKey(key);return 'url("'+(art[resolved]||art.gojo1)+'")'}
function reactionKey(key,speaker){if(key==='victory')return 'gojo4';if(speaker.includes('宿儺'))return avatarCut(heroAvatar,heroLevel);return 'sukuna'+Math.min(4,Math.max(1,state?.stage||visualStage||1))}
function sequence(frames,chapter,manual=false){let n=0;const play=()=>{let f=frames[n++];let sceneIndex=storyFrames.indexOf(frames);let key=sceneIndex>=0?pageArt[sceneIndex][n-1]:f[0];playCut(key,f[1],f[2],chapter,Math.max(3600,Math.min(7000,1900+f[2].length*135)),{step:n,total:frames.length,auto:false,manual});const stamp=cutToken;cutAdvance=n<frames.length?play:null;$('cutNext').textContent=n<frames.length?'下一格':'返回戰鬥';if(!manual)setTimeout(()=>{if(cutToken!==stamp)return;if(cutAdvance)cutAdvance();else closeComic()},Math.max(3600,Math.min(7000,1900+f[2].length*135))+150)};play()}
function closeComic(){cutToken++;cutAdvance=null;show('cutin',false);syncScore()}
function playCut(key,speaker,line,chapter,duration=2600,progress=null){
 leaveModal();const seq=++cutToken;cutAdvance=null;
 const el=$('cutin'),enemy=speaker.includes('宿儺');const special=key==='victory';el.classList.toggle('sceneShot',key.startsWith('scene')||key.startsWith('fight'));
 el.classList.toggle('enemyCut',enemy);el.classList.toggle('victoryCut',special);el.classList.toggle('oneShot',!progress);
 $('cutArt').style.backgroundImage=bgArt(key);$('cutReaction').style.backgroundImage=bgArt(reactionKey(key,speaker));
 $('cutSpeaker').textContent=speaker;$('cutMainName').textContent=speaker;$('cutRole').textContent=special?'終章・勝負已定':enemy?'首領・咒靈側':'術師・共鬥側';$('cutLine').textContent=line;el.classList.toggle('longLine',line.length>22);el.classList.toggle('shortLine',line.length<=7);$('cutChapter').textContent=chapter;
 $('reactionName').textContent=enemy?avatarName(heroAvatar):'兩面宿儺';
 $('cutProgress').textContent=progress?(progress.manual?'閱讀分鏡　':'漫畫分鏡　')+progress.step+' / '+progress.total:'戰鬥演出';
 $('cutDots').innerHTML=progress?Array.from({length:progress.total},(_,i)=>'<i class="'+(i+1<=progress.step?'lit':'')+'"></i>').join(''):'';
 $('cutNext').textContent='返回戰鬥';show('cutin',true);syncScore();el.style.animation='none';void el.offsetWidth;el.style.animation='';
 if(progress?.auto!==false)setTimeout(()=>{if(seq===cutToken)closeComic()},duration)
}
$('closeCut').onclick=closeComic;$('cutNext').onclick=()=>{if(cutAdvance)cutAdvance();else closeComic()};
document.addEventListener('keydown',e=>{if(!document.querySelector('dialog[open]')&&e.key==='Escape'&&!$('cutin').classList.contains('hidden'))closeComic()});
function storyScene(k){if(!prefs.autoStory)return;const c=chapters[k-1];sequence(storyFrames[k-1],c.title)}
$('replayStory').onclick=()=>{combatToken++;let c=chapters[readingChapter];sequence(storyFrames[readingChapter],c.title,true);$('arena').scrollIntoView({behavior:'smooth',block:'nearest'})};
const sceneNotes=['12月24日　新宿','領域交鋒','十種影法術','最後一擊'];
const pageArt=[['scene1','sukuna1','gojo1','fightPunch'],['scene4','gojo4','gojo2','fightCounter'],['scene2','fightBlue','fightRed','fightBlack'],['sukuna2','s6','gojo3','fightPurple']];
let readingIndex=0,readingChapter=-1;
function buildStoryPage(index,chosen=0){const frames=storyFrames[index];readingChapter=index;readingIndex=chosen;const f=frames[chosen],key=pageArt[index][chosen]||f[0];const panel=$('storyStrip');panel.dataset.chapter=String(index+1);
 const side=f[1].includes('宿儺')?'antagonist':'protagonist';
 const picture='<img class="comicPicture" src="'+art[mangaKey(key)]+'" alt="">';
 panel.innerHTML='<button class="comicPanel '+side+'" aria-label="放大第 '+(chosen+1)+' 格">'+picture+'</button><div class="comicLetter"><b class="letterSpeaker">'+esc(f[1])+'</b><span>'+esc(f[2])+'</span></div>';
 panel.querySelector('button').onclick=()=>enlarge(key,chapters[index].title+'　／　0'+(chosen+1));
 $('storyPageNav').innerHTML=frames.map((_,j)=>'<button data-frame="'+j+'" class="'+(j===chosen?'selected':'')+'" aria-pressed="'+(j===chosen)+'"><img src="'+art[mangaKey(pageArt[index][j])]+'" alt=""><b>0'+(j+1)+' '+['開場','交鋒','術師','推進'][j]+'</b></button>').join('');
 $('storyPageNav').querySelectorAll('[data-frame]').forEach(b=>b.onclick=()=>{
  const j=Number(b.dataset.frame);
  buildStoryPage(index,j);
  $('storyPageNav').children[j].focus({preventScroll:true});
  const fit=()=>{
   if(!modal.open||$('storyPanel').hidden)return;
   const y=$('storyStrip').getBoundingClientRect().top-modal.getBoundingClientRect().top;
   if(y<12)modal.scrollTop+=y-18;
  };
  fit();requestAnimationFrame(fit);
 });
}
function renderStory(s){const i=(s?.stage||1)-1,gates=s?.gates||DEFAULT_GATES,mode=s?.gateMode||'any',k=(s?.game||0)+':'+i+JSON.stringify(gates)+mode+(s?.you?.avatar||'gojo')+(s?.phase||'');if(k===panelStoryKey)return;panelStoryKey=k;const c=chapters[i];$('storyTitle').textContent=c.title;$('chapterIndex').textContent='第 '+String(i+1).padStart(2,'0')+' 幕 / 04';$('storyDesc').textContent=(i?('變身條件：'+gateText(gates[i-1],mode)+'。 '):'')+(i?c.desc.replace(/^.*?[，。]/,''):c.desc);buildStoryPage(i,readingChapter===i?readingIndex:0);
 $('storyNarrative').innerHTML=((s?.you?.avatar==='yuta'||s?.you?.avatar==='yuji')?'<button id="branchReplay" class="branchReplay" style="--branch-image:'+bgArt(s.you.avatar==='yuta'?'yutaCut':'yujiCut').replace(/"/g,"'")+'"><span>轉生支線</span><b>'+avatarName(s.you.avatar)+'</b><small>重看劇情</small></button>':'')+(s?.phase==='end'?'<div class="endingNote"><b>終章・共同的戰果</b><p>所有術師的作答、修正、堅持與轉生，都是這一戰的故事。</p></div>':'');
 if(s?.won){
  const btn=document.createElement('button');btn.className='endingArt';btn.innerHTML='<img src="'+art.victory+'" alt="">終章・放大勝利結局';
  btn.onclick=()=>enlarge('victory','終章・共同的勝利');$('storyNarrative').append(btn)
 }
 if($('branchReplay'))$('branchReplay').onclick=()=>{const y=s.you.avatar;sequence(y==='yuta'?[['yutaCut','乙骨憂太','里香，借我力量。'],['yutaCut','乙骨憂太','完全顯現，我們一起守護同伴。']]:[['yujiCut','虎杖悠仁','最後的接力，交給我。'],['yujiCut','虎杖悠仁','領域展開，神秘農家樂！']],'轉生支線',true);$('arena').scrollIntoView({behavior:'smooth',block:'center'})};
 $('chapterRail').innerHTML=chapters.map((x,j)=>'<button class="chapter '+(i===j?'current':i>j?'done':'')+'" data-chapter="'+j+'" '+(j>i?'disabled':'')+'><strong>'+['序章','第二幕','第三幕','終幕'][j]+'</strong>'+(j===0?'起始':esc(gateText(gates[j-1],mode)))+'</button>').join('');$('chapterRail').querySelectorAll('button').forEach(b=>b.onclick=()=>{const j=+b.dataset.chapter;const v=chapters[j];$('storyTitle').textContent=v.title;$('chapterIndex').textContent='第 0'+(j+1)+' 幕 / 04';$('storyDesc').textContent=j===i?chapters[i].desc.replace(/^.*?，/,''):v.desc.replace(/^.*?，/,'');buildStoryPage(j,0);for(const el of $('chapterRail').children)el.classList.toggle('current',el===b);modal.scrollTop=0})
}
function updateHUD(s){const me=s?.you;const formNames=['六眼・戰鬥準備','術式順轉・蒼','術式反轉・赫','虛式・茈','領域展開'];if(me){heroAvatar=me.avatar||'gojo';heroLevel=me.avatar==='gojo'?Math.max(0,s.skills.findIndex(k=>k.name===me.skill)):0;$('heroName').textContent=avatarName(heroAvatar)+' / 術師側';$('gojoForm').textContent=heroAvatar==='yutajo'?'六眼・無下限':heroAvatar==='yuta'?'里香・完全顯現':heroAvatar==='yuji'?'逕庭拳・黑閃':formNames[heroLevel];$('heroMeter').textContent='HP '+me.hp+' / 100 · '+me.streak+' 連擊 · 轉生 '+me.rebirth+'/'+s.reviveLimit}else{const high=Math.max(0,...(s?.players||[]).map(p=>p.correct||0));heroAvatar=s.lastHit?.avatar||'gojo';heroLevel=high>=10?4:high>=7?3:high>=4?2:high>=2?1:0;$('heroName').textContent=avatarName(heroAvatar)+' / 全體共鬥';$('gojoForm').textContent=heroAvatar==='yutajo'?'六眼・無下限':heroAvatar==='yuta'?'里香・完全顯現':heroAvatar==='yuji'?'逕庭拳・黑閃':formNames[heroLevel]+'・共鬥';$('heroMeter').textContent=(s?.online||0)+' 位在線'}$('enemyForm').textContent=stageNames[(s?.stage||1)-1];$('enemyMeter').textContent=(s?.hits||0)+' 次全場命中';$('fighterHUD').querySelector('.heroHUD').style.setProperty('--hudPortrait',bgArt(avatarCut(heroAvatar,heroLevel)));$('fighterHUD').querySelector('.enemyHUD').style.setProperty('--hudPortrait',bgArt(rivalArt()));$('heroBadge').style.backgroundImage=bgArt(avatarCut(heroAvatar,heroLevel));$('heroBadgeName').textContent=avatarName(heroAvatar);$('heroBadgeMode').textContent=$('gojoForm').textContent;show('heroHpMini',!!me);if(me)$('heroHpMini').textContent='HP '+me.hp+' · '+me.streak+'連擊';$('bossBadge').style.backgroundImage=bgArt(rivalArt())}
function renderSkills(s){if(!s?.you)return;const me=s.you;let max=0;s.skills.forEach((k,i)=>{if(k.need<=me.correct)max=i});if(selectedSkill>max)selectedSkill=-1;const active=selectedSkill<0?max:selectedSkill;$('autoSkill').textContent=selectedSkill<0?'自動最強 ✓':'切回自動最強';$('skillGrid').style.gridTemplateColumns='repeat('+s.skills.length+',minmax(0,1fr))';$('skillGrid').innerHTML=s.skills.map((k,i)=>'<button class="skill '+(me.correct<k.need?'locked ':i===active?'selected ':'')+'" title="'+esc(k.name)+'" data-skill="'+i+'" '+(me.correct<k.need?'disabled':'')+'><b>'+(k.icon||skillIcons[i])+'</b><span>'+esc(k.name)+'</span><small>'+(me.correct>=k.need?k.damage+' 基礎傷害':k.need+' 答對')+'</small></button>').join('');$('skillGrid').querySelectorAll('button').forEach(b=>b.onclick=()=>{selectedSkill=+b.dataset.skill;renderSkills(state)});$('skillHint').textContent='下一題：'+s.skills[active].name+'（答對後發動）'}
$('autoSkill').onclick=()=>{selectedSkill=-1;renderSkills(state)};

/* LIVE 2D FIGHTING CHOREOGRAPHY. A shared world, independent animated
   combatants, contact and recovery. Manga illustrations are only story cuts. */
const art={"light":"./assets/light.webp","guard":"./assets/guard.webp","sealerCast":"./assets/sealerCast.webp","changeCast":"./assets/changeCast.webp","judgeCast":"./assets/judgeCast.webp","alloyCast":"./assets/alloyCast.webp","rootCast":"./assets/rootCast.webp","swarmCast":"./assets/swarmCast.webp","deepCast":"./assets/deepCast.webp","stormCast":"./assets/stormCast.webp","lightCast":"./assets/lightCast.webp","guardCast":"./assets/guardCast.webp","rail":"./assets/rail.webp","trial":"./assets/trial.webp","ruins":"./assets/ruins.webp","dawn":"./assets/dawn.webp","storm":"./assets/storm.webp","sealer":"./assets/sealer.webp","change":"./assets/change.webp","judge":"./assets/judge.webp","alloy":"./assets/alloy.webp","root":"./assets/root.webp","swarm":"./assets/swarm.webp","deep":"./assets/deep.webp","yuji":"./assets/yuji.webp","yuta":"./assets/yuta.webp","fightBlue":"./assets/fightBlue.webp","fightRed":"./assets/fightRed.webp","fightPurple":"./assets/fightPurple.webp","fightBlack":"./assets/fightBlack.webp","fightYuji":"./assets/fightYuji.webp","fightRika":"./assets/fightRika.webp","fightPunch":"./assets/fightPunch.webp","fightCounter":"./assets/fightCounter.webp","gojo1":"./assets/gojo1.webp","gojo2":"./assets/gojo2.webp","gojo3":"./assets/gojo3.webp","gojo4":"./assets/gojo4.webp","yutaCut":"./assets/yutaCut.webp","yujiCut":"./assets/yujiCut.webp","victory":"./assets/victory.webp","scene1":"./assets/scene1.webp","scene2":"./assets/scene2.webp","scene4":"./assets/scene4.webp","bossCut1":"./assets/bossCut1.webp","bossCut2":"./assets/bossCut2.webp","bossCut3":"./assets/bossCut3.webp","bossCut4":"./assets/bossCut4.webp","sukuna1":"./assets/sukuna1.webp","sukuna2":"./assets/sukuna2.webp","sukuna3":"./assets/sukuna3.webp","sukuna4":"./assets/sukuna4.webp","city":"./assets/city.webp","pose2":"./assets/pose2.webp","pose3":"./assets/pose3.webp","pose4":"./assets/pose4.webp","pose5":"./assets/pose5.webp","g1":"./assets/g1.webp","g2":"./assets/g2.webp","g3":"./assets/g3.webp","g4":"./assets/g4.webp","g5":"./assets/g5.webp","g6":"./assets/g6.webp","s1":"./assets/s1.webp","s2":"./assets/s2.webp","s3":"./assets/s3.webp","s4":"./assets/s4.webp","s5":"./assets/s5.webp","s6":"./assets/s6.webp","l1":"./assets/l1.webp","l2":"./assets/l2.webp","l3":"./assets/l3.webp","l4":"./assets/l4.webp","l5":"./assets/l5.webp","l6":"./assets/l6.webp","yuta1":"./assets/yuta1.webp","yuta2":"./assets/yuta2.webp","yuji1":"./assets/yuji1.webp","yuji2":"./assets/yuji2.webp"},spriteMeta={"g1":{"ax":0.476,"h":0.982},"g2":{"ax":0.135,"h":0.892},"g3":{"ax":0.448,"h":0.955},"g4":{"ax":0.448,"h":0.963},"g5":{"ax":0.809,"h":0.976},"g6":{"ax":0.452,"h":1},"s1":{"ax":0.541,"h":0.933},"s2":{"ax":0.862,"h":0.812},"s3":{"ax":0.582,"h":0.949},"s4":{"ax":0.518,"h":0.992},"s5":{"ax":0.456,"h":1},"s6":{"ax":0.523,"h":0.998},"l1":{"ax":0.535,"h":0.972},"l2":{"ax":0.87,"h":0.857},"l3":{"ax":0.517,"h":0.956},"l4":{"ax":0.504,"h":0.99},"l5":{"ax":0.532,"h":0.98},"l6":{"ax":0.49,"h":1},"yuta1":{"ax":0.47,"h":1},"yuta2":{"ax":0.35,"h":1},"yuji1":{"ax":0.513,"h":1},"yuji2":{"ax":0.429,"h":1},"pose1":{"ax":0.441,"h":1},"pose2":{"ax":0.351,"h":1},"pose3":{"ax":0.263,"h":1},"pose4":{"ax":0.495,"h":1},"pose5":{"ax":0.516,"h":1},"yuta":{"ax":0.499,"h":1},"yuji":{"ax":0.481,"h":1},"sukuna1":{"ax":0.581,"h":1},"sukuna2":{"ax":0.42,"h":1},"sukuna3":{"ax":0.395,"h":1},"sukuna4":{"ax":0.463,"h":1},"lightCast":{"ax":0.5,"h":0.91},"judge":{"ax":0.535,"h":1},"alloy":{"ax":0.498,"h":0.98},"sealer":{"ax":0.51,"h":1},"sealerCast":{"ax":0.53,"h":0.92},"judgeCast":{"ax":0.566,"h":0.911},"changeCast":{"ax":0.56,"h":0.837},"alloyCast":{"ax":0.523,"h":0.915},"rootCast":{"ax":0.548,"h":0.727},"swarmCast":{"ax":0.603,"h":0.908},"deepCast":{"ax":0.48,"h":0.992}},sprites={};
// A role shares one image across the reader, thumbnails and combat. Replacement
// images never leave this browser. Clearing one restores the bundled drawing.
const sets10=['rail','rail','rail','ruins','trial','ruins','ruins','ruins','ruins','dawn',null,'dawn'];
const castSlots={root:'花御',sealer:'羂索',change:'真人',judge:'日車寬見',swarm:'黑沐死',alloy:'萬',light:'天使・來栖華',guard:'魔虛羅',storm:'嵌合獸・顎吐'};
const primaryCast={0:'root',1:'sealer',2:'change',4:'judge',5:'swarm',8:'alloy',9:'light'};
const references=[
 [10,'澀谷站地下月台','花御以領域展延迎擊。離開展延、切回生得術式的瞬間成了弱點。'],
 [11,'封印五條','羂索借用夏油傑的身體，在五條面前啟動獄門疆。'],
 [15,'虎杖與真人','真人的無為轉變能改變靈魂的形狀，連自己的手臂也能變成利刃。'],
 [16,'虎杖的死刑執行人','乙骨持刀追捕虎杖，里香在追逐戰後段現身。'],
 [19,'東京第 1 結界','日車是律師。他的領域「誅伏賜死」以審判決定處分。失去咒力的虎杖必須靠肉身應戰。'],
 [20,'仙台結界','特級咒靈黑沐死操縱蟑螂群，並以咒具「爛生刀」攻擊。'],
 [24,'被遺忘的束縛','宿儺藉「契闊」掌控虎杖的身體，趁伏黑動搖時轉移。'],
 [24,'蜘蛛之絲','虎杖與真希靠近宿儺，宿儺將「捌」作用在地面上。'],
 [25,'構築術式','萬先用液態金屬構築蟲鎧，接著製造真球。宿儺以十種影法術應對。'],
 [25,'獄門疆・裏','天使和來栖華共用一具身體。這次的目標是消除封印五條的術式。'],
 [25,'日本海溝','獄門疆的正面被置於海底。遊戲用原創深海咒靈表現這段封鎖。'],
 [25,'十二月二十四日','虎杖和同伴為老師送行，接下來才是新宿決戰。']
];
const originals=Object.fromEntries(Object.keys(castSlots).map(k=>[k,art[k]]));
const privateArt=new Set();
// Reuse the fighting artwork for the HUD. Each focal point is the centre of a face.
const focusMap={sealer:[.43,.15,3.45],change:[.378,.151,3.42],judge:[.5,.143,3.5],alloy:[.461,.138,3.6],light:[.55,.159,2.7],root:[.293,.274,2.55],swarm:[.343,.31,2.65],deep:[.277,.273,2.65],yuji:[.65,.153,2.85]};
function focusPortrait(id,k){
 const style=$(id).style,point=!privateArt.has(k)&&focusMap[k];
 if(!point){style.backgroundSize='';style.backgroundPosition='';return}
 const [x,y,zoom]=point,scaleY=zoom*(k==='light'||k==='yuji'?1.41:1.08);
 const offset=(v,f)=>Math.max(0,Math.min(100,(v*f-.5)/(f-1)*100));
 style.backgroundSize=zoom*100+'% auto';
 style.backgroundPosition=offset(x,zoom)+'% '+offset(y,scaleY)+'%'
}
function shadowCredit(i){
 const k=primaryCast[i];
 if(k&&!privateArt.has(k))return '原創立繪';
 if(k)return '自選立繪';
 return i===10?'原創咒靈':''
}
const trialVolumes={10:'4856001361007412094',11:'4856001361007397252',15:'4856001361007408801',16:'4856001361007430414',19:'4856001361007508215',20:'4856001361007503474',24:'14079602755257866099',25:'16457704570603776609'};
function sourceNote(i){
 const [volume,heading,description]=references[i],url='https://www.shonenjump.com/j/rensai/_list/jujutsu/index'+(volume>20?'':volume>10?'_2':'_3')+'.html';
 return '<details class="sourceNote"><summary>原作對照　／　第 '+volume+' 卷</summary><b>'+heading+'</b><div>'+description+'</div><a href="'+url+'" target="_blank" rel="noopener noreferrer">單行本封面 ↗</a>　<a href="https://shonenjumpplus.com/volume/'+trialVolumes[volume]+'/trial" target="_blank" rel="noopener noreferrer">少年 Jump＋ 第 '+volume+' 卷試閱 ↗</a></details>'
}
function openCastStore(){
 return new Promise((resolve,reject)=>{
  const db=indexedDB.open('raid-local-art',1);
  db.onupgradeneeded=()=>db.result.createObjectStore('portraits');
  db.onsuccess=()=>resolve(db.result);db.onerror=()=>reject(db.error)
 })
}
async function writeCast(k,file){
 const db=await openCastStore();
 try{await new Promise((resolve,reject)=>{
  const tx=db.transaction('portraits','readwrite'),store=tx.objectStore('portraits');
  if(file)store.put(file,k);else store.delete(k);
  tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error)
 })}finally{db.close()}
}
function showCastSlot(){
 const k=$('portraits').value,local=privateArt.has(k);
 if(k==='light')plate(k);
 const url=art[k];
 $('portraitThumb').hidden=!url;
 if(url)$('portraitThumb').src=url;else $('portraitThumb').removeAttribute('src');
 $('restoreCast').disabled=!local;
 $('portraitNote').textContent=local?'已使用自選立繪':'目前使用原創立繪'
}
async function installCast(k,file){
 const link=file?URL.createObjectURL(file):originals[k],prev=art[k];
 const im=new Image();
 if(link){
  im.src=link;
  try{
   await im.decode();
   if(im.naturalWidth*im.naturalHeight>16000000||im.naturalWidth/im.naturalHeight>2)throw Error();
  }catch{if(file)URL.revokeObjectURL(link);throw Error('請選用有效的直式或方形圖片，並縮小至 1,600 萬像素以內。')}
  art[k]=link;sprites[k]=im;
 }else{delete art[k];delete sprites[k]}
 if(file)privateArt.add(k);else privateArt.delete(k);
 if(prev?.startsWith('blob:'))URL.revokeObjectURL(prev);
 if(playingEvent>=0&&primaryCast[playingEvent]===k){
   stageCast(playingEvent,heroAvatar);
   if(demoRunning)$('duelNotes').textContent=eventNote(playingEvent);
 }
 if(k===$('portraits').value)showCastSlot()
}
function eventNote(i){
 const tag=shadowCredit(i);
 return castNotes[i][3]+(tag?'　／　'+tag:'')
}
async function changeCast(file){
 const k=$('portraits').value;
 if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)){
  $('portraitNote').textContent='請使用 8 MB 以內的 PNG、JPG 或 WebP。';return
 }
 $('portraits').disabled=$('chooseCast').disabled=$('restoreCast').disabled=true;
 let note='';
 try{
  await installCast(k,file);
  try{await writeCast(k,file)}catch{note='僅在本次遊戲生效，瀏覽器無法寫入圖庫。'}
 }catch(e){note=e.message}
 finally{
  $('portraits').disabled=$('chooseCast').disabled=false;showCastSlot();
  if(note)$('portraitNote').textContent=note
 }
}
$('portraits').innerHTML=Object.entries(castSlots).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
$('portraits').onchange=showCastSlot;
$('chooseCast').onclick=()=>$('castFile').click();
$('castFile').onchange=e=>{const file=e.target.files[0];if(file)changeCast(file);e.target.value=''};
$('restoreCast').onclick=()=>changeCast(null);
$('castBook').ontoggle=()=>{
 if(!$('castBook').open)return;
 const k=primaryCast[playingEvent]||(demoRunning&&combatStyle()==='enemyAdapt'?'guard':demoRunning&&combatStyle()==='enemyPack'?'storm':null);
 if(k)$('portraits').value=k;
 showCastSlot()
};
(async()=>{
 const db=await openCastStore();
 const tx=db.transaction('portraits','readonly');
 for(const k of Object.keys(castSlots)){
  const request=tx.objectStore('portraits').get(k);
  request.onsuccess=()=>{if(request.result&&!privateArt.has(k))installCast(k,request.result).catch(()=>{})}
 }
 db.close()
})().catch(()=>{});

const cv=$('world'),ctx=cv.getContext('2d',{alpha:true});let currentLens=1,W=1,H=1,pixel=1,pan=0,targetPan=0,drag=false,lastX=0,framePending=false,lastMotion='';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)),ease=n=>{n=clamp(n,0,1);return n*n*(3-2*n)},lerp=(a,b,t)=>a+(b-a)*clamp(t,0,1);
function resize(){pixel=Math.min(2,devicePixelRatio||1);const r=cv.getBoundingClientRect();W=Math.max(1,r.width);H=Math.max(1,r.height);cv.width=Math.round(W*pixel);cv.height=Math.round(H*pixel);ctx.setTransform(pixel,0,0,pixel,0,0);requestFrame()}
new ResizeObserver(resize).observe(cv);resize();
cv.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;cv.setPointerCapture?.(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(drag){targetPan=clamp(targetPan+(e.clientX-lastX)/140,-1,1);lastX=e.clientX}});
cv.addEventListener('pointerup',()=>drag=false);cv.addEventListener('pointercancel',()=>drag=false);
$('cameraLeft').onclick=()=>targetPan=clamp(targetPan-.35,-1,1);$('cameraRight').onclick=()=>targetPan=clamp(targetPan+.35,-1,1);
$('cameraReset').onclick=()=>{targetPan=0;zoomTarget=1;$('zoomBtn').textContent='近景'};
$('zoomBtn').onclick=()=>{zoomTarget=zoomTarget===1?1.15:1;$('zoomBtn').textContent=zoomTarget===1?'近景':'全景'};
function ready(key){let im=sprites[key];return im?.complete&&im.naturalWidth?im:null}
function cover(key,w=W,h=H){const im=ready(key)||ready('scene1');if(!im)return;const f=Math.max(w/im.naturalWidth,h/im.naturalHeight),iw=im.naturalWidth*f,ih=im.naturalHeight*f;ctx.drawImage(im,(W-iw)/2,(H-ih)/2,iw,ih)}
function tone(color,alpha){ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.fillRect(0,0,W,H);ctx.restore()}
function gradientOrb(x,y,r,core,edge,alpha=1){ctx.save();ctx.globalAlpha=alpha;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.19,core);g.addColorStop(.48,edge);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
function ellipse(x,y,rx,ry,color,a=1){ctx.save();ctx.globalAlpha=a;ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.restore()}
function ring2d(x,y,r,col,a=1,w=2,sy=1){ctx.save();ctx.globalAlpha=a;ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.ellipse(x,y,r,r*sy,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
function spriteDraw(key,x,ground,height,opts={}){
 const im=ready(key)||ready(opts.fallback);if(!im)return;
 const m=(!privateArt.has(key)&&spriteMeta[key])||{ax:.5,h:1},h=Math.min(height*(m.h||1)*(opts.sy||1),(privateArt.has(key)||castSlots[key]||key.endsWith('Cast'))?W*.435/currentLens*im.naturalHeight/im.naturalWidth:Infinity),w=h*im.naturalWidth/im.naturalHeight*(opts.sx||1),ax=opts.mirror?1-(m.ax??.5):m.ax??.5;
 // Fit the rotated figure inside the visible aperture, including during close-ups.
 const theta=opts.tilt||0,cs=Math.cos(theta),sn=Math.sin(theta);
 const halfW=W*.49/currentLens,halfH=H*.49/currentLens;
 const limits=[-w*ax,w*(1-ax)].flatMap(dx=>[0,-h].map(dy=>[dx*cs-dy*sn,dx*sn+dy*cs]));
 const xs=limits.map(p=>p[0]),ys=limits.map(p=>p[1]),cx=W/2-pan*.035*W/currentLens;
 x=clamp(x,cx-halfW-Math.min(...xs),cx+halfW-Math.max(...xs));
 ground=clamp(ground,H/2-halfH-Math.min(...ys),H/2+halfH-Math.max(...ys));
 ctx.save();ctx.translate(x,ground+1);ctx.scale(1,.22);let rr=Math.max(20,height*.18),shadow=ctx.createRadialGradient(0,0,0,0,0,rr);shadow.addColorStop(0,'#03040ba0');shadow.addColorStop(.58,'#03040b55');shadow.addColorStop(1,'transparent');ctx.fillStyle=shadow;ctx.fillRect(-rr,-rr,2*rr,2*rr);ctx.restore();
 // Wet street reflection under the feet.
 ctx.save();ctx.beginPath();ctx.rect(0,ground+1,W,Math.max(0,H-ground));ctx.clip();ctx.globalAlpha=.14;ctx.translate(x,ground+2);ctx.scale(opts.mirror?-1:1,-.27);ctx.drawImage(im,-w*(m.ax??.5),-h,w,h);ctx.restore();
 ctx.save();ctx.translate(x,ground);ctx.rotate(opts.tilt||0);if(opts.mirror)ctx.scale(-1,1);ctx.globalAlpha=opts.alpha??1;if(playingEvent>=0&&!opts.flash)ctx.filter='saturate(.95) contrast(1.035)';if(opts.flash)ctx.filter='brightness(1.26) saturate(1.25)';ctx.drawImage(im,-w*(m.ax??.5),-h,w,h);ctx.restore()
}
function heroSprite(pose){
 if(heroAvatar==='yuta')return pose==='idle'||pose==='block'?'yuta1':'yuta2';
 if(heroAvatar==='yuji')return pose==='idle'||pose==='block'?'yuji1':'yuji2';
 const map={idle:'g1',dash:'g2',punch:'g3',block:'g4',recoil:'g5',cast:'g6'};
 if(pose==='idle'&&heroLevel>=4&&ready('pose4'))return 'pose4';
 if(pose==='idle'&&heroLevel===3&&ready('pose3'))return 'pose3';
 if(pose==='idle'&&heroLevel===2&&ready('pose5'))return 'pose5';
 if(pose==='idle'&&heroLevel===1&&ready('pose2'))return 'pose2';
 return map[pose]||'g1'
}
function enemySprite(pose){const prefix=lateForm()?'l':'s',map={idle:1,dash:2,punch:3,block:4,recoil:5,cast:6};return prefix+(map[pose]||1)}
// Phases are gameplay rotations inspired by the Shinjuku duel. Legacy slots
// keep the counter that was recorded when the player originally submitted.
const enemyNames={
 enemy:'近身反擊',enemySlash:'解',enemyVeil:'領域展延',enemyDomain:'伏魔御廚子',enemyAdapt:'魔虛羅・適應',enemyHares:'脫兔',enemyJet:'滿象・高壓水流',enemyPack:'嵌合獸・顎吐',enemyShade:'潛影突襲',enemyWorld:'斬斷世界的斬擊',
 enemyFox:'鏡甲式神・玄狐',enemyArrow:'熔火焰矛',enemyBolt:'雷獄三連',enemySpikes:'岩棘裂陣'
};
const duelNames=Object.keys(enemyNames).slice(0,10);
const enemySets=[
 ['enemy','enemySlash','enemyVeil'],
 ['enemyDomain','enemyVeil','enemySlash','enemyAdapt'],
 ['enemyHares','enemyJet','enemyAdapt','enemyShade','enemyPack'],
 ['enemyWorld','enemyJet','enemyPack','enemyShade','enemyAdapt','enemySlash']
];
function counterName(stage,misses){
 const set=enemySets[stage-1]||enemySets[0];
 return '宿儺・'+enemyNames[set[Math.max(0,misses)%set.length]]
}
function oldCounter(stage,misses){
 const pool=[['近身反擊','雷獄三連'],['連續斬擊','熔火焰矛','雷獄三連'],['鏡甲式神・玄狐','岩棘裂陣','連續斬擊','熔火焰矛'],['伏魔御廚子','鏡甲式神・玄狐','熔火焰矛','岩棘裂陣','雷獄三連','連續斬擊']][stage-1];
 return '宿儺・'+pool[misses%pool.length]
}

// All camera, body, particle and math cues use the same normalized timeline.
// [duration, contact, colour, windup, release, impact, lens kick]
const moves={
 melee:[1530,.34,'#7eeaff','踏步','突進','直擊',.046],
 blue:[2210,.63,'#45dfff','聚流','引力牽引','坍縮',.072],
 red:[1830,.42,'#ff532f','壓縮','斥力爆發','擊飛',.048],
 purple:[2570,.58,'#c294ff','雙極蓄力','紅藍融合','貫穿',.066],
 black:[2340,.40,'#ff3256','壓低重心','瞬步','黑閃',.12],
 domain:[4250,.60,'#95baff','結印','空間展開','定身',.068],
 slash:[1790,.45,'#5afeda','拔刀','橫斬','交叉斬',.055],
 rika:[2300,.52,'#fc9cfe','召喚','封鎖','巨爪合擊',.085],
 echo:[2460,.585,'#ff995d','起手','直拳','二重勁',.06],
 soul:[2620,.51,'#4bf6c3','凝神','震盪','靈魂衝擊',.047],
 farm:[2890,.54,'#ffda61','喚風','稻浪','收割',.037],
 ladder:[2910,.60,'#ffdb83','展翼','術式消滅','破封',.06],
 salute:[3100,.62,'#ffcb72','列隊','交棒','出發',.035],
 enemyRoot:[2470,.55,'#92da54','發芽','穿地','根縛',.05],
 enemyMoth:[2220,.55,'#ffc429','振翅','包圍','合擊',.07],
 enemySeal:[2510,.55,'#ff8961','開門','鎖鏈','封印',.05],
 enemyWake:[2530,.55,'#59e7ff','引潮','巨浪','重壓',.08],
 enemyScales:[2480,.55,'#f9cb5c','開庭','審判','落槌',.08],
 enemyWait:[1400,.55,'#9fb7ff','停步','重整','再試一次',.01],
 enemyVeil:[2060,.53,'#98dcff','纏身','穿越無下限','貼身重擊',.08],
 enemyAdapt:[3060,.62,'#ffdb83','解析','法陣回轉','適應完成',.066],
 enemyHares:[2540,.58,'#cee4fe','開影','群影蔽目','穿陣',.045],
 enemyJet:[2240,.47,'#51eaff','壓縮水流','穿刺','水爆',.067],
 enemyPack:[2950,.59,'#ffaf55','合影','三路夾擊','雷爪',.064],
 enemyShade:[2190,.51,'#cf83ff','下潛','影中移動','背襲',.057],
 enemyWorld:[3370,.61,'#ff6181','擴張目標','空間靜止','世界斷層',.046],
 enemy:[1540,.34,'#ff606a','架勢','反擊','重擊',.052],
 enemySlash:[1930,.44,'#ff536d','鎖定','連斬','切割',.06],
 enemyBolt:[2310,.43,'#80cfff','引雷','雷雲鎖定','三連落雷',.048],
 enemyArrow:[2210,.52,'#ff953b','凝火','焰矛貫空','爆燃',.074],
 enemySpikes:[2460,.58,'#ff996d','踏地','地脈崩裂','晶柱刺擊',.088],
 enemyFox:[4100,.62,'#63ffd6','結契','玄狐突襲','鏡爪',.066],
 enemyDomain:[4300,.60,'#ff3759','結印','赤月結界','斬擊陣',.08]
};
function attackKey(move,side,stage){
 if(side==='enemy'&&move.endsWith('連續斬擊'))return 'enemySlash';
 if(side==='enemy')return Object.keys(enemyNames).find(k=>move.endsWith(enemyNames[k]))||enemySets[stage-1]?.[0]||'enemy';
 for(const [s,k] of [['農家樂','farm'],['里香','rika'],['斬擊','slash'],['逕庭','echo'],['靈魂','soul'],['領域','domain'],['茈','purple'],['赫','red'],['蒼','blue'],['黑閃','black']])if(move.includes(s))return k;
 return 'melee';
}
function combatStyle(){return selectedMotion||attackKey(lastMove,sceneType,visualStage)}
const ramp=(p,a,b)=>ease((p-a)/(b-a));
const hump=(p,a,b,c)=>ramp(p,a,b)*(1-ramp(p,b,c));
function stagedPose(p,k,active){
 const u=moves[k][1],q=battlePose(p,k,active);
 q.lift=0;q.enemyLift=0;
 if(!active)return q;
 const cut=(a,b)=>ramp(p,a,b),pulse=(a,b,c)=>hump(p,a,b,c);
 q.contact=p>=u&&p<u+.105;
 if(k==='melee'||k==='enemy')return q;
 if(['salute','enemyWait'].includes(k)){
  const v=pulse(.15,.55,.98);q.hx=.225+.088*v;q.bx=.775-.086*v;
  q.hp=q.bp='idle';q.tiltB=-.04*v;q.lift=0;q.tiltH=.04*v;q.contact=false;return q
 }
 if(['enemyRoot','enemyMoth','enemySeal','enemyWake','enemyScales','enemyVeil','enemyAdapt','enemyHares','enemyJet','enemyPack','enemyShade','enemyWorld'].includes(k)){
  const recoil=pulse(u-.005,u+.072,.933),near=k==='enemyVeil'||k==='enemyShade';
  q.hx=.225-.061*recoil;q.bx=.775-(near?.34:0)*pulse(u-.23,u+.025,u+.34);
  q.hp=p<u?'block':p<.8?'recoil':'idle';q.bp=near&&p>u-.09&&p<u+.16?'punch':p<.8?'cast':'idle';
  q.tiltH=-.162*recoil;q.tiltB=near?-.05:0;q.lift=recoil*(k==='enemyWake'?.14:.052);
  q.contact=p>=u&&p<u+.07;return q
 }
 if(k==='black'||k==='echo'){
  const time=k==='black'?p<.4?p*.85:p<.515?.342:(p-.515)*1.35+.342:p<.48?p:p<.62?.48:.48+(p-.62)*1.37;
  const b=battlePose(time,'melee',true);
  if(k==='echo'){
   b.hx+=pulse(.4,.52,.81)*.045;b.bx+=pulse(.55,.68,.89)*.05;
   b.tiltB+=pulse(.53,.63,.83)*.2;b.contact=b.contact||p>.55&&p<.65
  }else{b.hx-=pulse(0,.21,.32)*.024;b.lift=.026*pulse(.19,.37,.45);b.enemyLift=.075*pulse(.52,.65,.8)}
  return b
 }
 if(['enemyArrow','enemyBolt','enemyFox','enemySpikes'].includes(k)){
  const thunder=k==='enemyBolt',spike=k==='enemySpikes',fox=k==='enemyFox';
  const recoil=thunder?Math.max(...[.43,.55,.67].map(n=>pulse(n-.015,n+.04,n+.15))):pulse(u-.018,u+.085,.945);
  q.hp=p<.08?'idle':p<u?'block':p<.83?'recoil':'idle';q.bp=p<.065?'idle':p<.8?'cast':'idle';
  q.hx=.225-recoil*(thunder?.028:spike?.038:fox?.069:.082);
  q.bx=.775+(fox?.04:spike?-.042:.019)*pulse(.1,.39,.84);
  q.lift=recoil*(spike?.18:thunder?.024:fox?.092:.045);
  q.enemyLift=spike?.06*pulse(.05,.18,.285):0;
  q.tiltH=recoil*(spike?-.22:thunder?-.075:-.155);q.tiltB=(spike?-.1:.048)*pulse(.16,.35,.68);
  q.contact=thunder?[.43,.55,.67].some(n=>p>=n&&p<n+.055):p>=u&&p<u+.072;
  return q
 }
 if(k==='enemySlash'){
  q.hp=p<.37?'block':p<.81?'recoil':'idle';q.bp=p<.71?'cast':'idle';
  q.hx=.225-.028*pulse(.34,.45,.62)-.054*pulse(.52,.67,.88);
  q.tiltH=-.14*Math.sin(Math.PI*cut(.37,.81));return q;
 }
 if(k==='enemyDomain'){
  q.hp=p<.54?'block':p<.85?'recoil':'idle';q.bp=p<.85?'cast':'idle';
  q.hx=.225-.045*pulse(.55,.7,.92);q.bx=.775;
  q.lift=.08*pulse(.34,.63,.76);return q;
 }
 q.hp=p<.08?'idle':p<.78?'cast':'idle';
 q.bp=p<u-.05?'block':p<.82?'recoil':'idle';
 q.hx=.225;q.bx=.775;q.tiltB=0;
 if(k==='blue'){
  q.hx-=.018*pulse(.1,.43,.72);q.bx-=.199*pulse(.29,.625,.91);
  q.enemyLift=.085*pulse(.37,.6,.78);q.tiltB=-.23*pulse(.36,.6,.85);
  q.bp=p<.4?'block':p<.83?'recoil':'idle';
 }else if(k==='red'){
  q.hx-=.037*pulse(.26,.46,.86);q.bx+=.092*pulse(.41,.55,.95);
  q.enemyLift=.105*pulse(.41,.55,.72);q.tiltB=.29*pulse(.42,.59,.85);
 }else if(k==='purple'){
  q.lift=.042*pulse(.06,.42,.68);q.hx-=.02*pulse(.44,.55,.77);
  q.bx+=.076*pulse(.55,.72,.95);q.tiltB=.19*pulse(.54,.69,.88)
 }else if(k==='slash'){
  q.hp=p<.18?'idle':p<.72?'punch':'idle';
  q.hx+=.195*pulse(.21,.42,.81);q.lift=.07*pulse(.14,.34,.48);
  q.tiltH=-.08*pulse(.24,.32,.62);q.bx+=.06*pulse(.53,.66,.95);
 }else if(k==='rika'){
  q.enemyLift=.14*pulse(.38,.6,.76);q.bx-=.068*pulse(.35,.63,.88);
  q.tiltB=.12*Math.sin(cut(.44,.74)*Math.PI*2)
 }else if(k==='soul'){
  q.hx+=.128*pulse(.22,.46,.82);q.bx+=.05*pulse(.49,.66,.9);
  q.tiltB=.09*Math.sin(cut(.46,.72)*Math.PI*3)
 }else{
  q.lift=.05*pulse(.11,.41,.79);q.enemyLift=(k==='farm'?.12:.066)*pulse(.39,.64,.83);
  q.bx+=k==='farm'?.076*pulse(.55,.69,.95):-.047*pulse(.36,.58,.91);
 }
 return q
}
function strikeLayer(k,p,a,b,y,h,front,active3D){
 if(reduce)return;
 const enemy=k.startsWith('enemy'),[duration,u,col]=moves[k],tau=Math.PI*2;
 const at=enemy?a+.06*h:b-.05*h,mid=y-h*.57;
 const cast=a+h*.43,cy=y-h*.702;
 const fade=(lo,hi)=>ramp(p,lo,hi),wave=(lo,peak,hi)=>hump(p,lo,peak,hi);
 const glow=(x,y,r,c,alpha)=>gradientOrb(x,y,r,c,c+'aa',alpha);
 const stroke=(c,l,alpha)=>{ctx.strokeStyle=c;ctx.globalAlpha=clamp(alpha,0,1);ctx.lineWidth=l;ctx.stroke()};
 const arc=(x1,y1,xc,yc,x2,y2,width,color,alpha)=>{
   ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo(xc,yc,x2,y2);stroke(color,width,alpha);stroke('#fffbfa',Math.max(1,width*.2),alpha)
 };
 const ring=(x,y,r,c,alpha,l=2,ratio=1,turn=0)=>{
  ctx.beginPath();ctx.ellipse(x,y,Math.max(.1,r*ratio),Math.max(.1,r),turn,0,tau);stroke(c,l,alpha)
 };
 const mix=(lo,hi,n)=>lo+(hi-lo)*n;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 if(!front){
  if(k==='black'||sceneType==='black'&&p>u-.07){
   ctx.globalCompositeOperation='source-over';tone('#04010c',wave(u-.06,u+.01,u+.23)*.82);ctx.globalCompositeOperation='lighter'
  }
  if(k==='soul'){
   for(let i=0;i<5;i++){
    const v=fade(.42+i*.03,.8+i*.03);if(v>0&&v<1)ring(at+v*h*.17,mid,h*(.1+.53*v),col,Math.sin(Math.PI*v)*.82,2,.55,.2)
   }
  }
  ctx.restore();return;
 }
 if(['blue','purple','red'].includes(k)){
  if(k==='blue'){
   const x=.52*W,r=h*wave(.07,.48,.67)*.23;
   if(!active3D)glow(x,cy,r*1.53,'#0897ff',.8);
   for(let i=0;i<15;i++){
    const v=(p*2.2+i/15)%1,l=r*(1.5-v),angle=v*4.8+p*7+i*2.4;
    const off=Math.cos(angle)*l,up=Math.sin(angle)*l*.75;
    if(r>1)arc(x+off,cy+up,x+off*.81-up*.55,cy+up*.77+off*.55,x+off*.42,cy+up*.42,1.5,col,.66*Math.sin(v*Math.PI))
   }
  }else if(k==='red'){
   const v=fade(.26,.46),x=mix(cast,at,v),alpha=wave(0,.32,.58);
   glow(x,cy,h*.158,'#ff3128',alpha*.85);
   for(let i=0;i<4;i++){
    const v=fade(.26+i*.033,.59+i*.033);
    if(v>0&&v<1)ring(x+(i-2)*h*.09,cy,h*(.04+.36*v),i%2?col:'#ffba67',Math.sin(v*Math.PI)*.78,3,.43,-.13)
   }
  }else{
   const f=fade(.04,.43),alpha=wave(0,.27,.5);
   for(const sign of [-1,1]){
    const x=cast+sign*h*.18*(1-f)*Math.sin(p*17),yy=cy+sign*h*.19*(1-f)*Math.cos(p*17);
    glow(x,yy,h*.118,sign<0?'#ff213a':'#247aff',alpha)
   }
   const v=fade(.46,.615),xx=mix(cast,W*1.2,v),vis=wave(.43,.57,.81);
   if(vis>0){
    for(let i=0;i<4;i++)arc(cast,cy,(cast+xx)*.5,cy+Math.sin(p*41+i*2.2)*h*.126,xx,cy,h*(i===0?.065:.005),'#9e37fc',vis*(i===0?.52:.74));
    glow(xx,cy,h*.18,'#b76aff',vis);
   }
  }
 }
 if(k==='slash'||k==='enemySlash'){
  const sign=enemy?-1:1,peak=enemy?.39:.405;
  for(let i=0;i<(enemy?4:2);i++){
   const when=peak+.06*i,v=fade(when-.08,when+.057),w=wave(when-.08,when+.02,when+.205);
   if(!w)continue;
   const turn=i%2===0?1:-1,x=at+h*(i-1)*.095;
   arc(x-sign*h*.53,mid+turn*h*.37,x-h*.07,mid-turn*h*.115,x+sign*h*(v*.99-.53),mid+turn*h*(.37-v*.84),h*.031,enemy?'#fc1e46':'#18fbdc',w)
  }
 }
 if(k==='rika'){
  const arrival=wave(.18,.51,.81);
  for(const s of [-1,1])for(let i=0;i<5;i++){
   const x=at+h*(i-2)*.092,dy=s*h*(.44-.36*arrival);
   arc(x+s*h*.24,mid+s*h*.55,x-s*h*.04,mid+dy*2,x,mid+dy,h*.026,'#d13aff',arrival*.85)
  }
  ring(at,mid,h*(.54-.39*arrival),col,arrival,3,.57,-.2);glow(at,mid,h*.31,col,wave(.47,.56,.72)*.64)
 }
 if(k==='soul'||k==='echo'){
  const x=at+h*.03,v=fade(.28,.57);
  if(k==='soul')for(let i=0;i<3;i++){
   const alpha=wave(.21,.45,.66);
   for(let j=0;j<26;j++){
    const dist=v*(x-cast),z=j/26;
    const pt=n=>[cast+dist*n,cy+Math.sin(n*14+i*2+p*25)*h*.09*Math.sin(n*Math.PI)];
    const r=pt(z),s=pt(z+.04);ctx.beginPath();ctx.moveTo(...r);ctx.lineTo(...s);stroke(col,2,alpha)
   }
  }
  if(k==='echo'){
   for(let i=0;i<2;i++){
    const time=.32+i*.245,v=fade(time,time+.23);
    ring(x,mid,h*(.03+v*.36),i?'#4be6ff':col,Math.sin(v*Math.PI),5,.58);
    glow(x,mid,h*.23,i?'#3aa2ff':col,wave(time,time+.05,time+.2))
   }
  }
 }
 // A third consecutive hit superimposes a timed fracture over the selected move.
 const dark=k==='black'||sceneType==='black',impact=wave(u-.02,u+.045,u+.255);
 if(dark&&impact>0){
  const x=k==='black'?W*.54:at,yy=mid-h*.1;
  ctx.globalCompositeOperation='source-over';
  for(let i=0;i<11;i++){
   const ang=tau*i/11+.04,extent=h*(.19+.21*impact)*(1+i%3*.23);
   for(const [w,c] of [[.021,'#f52252'],[.012,'#090412']]){
    ctx.globalAlpha=impact;ctx.lineCap="butt";ctx.lineJoin="miter";
    lightning(x,yy,x+Math.cos(ang)*extent,yy+Math.sin(ang)*extent,c,Math.max(1,w*h),i+Math.floor(12*p))
   }
  }
  ring(x,yy,h*(.08+.54*fade(u,u+.26)),'#ff1e49',impact*.93,3);
  glow(x,yy,h*.09,'#ff1d4a',impact)
 }else if(impact>0){
  const x=k==='enemy'||k==='melee'?W*.5:at;
  glow(x,mid,h*.165,col,impact*.68);
  for(let i=0;i<22;i++){
   const angle=tau*i/22,reach=h*(.04+.25*fade(u,u+.19))*(1+.3*Math.sin(i*7));
   ctx.beginPath();ctx.moveTo(x+Math.cos(angle)*reach*.6,mid+Math.sin(angle)*reach*.6);ctx.lineTo(x+Math.cos(angle)*reach,mid+Math.sin(angle)*reach);
   stroke(col,1.25+i%3,impact*.8)
  }
 }
 ctx.restore();
}

function battlePose(p,kind,active){
 const spacing=clamp((H*.72*.53+H*.76*.20)/Math.max(W,1),.26,.43),hc=.5-spacing/2,bc=.5+spacing/2,h0=.225,b0=.775,melee=kind==='melee'||kind==='black'||kind==='enemy';let hx=h0,bx=b0,hp='idle',bp='idle',tiltH=0,tiltB=0,contact=false;
 if(!active)return{hx,bx,hp,bp,tiltH,tiltB,contact};
 if(kind==='enemySlash'||kind==='enemyDomain'){const q=p<.35?0:p<.69?ease((p-.35)/.34):1-ease((p-.69)/.31);hp=p<.36?'block':p<.78?'recoil':'idle';bp=p<.79?'cast':'idle';hx=h0-.075*q;bx=b0+.025*(1-ease(p));contact=p>.35&&p<.48;tiltH=-.08*q;return{hx,bx,hp,bp,tiltH,tiltB,contact}}
 if(melee){const enemy=kind==='enemy';
  if(p<.12){let n=ease(p/.12);if(enemy){bx=b0+.025*n;bp='dash'}else{hx=h0-.025*n;hp='dash'}}
  else if(p<.34){let q=ease((p-.12)/.22);if(enemy){bx=lerp(b0+.025,bc,q);hx=lerp(h0,hc,q*.95);bp='dash';hp='block'}else{hx=lerp(h0-.025,hc,q);bx=lerp(b0,bc,q*.95);hp='dash';bp='block'}}
  else if(p<.45){contact=true;if(enemy){bx=bc;hx=hc;bp='punch';hp='block'}else{hx=hc;bx=bc;hp='punch';bp='block'}}
  else if(p<.69){let q=ease((p-.45)/.24);if(enemy){bx=lerp(bc,bc+.025,q);hx=lerp(hc,h0-.035,q);hp='recoil';bp='punch';tiltH=-.12*Math.sin(q*Math.PI)}else{hx=lerp(hc,hc-.035,q);bx=lerp(bc,b0+.035,q);hp='punch';bp='recoil';tiltB=.12*Math.sin(q*Math.PI)}}
  else{let q=ease((p-.69)/.31);if(enemy){bx=lerp(bc+.025,b0,q);hx=lerp(h0-.035,h0,q);bp='idle';hp=q>.6?'idle':'block'}else{hx=lerp(hc-.035,h0,q);bx=lerp(b0+.035,b0,q);hp=q>.6?'idle':'block';bp=q>.45?'idle':'block'}}
 }else{
  hp=p<.12?'idle':p<.81?'cast':'idle';bp=p<.40?'block':p<.77?'recoil':'idle';
  let pull=kind==='blue'?-1:1,end=kind==='domain'?.035:kind==='purple'?.13:kind==='red'?.15:kind==='blue'?.14:.10;
  if(p<.35){hx=h0-.015*ease(p/.35);bx=b0}
  else if(p<.69){let q=ease((p-.35)/.34);contact=p>.39&&p<.55;hx=h0-.015;bx=b0+pull*end*q;tiltB=(kind==='blue'?-.065:.09)*Math.sin(q*Math.PI)}
  else{let q=ease((p-.69)/.31);hx=lerp(h0-.015,h0,q);bx=lerp(b0+pull*end,b0,q)}
 }
 return{hx,bx,hp,bp,tiltH,tiltB,contact}
}
function lightning(x1,y1,x2,y2,color,width,seed=0){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='bevel';ctx.beginPath();ctx.moveTo(x1,y1);const dx=x2-x1,dy=y2-y1;for(let i=1;i<8;i++){const t=i/8,a=Math.sin(i*7.31+seed)*Math.min(W,H)*.032;ctx.lineTo(x1+dx*t+a,y1+dy*t-a*.7)}ctx.lineTo(x2,y2);ctx.stroke();ctx.restore()}
// World-space overlay. Every trajectory is evaluated from the shared clock,
// so contact stays in sync after a dropped frame, a replay or a tab switch.
function impactFX(ctx, {t, p, kind, W, H, hx, bx, ground, hHero, hBoss, active, reduce, stage = 1, level = 0}) {
  if (W < 2 || H < 2) return;
  const pi = Math.PI, tau = pi * 2, rad = Math.min(W, H);
  const clock = reduce ? 0 : t, px = Math.max(.65, Math.min(1.55, rad / 405));
  const enabled = active && !reduce;
  const enemy = enabled && kind.startsWith('enemy');
  const close = kind === 'enemy' || kind === 'melee' || kind === 'black';
  const domain = kind === 'domain' || kind === 'enemyDomain' || kind === 'farm';
  const at = close ? .34 : enemy ? .35 : .40;
  const blue = '#32baff', coral = '#ff435e';
  const tint = enemy ? coral : kind === 'red' ? '#ff6747' : kind === 'farm' ? '#ffbe5c'
    : kind === 'purple' || kind === 'rika' || kind === 'black' ? '#ae6bff' : blue;
  const core = enemy || kind === 'red' ? '#ffe7c7' : kind === 'farm' ? '#fff6ba' : '#dcfaff';
  const baseAlpha = ctx.globalAlpha;
  const alpha = v => { ctx.globalAlpha = Math.max(0, Math.min(1, v)) * baseAlpha; };
  const fract = n => n - Math.floor(n);
  function fade(a, b) {
    const u = Math.max(0, Math.min(1, (p-a) / (b-a)));
    return u*u*(3-2*u);
  }
  const charge = enabled ? fade(0, .16) * (1-fade(at, at+.26)) : 0;
  const strike = enabled ? fade(at-.01, at+.055) * (1-fade(at+.055, at+.30)) : 0;

  function halo(x, y, rx, ry, color, intensity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(.45, color + '70');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    alpha(intensity);
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  // Project a rotating engraving onto the road without crushing line widths.
  function seal(x, h, side, power) {
    const left = side === 1, color = left ? blue : coral;
    const light = left ? '#a0f5ff' : '#ffb48d';
    const attack = left !== enemy ? charge : 0;
    const hit = left === enemy ? strike : 0;
    const pulse = Math.sin(clock*2.1 + side*1.4);
    const radius = Math.min(h*.345, W*.188) * (1 + .1*attack + .065*hit);
    const scale = .205;
    const rot = side*(clock*.23 + .25*attack);
    halo(x, ground-h*.25, radius*1.18, h*.59, color, .16+.018*power+.13*attack);
    halo(x, ground, radius*1.4, radius*.36, color, .32+.03*pulse+.15*attack);
    const intensity = .60 + .08*pulse + .24*attack + .12*hit;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2*px;
    alpha(intensity);
    ctx.beginPath();
    ctx.ellipse(x, ground, radius, radius*scale, 0, 0, tau);
    ctx.moveTo(x+radius*.74, ground);
    ctx.ellipse(x, ground, radius*.74, radius*.74*scale, 0, 0, tau);
    ctx.stroke();
    ctx.strokeStyle = light;
    ctx.lineWidth = .97*px;
    alpha(intensity*.9);
    ctx.beginPath();
    for (let i=0; i<8; i++) {
      const a = rot + i*pi/4;
      const c = Math.cos(a), s = Math.sin(a);
      const r = radius*.91;
      ctx.moveTo(x+r*c, ground+r*scale*s);
      ctx.ellipse(x, ground, r, r*scale, 0, a, a+.62);
      const b = a - .08, dx = radius*Math.cos(b), dy = radius*Math.sin(b);
      ctx.moveTo(x+1.08*dx, ground+1.08*dy*scale);
      ctx.lineTo(x+.83*dx+.046*dy, ground+(.83*dy-.046*dx)*scale);
      ctx.lineTo(x+.66*dx, ground+.66*dy*scale);
      ctx.lineTo(x+.83*dx-.046*dy, ground+(.83*dy+.046*dx)*scale);
      ctx.closePath();
    }
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = .94*px;
    alpha(intensity*.74);
    ctx.beginPath();
    const n = left ? 6 : 5;
    for (let i=0; i<n; i++) {
      const a = i*tau/n - rot, b = a + 2*tau/n;
      ctx.moveTo(x+radius*.76*Math.cos(a), ground+radius*.76*scale*Math.sin(a));
      ctx.lineTo(x+radius*.76*Math.cos(b), ground+radius*.76*scale*Math.sin(b));
    }
    ctx.stroke();

    // Staggered emitters rise from the engraving. Seamless wrap at zero alpha.
    const count = reduce ? 6 : (rad < 290 ? 13 : 21) + 2*power;
    for (let i=0; i<count; i++) {
      const seed = fract(i*.618033989 + side*.26);
      const u = fract(i*.41421 + clock*(.21+.29*seed) + side*.37);
      const a = i*2.39996 + .52*clock*side + u*side;
      const dx = Math.cos(a)*radius*(.48+.62*seed+.16*u);
      const sx = x+dx, sy = ground - u*h*(.56+.47*seed) + Math.sin(a)*radius*scale;
      const size = (.54+1.2*seed)*px;
      const v = Math.sin(u*pi)*(.51+.27*seed+.26*attack);
      if (i%5===0) halo(sx,sy,7*size,7*size,color,v*.72);
      ctx.fillStyle = i%3===0 ? light : color;
      alpha(v);
      ctx.beginPath();
      ctx.moveTo(sx, sy-size*1.8);
      ctx.lineTo(sx+size, sy);
      ctx.lineTo(sx-size*side*.55, sy+size*(i%4===0?5:1.9));
      ctx.lineTo(sx-size, sy);
      ctx.fill();
    }
  }

  function mandala() {
    const reveal = fade(.01,.26), opacity = reveal*(1-fade(.56,.97));
    if (opacity<=0) return;
    const x = W*.5, y = ground-H*.39, r = rad*(.19+.2*reveal+.18*p);
    const blades = enemy ? 9 : kind === 'farm' ? 6 : 12;
    halo(x,y,r*1.3,r*1.3,tint,.26*opacity);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate((enemy?-1:1)*p*1.3);
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.65*px;
    alpha(opacity*.79);
    ctx.beginPath();
    for (let i=0; i<blades; i++) {
      ctx.rotate(tau/blades);
      ctx.moveTo(.15*r, 0);
      ctx.quadraticCurveTo(.65*r, -.34*r, r, 0);
      ctx.quadraticCurveTo(.65*r, .34*r, .15*r, 0);
      ctx.moveTo(.71*r, 0);
      ctx.lineTo(.96*r, 0);
    }
    ctx.stroke();
    ctx.rotate(-p*2.8);
    ctx.strokeStyle = core;
    ctx.lineWidth = px;
    alpha(.58*opacity);
    ctx.beginPath();
    ctx.arc(0,0,r*.77,0,tau);
    ctx.moveTo(r*1.08,0);
    ctx.arc(0,0,r*1.08,0,tau);
    for (let i=0; i<blades*6; i++) {
      ctx.rotate(tau/(blades*6));
      ctx.moveTo(r*1.04,0);
      ctx.lineTo(r*(i%6===0?1.18:1.08),0);
    }
    ctx.stroke();
    ctx.restore();
  }

  function collision() {
    // Match the contact positions used by the foreground beam and fist effects.
    const ax = hx+hHero*(enemy?.20:close?.52:.42);
    const ay = ground-hHero*(close?.75:.69);
    const bxHit = bx-hBoss*(enemy?.52:.21);
    const byHit = ground-hBoss*(close?.73:.66);
    const x = close ? (ax+bxHit)*.5 : enemy ? ax : bxHit;
    const y = close ? (ay+byHit)*.5 : enemy ? ay : byHit;
    // Tapered perspective lines terminate well short of the point of contact.
    const burst = fade(at-.18,at+.01) * (1-fade(at+.025,at+.19));
    if (burst>0) {
      alpha(.48*burst);
      ctx.fillStyle = core;
      ctx.beginPath();
      for (let i=0; i<42; i++) {
        const a = i*2.39996, c = Math.cos(a), s = Math.sin(a);
        const len = Math.min(c>0 ? (W-x)/c : -x/c, s>0 ? (H-y)/s : -y/s);
        if (len<rad*.17) continue;
        const width = (.55 + 2.4*fract(.75488*i))*px;
        const tail = len + rad*.15, tip = len*(.89-.33*fract(i*.381966)*burst);
        ctx.moveTo(x+tip*c,y+tip*s);
        ctx.lineTo(x+tail*c-width*s,y+tail*s+width*c);
        ctx.lineTo(x+tail*c+width*s,y+tail*s-width*c);
      }
      ctx.fill();
    }
    if (p<at || p>at+.45) return;
    const u = (p-at)/.45;
    const pull = kind==='blue', black = kind==='black';
    const wave = pull ? 1-Math.min(1,u*1.7) : 1-(1-u)**3;
    const power = fade(at,at+.035)*(1-fade(at+.12,at+.45));
    halo(x,y,rad*.42,rad*.32,tint,.41*strike);
    ctx.strokeStyle = tint;
    ctx.lineWidth = px*(1+3*(1-u));
    alpha(.61*power*(1-u));
    ctx.beginPath();
    ctx.ellipse(x,y,rad*(.06+.26*wave),rad*(.07+.34*wave),enemy?.37:-.37,0,tau);
    ctx.stroke();
    // Fast sparks and slower angular fragments share a launch impulse. Gravity
    // curves the tail of each fragment as the character recoils.
    const count = black ? 64 : rad<300 ? 28 : 42;
    for(let i=0; i<count; i++) {
      const seed = fract(i*.754877666+.18), a = i*2.39996+(enemy?pi:0);
      const dx = Math.cos(a), dy = Math.sin(a)*.87;
      const v = Math.min(1,u*(.96+.53*seed));
      if (v>=1) continue;
      const distance = rad*(.13+.48*seed)*(pull ? (1-v)**2 : (2-v)*v);
      const gravity = rad*v*v*(i%4===0?.43:.12);
      const sx = x+distance*dx, sy = y+distance*dy+gravity;
      const sxDir = pull ? -dx : dx, syDir = (pull ? -dy : dy)+gravity/rad;
      const len = rad*(.022+.12*seed)*(1-v);
      const size = px*(i%4===0 ? 4.3 : 1.5)*(1-v);
      ctx.fillStyle = i%3===0 ? core : i%5===0 ? '#ffc583' : tint;
      alpha(power*(.93-.31*v));
      ctx.beginPath();
      ctx.moveTo(sx+size*sxDir,sy+size*syDir);
      ctx.lineTo(sx-size*syDir,sy+size*sxDir);
      ctx.lineTo(sx-len*sxDir,sy-len*syDir);
      ctx.lineTo(sx+size*syDir,sy-size*sxDir);
      ctx.fill();
    }
  }

  ctx.save();
  try {
    ctx.globalCompositeOperation = 'screen';
    ctx.lineJoin = 'round';
    if (enabled && domain) mandala();
    seal(hx,hHero,1,level);
    seal(bx,hBoss,-1,stage-1);
    if (enabled) collision();
  } finally {
    ctx.restore();
    ctx.beginPath();
  }
}

// The arena is 600 world units tall. Draw one cached plate per world, then
// re-project just the animated layers. Every orbit, ripple and cut is indexed
// by phase alone, so scrubbing backwards never depends on previous frames.
const sanctumFX=(()=>{
 const {cos,sin,abs,min,max,hypot,PI}=Math, TAU=2*PI, plates=new Map();
 const rnd=i=>{const n=sin(12.978*i+63.214)*51231.349;return n-Math.floor(n)};
 const step=(a,b,q)=>{q=min(1,max(0,(q-a)/(b-a)));return q*q*(3-2*q)};
 const one=(a,b,c,x)=>step(a,b,x)*(1-step(b,c,x));
 const mix=(a,b,v)=>a+(b-a)*v;
 const grad=(g,...stops)=>{for(let i=0;i<stops.length;i+=2)g.addColorStop(stops[i],stops[i+1]);return g};
 function ink(c){
  const line=(k,l,...v)=>{c.strokeStyle=k;c.lineWidth=l;c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.stroke()};
  const poly=(k,...v)=>{c.fillStyle=k;c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.closePath();c.fill()};
  const rect=(k,x,y,w,h)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
  const disk=(k,x,y,r)=>{c.fillStyle=k;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
  const ellipse=(k,l,x,y,a,b,r=0,start=0,end=TAU)=>{c.strokeStyle=k;c.lineWidth=l;c.beginPath();c.ellipse(x,y,a,b,r,start,end);c.stroke()};
  const glow=(k,x,y,a,b=a,rot=0)=>{
   c.save();c.translate(x,y);if(rot)c.rotate(rot);c.scale(a,b);
   rect(grad(c.createRadialGradient(0,0,0,0,0,1),0,k,.35,k+'64',1,k+'00'),-1,-1,2,2);c.restore()
  };
  const cut=(k,l,x,y,z,w)=>{const a=z-x,b=w-y,d=max(1,hypot(a,b)),u=x+.55*a,v=y+.55*b;
   poly(k,x,y,u-b*l/d,v+a*l/d,z,w,u+b*l/d,v-a*l/d)};
  return {line,poly,rect,disk,ellipse,glow,cut}
 }
 function cache(id,half,build){
  const radius=max(820,Math.ceil((half+130)/128)*128);
  let slot=plates.get(id);
  if(slot&&slot.radius>=radius)return slot;
  const ratio=min(1.55,1440/radius),w=Math.ceil(radius*2*ratio),h=Math.ceil(780*ratio);
  const surface=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):typeof document!=='undefined'?document.createElement('canvas'):null;
  if(!surface)return null;
  if(surface.width!==w)surface.width=w;
  if(surface.height!==h)surface.height=h;
  const c=surface.getContext('2d');
  if(!c)return null;
  c.setTransform(w/(radius*2),0,0,h/780,w*.5,h*90/780);
  build(c,radius);slot={image:surface,radius,w,h};
  plates.set(id,slot);return slot
 }
 // In the sky plate the filament width varies smoothly down each spiral arm.
 function nebula(c,A){
  const {rect,disk,cut,glow}=ink(c);
  rect(grad(c.createLinearGradient(0,-90,0,690),0,'#100933',.31,'#020517',.63,'#08062c',1,'#020410'),-A,-90,A*2,780);
  c.save();c.translate(0,262);c.rotate(-.24);
  c.globalCompositeOperation='lighter';
  for(let side of [-1,1]){
   c.save();c.scale(side,side);
   const blue=side<0;
   for(let j=0;j<93;j++){
    const n=rnd(j+49),a=j*.038+.7,r=125+j*5.1;
    const x=cos(a)*r*1.65,y=sin(a)*r*.6;
    c.globalAlpha=.055+.118*n;
    glow(blue?'#146dff':'#8137f5',x,y,68+n*129,25+n*130,a*.56);
   }
   for(let j=0;j<4100;j++){
    const a=rnd(j+86)*3.49+.7,dist=(a-.7)*135+115;
    const spread=(rnd(j+3)+rnd(j+873)+rnd(j+394)-1.5)*.21;
    const rad=dist*(1+spread),v=a+spread*.53;
    const x=cos(v)*rad*1.65,y=sin(v)*rad*.60;
    const b=rnd(j+8163),s=.25+b*b*1.75;
    c.globalAlpha=.048+b*.24;
    rect(blue?'#54baff':'#c989ff',x,y,s,s*.84);
   }
   c.restore()
  }
  c.restore();
  for(let i=0;i<2380;i++){
   const x=(rnd(i+700)-.5)*A*2,y=rnd(i+8000)*780-90,k=rnd(i+50);
   const s=.41+1.9*k**6;
   c.globalAlpha=.21+.75*rnd(i+543);
   if(k>.969){
    c.globalAlpha=.57;glow(i%2?'#3e92ff':'#984aff',x,y,s*4.3);
    cut('#8aefff',.65,x-s*2.7,y,x+s*2.7,y);cut('#c8eaff',.69,x,y-s*3.7,x,y+s*3.7)
   }
   disk(i%3?'#dcffff':'#9ba8ff',x,y,s*.62)
  }
  c.globalAlpha=1
 }
 function cosmos(c,D){
  const {a,t,A,impact,release,spread,reduce}=D;
  const {glow,cut,ellipse,disk,rect,poly}=ink(c);
  const sky=cache('cosmos',A,nebula);
  const s=1.11+.034*spread+.016*release;
  c.save();c.translate(0,258);c.rotate((t-.54)*.094);c.scale(s,s);c.translate(0,-258);
  if(sky)c.drawImage(sky.image,-sky.radius,-90,sky.radius*2,780);
  else rect('#080b24',-A,-80,A*2,760);
  c.restore();
  c.save();
  c.translate(0,260);
  const ring=86+spread*25+9*impact-23*release;
  c.globalCompositeOperation='lighter';
  // The rays accelerate towards the observer as the horizon opens.
  for(let j=0;j<170;j++){
   const v=rnd(j+374),a0=j*2.399963+.24*t;
   const u=(v+t*(.524+.31*rnd(j+300))+.25*release)%1;
   const z=155+u*u*772,r=a0+.28/(u+.5);
   const x=z*cos(r),y=z*sin(r)*.78;
   const len=(reduce?6:8+u*u*50+170*impact)*(.18+rnd(j));
   c.globalAlpha=a*(.13+.55*impact)*sin(PI*u);
   cut(j%4?'#57c1ff':'#dea2ff',.45+1.38*v,x,y,x+len*cos(r+.18),y+.82*len*sin(r+.18));
   if(j%7===0)disk('#e0faff',x,y,1+v)
  }
  c.globalAlpha=a*.56;glow('#3344ff',0,0,ring*3.4);
  c.rotate(-.204-.115*t);
  c.globalAlpha=a*.66;glow('#38a2ff',0,0,ring*2.12,ring*1.62);
  c.globalAlpha=a*.66;glow('#64dcff',0,12,ring*4.9,ring*.46);
  // The bright disk is bent around the black core in two separate images.
  const band=grad(c.createLinearGradient(-ring*4,0,ring*4,0),0,'#0f1ace00',.19,'#20b5ff',.43,'#cafdff',.61,'#efdcff',.84,'#876cff',1,'#a568ff00');
  for(let sign of [-1,1])for(let j=0;j<38;j++){
   const f=j/38,k=rnd(j*3+14),r=ring*(1.025+.52*f*f);
   const b=sign<0?1.07:.88,v=sign*(f-.3)*ring*.38;
   c.beginPath();c.moveTo(-ring*4,v);
   c.bezierCurveTo(-1.7*r,v-r*.06,-1.58*r,sign*b*r,0,sign*b*r);
   c.bezierCurveTo(1.2*r,sign*b*r,1.37*r,v+r*.03,4*ring,v);
   c.strokeStyle=band;c.lineWidth=j%6===0?6:1.38;
   c.globalAlpha=a*(1-f)**1.6*(.32+k*.53)*(sign>0?.42:1);c.stroke()
  }
  for(let j=0;j<38;j++){
   const f=j/38,u=ring*(1+.5*f*f),v=rnd(j+2),r=v*TAU+t*(j%2?1.93:2.7);
   c.globalAlpha=a*(1-f)*.87;
   ellipse(j%5?'#67bcff':'#d5f7ff',j%7?1.18:4.6,0,0,u,u,0,r,r+v*1.65)
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=a;
  disk(grad(c.createRadialGradient(0,0,0,0,0,ring),0,'#000009',.79,'#010011',.925,'#08072a',.986,'#1746a2',1,'#6bc4fd'),0,0,ring);
  ellipse('#eeffff',2.55,0,0,ring,ring);
  c.globalCompositeOperation='lighter';
  for(let j=0;j<17;j++){
   const f=j/16,rot=t*2.54+j*3.32;
   c.globalAlpha=a*(1-f)*.75;
   ellipse('#8cc2ff',.91,0,0,ring*(1.01-f*.19),ring*(1.01-f*.19),0,rot,rot+.53)
  }
  // Near side crosses only the bottom of the shadow. Thousands of pixels of
  // broad light are separated from narrow high-frequency dust streamers.
  c.globalAlpha=a*.39;glow('#21adff',0,ring*.22,ring*3.1,ring*.21);
  for(let j=0;j<39;j++){
   const f=j/39,d=ring*(1.42+f*2.64),v=ring*(.115+.30*f),r=t*7+rnd(j)*TAU;
   c.globalAlpha=a*(.11+.7*(1-f));
   ellipse(band,j%6===0?4.8:1.35,0,ring*.045,d,v,0,0,PI);
   const q=(r+12)%PI;
   ellipse('#b6edff',.9,0,ring*.045,d,v,0,q,min(PI,q+.48));
   if(f>.55)ellipse(band,1.0,0,ring*.045,d,v,0,PI,PI+.97)
  }
  for(let j=0;j<4;j++){
   const r=t*3+j*1.56,x=ring*cos(r),y=ring*sin(r);
   c.globalAlpha=a*(.28+.6*rnd(j+35));glow('#82dcff',x,y,56,10);glow('#56acff',x,y,18)
  }
  c.globalAlpha=a*(.49+impact*.51);
  glow('#c0efff',-ring*.98,ring*.15,ring*1.38,6.3);
  cut('#cbffff',1.8,-A,ring*.15,ring*2,ring*.15);
  c.restore();
  c.save();c.globalCompositeOperation='lighter';
  // Light reflected in a horizonless polar grid.
  c.globalAlpha=a*.45;glow('#146fff',0,521,A*1.35,96);
  for(let j=0;j<22;j++){
   const u=((j+t*1.9)/22)%1,r=178+u*u*(A+430);
   c.globalAlpha=a*(.054+.26*u);
   ellipse(j%5?'#5880ff':'#82eeff',j%5?.86:2,0,485,r,r*.193)
  }
  for(let j=0;j<18;j++){
   const v=TAU*(j/18+.04*t),dx=cos(v),dy=sin(v);
   c.globalAlpha=a*.17;
   cut('#8fabff',.69,dx*218,485+dy*36,dx*A*1.9,485+dy*A*.35)
  }
  c.restore()
 }
 // Shrines, a stepped terrace and the gate towers share the same waterline.
 const shore=428;
 function palace(c,A){
  const {rect,disk,poly,line,glow,cut,ellipse}=ink(c);
  const wood='#190617',edge='#fc6234',gold='#ffb45b',black='#090613';
  c.lineJoin='round';
  rect(grad(c.createLinearGradient(0,-90,0,690),0,'#110719',.27,'#63051e',.46,'#c30c26',.66,'#ff5128',1,'#100216'),-A,-90,2*A,780);
  glow('#ff1331',0,227,555,295);
  const r=177,cy=202;
  glow('#ff8243',0,cy,r*1.55);
  const moon=grad(c.createLinearGradient(0,cy-r,0,cy+r),0,'#ff965c',.28,'#ff462d',.55,'#ff1738',1,'#ad0d25');
  disk(moon,0,cy,r);ellipse('#ffaf6a',2.1,0,cy,r,r);ellipse('#ff815986',1.25,0,cy,r+9,r+9);
  c.save();c.beginPath();c.arc(0,cy,r-2,0,TAU);c.clip();
  for(let i=0;i<400;i++){
   const k=rnd(i+954),d=rnd(i+11)*r;
   disk('#8a05250d',d*cos(i*4.3),cy+d*sin(i*4.3),2+24*k**3)
  }
  c.restore();
  // Broken cloud bands and a distant ridge of cedar forest.
  for(let i=0;i<53;i++){
   const v=rnd(i*2.17),x=(v-.5)*2*A,y=rnd(i+271)*288-38;
   const d=34+rnd(i+32)*214;
   cut('#33041b71',3+rnd(i)*15,x-d,y-4,x+d,y+7);
   cut('#ff59354b',1+rnd(i)*2,x-d*.32,y+6,x+d,y+10)
  }
  for(let j=0;j<3;j++){
   const y=318+j*47;
   for(let x=-A;x<=A;x+=5+j*3){
    const h=32+min(abs(x),539)*.22+22*sin(x*.021+j*4.5)+31*rnd(x+400*j);
    const k=['#6b0a23','#38051d',wood][j];
    poly(k,x-19,y+33,x-4,y-h*.6,x-7,y-h*.51,x,y-h,x+5,y-h*.51,x+3,y-h*.6,x+17,y+33);
    if(j===0)line('#dc243b',.75,x-4,y-h*.64,x,y-h)
   }
  }
  function post(x,top,bottom,w){
   rect(black,x-w/2-3,top,w+6,bottom-top);
   rect(grad(c.createLinearGradient(x-w/2,0,x+w/2,0),0,'#500519',.14,'#df2518',.36,'#9d0415',.78,'#490415',1,'#150613'),x-w/2,top,w,bottom-top);
   for(let y of [top+8,bottom-24]){
    rect('#230816',x-w*.67,y,w*1.34,16);rect('#aa3620',x-w*.69,y,w*1.38,2);
    rect('#e6531b',x-w*.63,y+11,w*1.26,2)
   }
   rect(black,x-w*.76,bottom-13,w*1.52,17);rect('#a2211d',x-w*.75,bottom-12,w*1.5,2)
  }
  function torii(x,y,w,h){
   post(x-w*.31,y+5,y+h,w*.081);post(x+w*.31,y+5,y+h,w*.081);
   const y2=y+h*.245;
   rect(wood,x-w*.48,y2,w*.96,h*.065);rect('#d72819',x-w*.48,y2,w*.96,h*.022);
   rect('#d9301c',x-w*.45,y+5,w*.90,h*.067);rect(wood,x-w*.43,y+14,w*.86,5);
   poly(black,x-w*.56,y-w*.069,x-w*.38,y-w*.015,x,y,x+w*.38,y-w*.015,x+w*.56,y-w*.069,x+w*.51,y+7,x,y+11,x-w*.51,y+7);
   line('#eb4325',1.7,x-w*.56,y-w*.069,x-w*.38,y-w*.015,x,y,x+w*.38,y-w*.015,x+w*.56,y-w*.069);
   rect(wood,x-w*.05,y+3,w*.10,y2-y+7);rect('#f06022',x-2,y+h*.12,4,h*.124)
  }
  for(let j=0;j<2;j++){
   c.save();c.scale(j?-1:1,1);
   for(let i=0;i<6;i++){
    const x=191+i**1.48*39,h=54+i*i*8.1;
    torii(x,shore-h,h*.79,h)
   }
   c.restore()
  }
  rect('#330316',-A,shore-15,2*A,15);
  rect('#fa3519',-A,shore-10,2*A,1);
  const lattice=(x,y,w,h)=>{
   rect('#490819',x-4,y-5,w+8,h+10);rect('#f67b2a',x,y,w,h);
   for(let i=0;i<8;i++)rect(wood,x+i*w/7-1,y,2.2,h);
   for(let i=0;i<5;i++)rect(wood,x,y+i*h/4-1,w,2);
   glow('#ff3922',x+w/2,y+h/2,w*.87,h*.73)
  };
  // Roof ridges, a tiled surface, toothed wooden rafters, brass trims and
  // lifted corner finials are emitted separately to preserve fine shadows.
  function roof(y,w,h){
   c.save();c.translate(0,y);
   const cap=.38*w;
   const arc=f=>h*(.98-.38*f**5);
   poly(wood,-w,.58*h,-w*.6,.12*h,0,0,w*.6,.12*h,w,.58*h,.75*w,h*1.12,-.75*w,h*1.12);
   for(const side of [-1,1]){
    c.save();c.scale(side,1);
    const painted=grad(c.createLinearGradient(0,0,0,h),0,'#480617',.36,'#160819',.69,'#0d0716',.9,'#330817',1,'#921423');
    for(let i=0;i<27;i++){
     const u=i/27,v=(i+1)/27;
     const x1=u*w,x2=v*w,a1=arc(u),a2=arc(v);
     poly(painted,u*cap-.3,0,v*cap+.3,0,x2+.3,a2,x1-.3,a1);
     line(i%3===0?'#b12420':'#680f1e',i%3===0?1.4:.86,u*cap,0,x1,a1-2);
     if(i>0){
      line(black,4.2,x1,a1+2,x2,a2+2);line(edge,1.64,x1,a1,x2,a2);
      line('#89201b',3.7,x1*.93,a1+6,x2*.93,a2+6);
      line('#180819',2,x1*.90,a1+8,x1*.85,a1+15);
      if(i%2===1)disk(gold,x1*.922,a1+5.4,1.33)
     }
    }
    poly(black,w*.63,h*.76,w*.9,h*.54,w*1.019,h*.04,w*.996,h*.58,w*.88,h*.84);
    line(gold,1.75,w*.85,h*.66,w*.96,h*.44,w*1.019,h*.04);
    line(black,6,cap-8,0,cap+4,-5,cap+10,-19);
    line(edge,1.8,cap-6,-2,cap+4,-8,cap+10,-19);
    c.restore()
   }
   rect(black,-cap-3,-3,cap*2+6,8);rect(edge,-cap-2,-4,cap*2+4,2);
   rect(black,-.73*w,h,.73*2*w,9);
   rect('#b42216',-.71*w,h+7,.71*2*w,2);
   c.restore()
  }
  function hall(){
   rect(black,-128,269,256,135);
   for(let j=0;j<2;j++)lattice(j?66:-109,308,43,55);
   rect(black,-69,210,138,72);
   for(let j=0;j<2;j++)lattice(j?10:-54,216,44,41);
   for(let x of [-126,-55,55,126])post(x,279,394,15);
   rect('#380516',-64,280,128,11);rect('#fc6724',-62,287,124,1.9);
   // An open central doorway leads through successively smaller gates.
   for(let j=0;j<7;j++){
    const d=.79**j,x=48*d,y=351-51*d;
    rect(j%2?'#9d1819':'#cf221d',-x,y,2*x,3*d+1);
    for(const sign of [-1,1]){
     rect(j%2?'#8f1018':'#ff4325',sign*x-2,y,4*d+1,85*d);
     rect(gold,sign*x,y,1.2,73*d)
    }
   }
   glow('#f62b12',0,351,43,44);disk('#ffe7a6',0,354,4);
   rect(wood,-163,383,326,22);
   for(let j=0;j<5;j++){
    const w=158+11*j,y=388+8*j;
    rect(black,-w,y,2*w,8);rect('#89201d',-w,y,2*w,2.1);
    rect('#ff4e20',-w*.4,y,2*w*.4,1)
   }
   for(let sign of [-1,1]){
    line('#501020',7,sign*59,384,sign*90,427);line(edge,1.8,sign*59,382,sign*90,425);
    line('#940d16',5,sign*70,371,sign*149,371);line(gold,1.45,sign*70,368,sign*149,368);
    for(let i=0;i<6;i++)rect('#cf271d',sign*(71+14*i)-1.8,365,3.6,22)
   }
   roof(237,206,56);roof(162,149,53);
   for(let i=0;i<4;i++){
    const y=158-i*9,w=19-i*3.6;poly(black,-w,y,0,y-12,w,y,0,y+2);
    line('#d9431e',1,-w,y,0,y-12,w,y)
   }
   line(black,3.7,0,159,0,94);disk(black,0,114,4);
   for(let sign of [-1,1]){
    c.save();c.scale(sign,1);
    for(let j=0;j<3;j++)lamp(58+30*j,287+j*2,8.4-j*.79);
    c.restore()
   }
  }
  function lamp(x,y,r){
   line(black,1.6,x,y-13,x,y);
   c.save();c.translate(x,y+r);c.scale(1,1.43);
   glow('#ff4118',0,0,r*3.15);disk('#ff481a',0,0,r);disk('#ffbc54',0,0,r*.79);disk('#fff7b5',0,0,r*.52);
   rect(black,-r*.65,-r*.93,1.3*r,2);rect(black,-r*.65,r*.84,1.3*r,2);
   for(let j=-2;j<=2;j++)rect('#99051394',-r*.95,r*j*.28,r*1.9,.83);
   c.restore()
  }
  hall();
  for(let k of [-1,1]){
   c.save();c.scale(k,1);
   torii(461,76,341,346);
   for(let i=0;i<6;i++){
    const x=168+21*i+9*i*i,h=29+12*i+2.1*i*i;
    post(x,shore-h-6,shore,4+i);
    lamp(x,shore-h-6-i*4,6+2.4*i)
   }
   // Tall gate posts framing the outer edge.
   post(588,-70,shore,64);
   c.restore()
  }
  rect('#100515',-A,shore,A*2,690-shore)
 }
 function underworld(c,D){
  const {a,t,A,impact,spread,release}=D;
  const {rect,glow,ellipse,cut,poly,line}=ink(c);
  const temple=cache('shrine',A,palace);
  if(temple){
   const {image,w,h,radius:r}=temple;
   const scale=1.02+(1-spread)*.29-.019*release;
   c.save();c.translate(0,shore);c.scale(scale,scale);
   c.drawImage(image,-r,-(shore+90),2*r,780);
   // Reflect scan lines across the waterline. The lateral displacement grows
   // in the foreground according to perspective and the travel of the wave.
   c.globalAlpha=a*.67;
   for(let i=0;i<57;i++){
    const y=i*4,u=i/57;
    const dx=(1+u*9)*(sin(i*.95-t*14)+.42*sin(i*1.2+t*24));
    const sy=h*(shore+90-y*1.23+u*4*sin(i+t*16))/780;
    c.drawImage(image,0,sy-5*h/780,w,6*h/780,-r+dx,y,2*r,4.3)
   }
   c.restore()
  }else palace(c,A);
  c.save();
  rect(grad(c.createLinearGradient(0,shore,0,620),0,'#c6272231',.52,'#6d111f39',1,'#16071da1'),-A,shore,A*2,250);
  c.globalCompositeOperation='lighter';c.globalAlpha=a*.49;
  glow('#fb3120',0,shore+8,318,63);
  glow('#ff2519',0,349,104,82);
  for(let i=0;i<112;i++){
   const x=(rnd(i+28)-.5)*A*2,y=shore+5+201*rnd(i+2)**1.69;
   const d=3+rnd(i+63)*32;
   c.globalAlpha=a*(.08+.32*sin(1.39*i+19*t)**2);
   cut(i%3?'#ff743c':'#ffbad1',.5+rnd(i)*.98,x-d,y,x+d,y+.55)
  }
  for(const x of [D.L,D.R]){
   for(let j=0;j<4;j++){
    const u=(.25*j+1.74*t)%1;
    c.globalAlpha=a*(1-u)*.64;
    ellipse('#ff7642',1.75,x,515,47+133*u,9+24*u)
   }
  }
  for(let i=0;i<85;i++){
   const u=(rnd(i+67)+t*(.28+.72*rnd(i+19)))%1;
   const x=(rnd(i)-.5)*2*A+36*sin(i+u*7),y=535-u*618;
   c.globalAlpha=a*sin(PI*u);
   const w=1+rnd(i+48)*1.67;
   cut('#ffa344',w,x,y,x+w*1.9,y-w*4.2);if(i%3===0)glow('#ff220c',x,y,w*4)
  }
  c.restore();
  // Braided hanging cords and folded paper streamers pass in front of the moon.
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   let oldX=62,oldY=-10;
   for(let j=1;j<=60;j++){
    const u=j/60,x=62+u*(A-62),y=-10+69*sin(PI*u)+72*u;
    line('#200412',6,oldX,oldY,x,y);line(j%2?'#9a2614':'#63101b',1.8,oldX,oldY+2,x,y+2);
    oldX=x;oldY=y;
    if(j%7===0){
     c.save();c.translate(x,y+2);c.rotate(.15*cos(j+t*10));
     poly('#f7ae7e',-4,0,4,0,-1,14,6,14,-2,28,6,28,0,36,-6,36,-2,28,-8,27,-3,17,-9,16);
     line('#531125',1,-7,15,5,15);c.restore()
    }
   }
   c.restore()
  }
  c.globalAlpha=a*.55*impact;glow('#ff492d',D.tx,D.ty,198,287)
 }
 function trap(c,D,front){
  const {a,t,tx:x,ty:y,impact,reduce}=D;
  if(t<.41)return;
  const {cut,glow,ellipse,poly}=ink(c);
  c.save();
  if(D.red){
   // Two families of razor blades descend with a deliberate offset in time.
   for(let j=0;j<2;j++){
    const dir=j?-1:1,slant=j?.63:-.77;
    for(let i=-6;i<=6;i++){
     if(front&&abs(i)>1)continue;
     const q=t-.023*j-.007*abs(i),u=step(.475,.60,q);
     const v=(1-step(.665,.822,q))*u;
     if(v<=0)continue;
     const pitch=66+(1-u)*110,cy=y+pitch*(i+.14*j);
     const d=(front?268:548)*dir;
     const x1=x+d,y1=cy+slant*d;
     const x2=x+d*(1-2*u),y2=cy+slant*(x2-x);
     c.globalAlpha=a*v*(front?.91:.59);
     cut('#230217',6.8,x1,y1,x2,y2);cut('#f70a2e',4.5,x1,y1,x2,y2);
     cut('#fff6c9',1.15,x1,y1,x2,y2)
    }
   }
   if(front){
    for(let j=0;j<3;j++){
     const u=step(.565+.053*j,.685+.053*j,t),v=sin(PI*u);
     if(v<.01)continue;
     c.globalAlpha=a*v;
     const angle=[.39,-.29,-.96][j],r=324,dx=r*cos(angle),dy=r*sin(angle);
     const k=1-2*min(1,u*2.6);
     cut('#ff2431',11,x+dx,y+dy,x+k*dx,y+k*dy);
     cut('#ffeeb9',4.7,x+dx,y+dy,x+k*dx,y+k*dy);
     glow('#ffb796',x+dx*(1-2*u),y+dy*(1-2*u),36)
    }
   }
  }else{
   const seal=step(.455,.61,t)*(1-step(.769,.893,t));
   c.globalCompositeOperation='lighter';
   for(let i=0;i<5;i++){
    c.globalAlpha=a*seal*(front?.66:.53);
    const r=98+(1-seal)*190+i*8;
    const tilt=(i-2)*.39+.2*sin(t*6);
    ellipse(i%2?'#b89cff':'#77ecff',1.4,x,y,r,214,tilt,front?0:PI,front?PI:TAU);
    const v=t*3+i*1.5;
    ellipse('#eeffff',2.1,x,y,r,214,tilt,v,v+.45)
   }
   if(!front){c.globalAlpha=a*seal*.63;glow('#1894ff',x,y,245,354)}
   for(let j=0;j<(front?19:54);j++){
    const i=j+(front?120:13),q=step(.504+.082*rnd(i),.845+.062*rnd(i+1),t);
    if(q===0||q===1)continue;
    const r=43+(.18+rnd(i+12))*315*(1-(1-q)**5),ang=i*2.39;
    const xx=x+cos(ang)*r,yy=y+sin(ang)*r*1.21;
    const d=(6+21*rnd(i+98))*sin(q*PI),xxd=d*cos(ang+q),yyd=d*sin(ang+q);
    c.globalAlpha=a*.46*sin(q*PI);poly(i%3?'#8aecff':'#baa0ff',xx+xxd,yy+yyd,xx-yyd*.35,yy+xxd*.35,xx-xxd,yy-yyd,xx+yyd*.3,yy-xxd*.3);
    c.globalAlpha=a*sin(q*PI);cut('#eeffff',1.44,xx+xxd,yy+yyd,xx-xxd,yy-yyd)
   }
  }
  c.restore()
 }
 return function sanctumFX(c,{kind,p,W,H,hx,bx,ground,hHero,hBoss,front,reduce}){
  if(p<=0||p>=.982||W<2||H<2)return;
  const red=kind==='enemyDomain',t=reduce?.636:p,scale=H/600,A=W/scale*.5;
  const L=hx/scale-A,R=bx/scale-A,tx=red?L:R,ty=(ground-(red?hHero:hBoss)*.48)/scale;
  const spread=step(.172,.405,t),release=step(.612,.864,t),impact=one(.528,.604,.722,t);
  const a=c.globalAlpha*step(0,reduce?.18:.071,p)*(1-step(.824,.982,p));
  const x=red?R-hBoss*.238/scale:L+hHero*.228/scale,y=(ground-(red?hBoss:hHero)*.635)/scale;
  const D={a,t,A:A*1.11,L,R,red,spread,release,impact,tx,ty,reduce};
  const {glow,ellipse,disk,rect,cut}=ink(c);
  const hue=red?'#ff1c31':'#278dff',light=red?'#ffd881':'#95f9ff';
  c.save();c.translate(W*.5,0);c.scale(scale,scale);c.lineJoin='round';
  try{
   c.globalCompositeOperation='source-over';
   if(!front){
    c.globalAlpha=a;rect(red?'#180016ad':'#060429a7',-D.A,-80,D.A*2,760);
    // Prepare the deterministic background at the start of the cast.
    if(red)cache('shrine',D.A,palace);else cache('cosmos',D.A,nebula);
    if(spread>0){
     const r=16+spread*hypot(abs(x)+D.A,542);
     c.save();
     if(spread<1){c.beginPath();c.arc(x,y,r,0,TAU);c.clip()}
     if(red)underworld(c,D);else cosmos(c,D);
     c.restore();
     if(spread<1){
      c.globalAlpha=a;ellipse(hue,17,x,y,r,r);ellipse('#ffffed',3,x,y,r+4,r+4);
      ellipse(light,1.3,x,y,r*1.1,r*1.1)
     }
    }
   }
   if(front&&t<.338){
    const u=step(.002,.21,t),z=a*(1-step(.184,.338,t)),r=16+u*61;
    c.globalAlpha=z*.77;glow(hue,x,y,r*2.54);
    c.globalAlpha=z;disk('#120820',x,y,r*.64);ellipse(light,2.7,x,y,r*.66,r*.66);
    for(let j=0;j<28;j++){
     const th=j*TAU/28+t*3.7,k=cos(th),l=sin(th),d=j%4===0?1.18:.99;
     cut(light,1.3,x+k*r*.74,y+l*r*.74,x+k*r*d,y+l*r*d);
     const q=(rnd(j+7)+3.6*t)%1,rr=r+181*(1-q)**2,phi=th+(red?0:q*1.85);
     c.globalAlpha=z*sin(PI*q);cut(j%3?light:hue,1.4,x+cos(phi)*rr,y+sin(phi)*rr,x+cos(phi-.05)*(rr+23),y+sin(phi-.05)*(rr+23))
    }
    c.globalAlpha=z;ellipse(light,1.36,x,y,r*.99,r*.99);
    if(red){
     for(let j=0;j<3;j++){const d=r*(.46-.12*j);ellipse(hue,2.8,x,y,d,d*.67,t*4+j*1.05)}
    }else{glow('#8ecfff',x,y,r*1.57,r*.15,-.24);glow('#ffffff',x,y,r*.38)}
   }
   trap(c,D,front)
  }finally{c.restore();c.beginPath()}
 }
})();

// Two passes, one timeline. The expanding field occludes the city while a
// sparse foreground pass lets the attack travel in front of the fighters.
function fieldFX(ctx, frame) {
  const {kind,p,W,H,hx,bx,ground,hHero,hBoss,front,reduce}=frame;
  if(kind==='domain'||kind==='enemyDomain')return sanctumFX(ctx,frame);
  if (kind!=='farm' || p<=0 || p>=.92 || W<2 || H<2) return;
  const pi = Math.PI, tau = 2*pi, cos = Math.cos, sin = Math.sin;
  const R = Math.min(W,H), px = Math.max(.58, Math.min(1.6,R/400));
  const lerp = (a,b,u) => a+(b-a)*u;
  const seed = a => {const v=sin(a*216.31+2.44)*15743.569;return v-Math.floor(v)};
  const smooth = (a,b,n) => {const u=Math.max(0,Math.min(1,(n-a)/(b-a)));return u*u*(3-2*u)};
  const alpha = ctx.globalAlpha*smooth(0,.09,p)*(1-smooth(.746,.92,p));
  const t = reduce ? .602 : p;
  const step = (a,b) => smooth(a,b,t);
  const charge = step(0,.30), spread = step(.32,.54), impact = step(.531,.61)*(1-step(.66,.795));
  const radius = Math.hypot(W*.71,H*.75);
  const startX = hx+.30*hHero;
  const startY = ground-hHero*.65;
  const tx = bx, ty = ground-hBoss*.47;
  const cx = lerp(startX,W*.50,spread);
  const cy = lerp(startY,H*.43,spread)-R*.125*sin(pi*spread);
  const color='#ffe064',light='#fffce0';
  const opacity = a => {ctx.globalAlpha = alpha*Math.min(1,Math.max(0,a))};
  function gradient(x1,y1,x2,y2,stops) {
    const g=ctx.createLinearGradient(x1,y1,x2,y2);
    for (const [at,c] of stops) g.addColorStop(at,c);
    return g;
  }
  function glow(x,y,w,h,c,a) {
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,c);g.addColorStop(.37,c+'77');g.addColorStop(1,c+'00');
    opacity(a);ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function ring(x,y,w,h,rot,c,a,l,from=0,to=tau) {
    ctx.beginPath();ctx.ellipse(x,y,w,h,rot,from,to);
    ctx.strokeStyle=c;ctx.lineWidth=l*px;opacity(a);ctx.stroke();
  }
  function disc(x,y,r,c,a) {
    ctx.fillStyle=c;opacity(a);ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function paintSky(stops) {
    ctx.fillStyle=gradient(0,0,0,H,stops);opacity(.99);
    ctx.fillRect(-W*.18,-H*.18,W*1.36,H*1.36);
  }
  // A thread of light with a razor-thin leading edge and a tapered tail.
  function stroke(x,y,x2,y2,s,c,a) {
    const d=Math.max(1,Math.hypot(y2-y,x2-x)), dx=(x2-x)/d*s, dy=(y2-y)/d*s;
    const u=x+(x2-x)*.61, v=y+(y2-y)*.61;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u-dy,v+dx);
    ctx.lineTo(x2,y2);ctx.lineTo(u+dy,v-dx);
    ctx.fillStyle=c;opacity(a);ctx.fill();
  }
  function windLeaf(x,y,w,a,ink,shine) {
    const dx=w*cos(a),dy=w*sin(a),bend=.13+.18*Math.abs(sin(a*1.6));
    ctx.beginPath();ctx.moveTo(x-dx,y-dy);ctx.quadraticCurveTo(x+dy*bend,y-dx*bend,x+dx,y+dy);
    ctx.quadraticCurveTo(x-dy*bend*1.5,y+dx*bend*1.5,x-dx,y-dy);
    ctx.fillStyle=ink;opacity(shine);ctx.fill();
    stroke(x-dx*.6,y-dy*.6,x+dx,y+dy,.56*px,'#fff9be',shine*.84);
  }

  function invocation() {
    const a=1-step(.31,.46), r=R*(.038+.055*charge);
    if (!a) return;
    glow(cx,cy,r*2.5,r*2.5,color,.62*a);
    for (let i=0;i<27;i++) {
      const k=seed(i), u=(t*2.84+k)%1, ang=i*2.39996 + u*2.2;
      const d=r+R*(1-u)**2*(.15+.24*k), x=cx+d*cos(ang), y=cy+d*sin(ang);
      const v=sin(u*pi)*a;
      windLeaf(x,y,R*(.012+.018*k),ang+.94,i%2?'#ffd05c':'#bbec6d',v);
    }
  }
  function farmSky() {
    paintSky([[0,'#114e65'],[.19,'#42909a'],[.36,'#e8c57e'],[.59,'#ffb04a'],[.68,'#ffe577'],[.91,'#ac5217'],[1,'#58230e']]);
    glow(cx,cy,W*.45,H*.57,'#ffad42',.95);
    for (let i=0;i<24;i++) {
      const a=i*pi/12+t*.213;
      const dx=radius*cos(a),dy=radius*sin(a);
      ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+dx,cy+dy);
      ctx.lineTo(cx+dx-dy*.084,cy+dy+dx*.084);
      opacity(.056+.11*seed(i));ctx.fillStyle='#fff093';ctx.fill();
    }
    for (let i=0;i<20;i++) {
      const k=seed(i), x=W*(k-.15+t*.36), y=H*(.09+.45*seed(i+312));
      stroke(x-W*.23,y+R*.055,x+W*.2,y-R*.005,R*(.004+.012*seed(i+72)),'#ffe3ad',.48);
    }
  }
  function sun(r) {
    glow(cx,cy,r*2.32,r*2.32,'#fffca8',.91);
    disc(cx,cy,r,gradient(cx,cy-r,cx,cy+r,[[0,'#fffdeb'],[.53,'#fffca1'],[1,'#ffb42c']]),.99);
    ring(cx,cy,r*1.08,r*1.08,0,'#ffee81',.94,2);
    ring(cx,cy,r*1.13,r*1.13,0,'#fff3bd',.84,1.1);
    ring(cx,cy,r*1.36,r*1.36,0,'#ffed8c',.87,2.8,pi*.74,pi*(.74+1.61*charge));
    for(let i=0;i<6;i++) {
      const a=i*pi/3+t;
      ring(cx,cy,r*1.43,r*1.43,0,'#ffe39b',.73,1.1,a,a+.76);
    }
  }
  function paddies() {
    // Mountains, backlit terraces and rows of rice receding to the horizon.
    for(let layer=0;layer<5;layer++) {
      const y=H*(.552+.075*layer), amp=layer<2?.068:.026;
      ctx.beginPath();ctx.moveTo(-.18*W,H*1.19);
      for (let i=-9;i<=59;i++) {
        const v=i/50, x=W*v;
        const yy=y+H*amp*(.5*sin(v*10+layer)+.27*sin(v*21+layer*8)+.12*seed(i)-.8*Math.abs(2*v-1));
        ctx.lineTo(x,yy);
      }
      ctx.lineTo(1.18*W,H*1.19);ctx.closePath();
      ctx.fillStyle=['#c88952','#996846','#dea12d','#b56e1c','#75420e'][layer];opacity(.91);ctx.fill();
      ctx.strokeStyle='#ffe38a';ctx.lineWidth=px*1.3;opacity(.84);ctx.stroke();
    }
    glow(cx,H*.57,W*.34,H*.125,'#ffdf79',.81);
  }
  function rice() {
    const rows=front?1:3;
    const count=Math.max(18,Math.min(front?46:104,Math.ceil(W/px/(front?19:9))));
    for (let j=0;j<rows;j++) {
      const y=front?H*1.066:H*(.785+.094*j);
      const height=H*(front?.174:.075+.031*j);
      const tint=front?'#4c2d0a':['#c38216','#965518','#653809'][j];
      const gold=front?'#ffd452':['#ffeb7d','#ffd43e','#ffaf21'][j];
      for(let i=-5;i<count+5;i++) {
        const k=seed(i+j*114), x=W*(i+.5*k)/count;
        const wave=sin(i/count*17-t*21+j*.76)+.42*cos(t*16-i/count*7);
        const h=height*(.73+.57*k+(front?.45*Math.abs(x/W-.5):0));
        const bend=h*(.27+.16*wave+.45*impact);
        const xx=x+bend, yy=y-h+.27*bend;
        const a=front?.92:.88;
        ctx.strokeStyle=tint;ctx.lineWidth=px*(front?1.96:1.12);
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-.1*bend,y-h*.95,xx,yy);
        opacity(a);ctx.stroke();
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-.15*h,y-h*.79,x-.31*h+.42*bend,y-h*.59);
        ctx.quadraticCurveTo(x-.14*h,y-h*.51,x,y);
        ctx.quadraticCurveTo(x+.15*bend,y-h*.69,x+.62*h+bend*.65,y-h*.63);
        ctx.quadraticCurveTo(x+.14*h,y-h*.51,x,y);
        ctx.fillStyle=tint;ctx.fill();
        const d=h*(front?.36:.31);
        stroke(xx-d*.16,yy,xx+d,yy+d*.52,d*.18,gold,.95);
        if(front || j===2) {
          ctx.fillStyle=front?'#ffe97b':'#fff198';
          ctx.beginPath();
          for (let n=0;n<5;n++) {
            const u=n*.19, qx=xx+d*u, qy=yy+d*(u*u*.48-.05);
            ctx.moveTo(qx,qy);ctx.lineTo(qx+d*.27,qy-d*.12);
            ctx.lineTo(qx+d*.17,qy+d*.09);
          }
          ctx.fill();
        }
      }
    }
  }
  function gust() {
    const n=front?12:42;
    for(let i=0;i<n;i++) {
      const k=seed(i+(front?863:0)), u=(k+t*(.91+.64*k))%1;
      const x=W*(1.34*u-.17), y=R*(.91-u*.73+.19*sin(7*u+i)+.24*(seed(i+15)-.5));
      const v=.56*cos(9*u+i)+i*.83+t*4;
      windLeaf(x,y,R*(front?.033:.014)*(.58+k),v,
        i%4===0?'#b8d537':i%2?'#ffe375':'#f3a22e',sin(pi*u)*.95*spread);
    }
    if(front) return;
    for(let i=0;i<10;i++) {
      const u=step(.33+i*.015,.66+i*.014);
      if(u<=0 || u>=1) continue;
      const y=H*(.44+.037*i), x=W*u;
      ctx.beginPath();ctx.moveTo(x-.75*W,y+.19*H);
      ctx.bezierCurveTo(x-.25*W,y-.31*H,x-.21*W,y+.28*H,x+.24*W,y-.23*H);
      ctx.strokeStyle=i%2?'#ffffd2':'#ffdf57';ctx.lineWidth=px*(i%3===0?3.1:1.4);
      opacity(.76*sin(u*pi));ctx.stroke();
    }
  }
  function contact() {
    if (t<.49 || t>.81) return;
    const u=step(.49,.81), fade=sin(pi*u);
    if (!front) glow(tx,ty,R*.29,R*.46,color,.81*impact);
    const count=front?2:5;
    for(let j=0;j<count;j++) {
      const v=(u+j/count)%1, k=sin(pi*v)*fade;
      const w=R*(.13+.31*v), y=ground-hBoss*v;
      const rotation=-.29+.17*v;
      const a=.18;
      ring(tx,y,w,w*.27,rotation,j%2?light:color,k*.83,front?1.95:3.1,a,a+(front?1.82:5.72));
    }
  }
  ctx.save();
  try {
    ctx.globalCompositeOperation='source-over';
    ctx.lineJoin='round';
    if (!front) {
      const boundary=R*.08+radius*spread;
      if (spread>0) {
        ctx.save();
        ctx.beginPath();ctx.arc(cx,cy,boundary,0,tau);ctx.clip();
        farmSky();
        ctx.restore();
        const edge=1-step(.44,.54);
        ring(cx,cy,boundary,boundary,0,color,edge*.69,14);
        ring(cx,cy,boundary,boundary,0,light,edge,2.1);
        ring(cx,cy,boundary*1.07,boundary*1.07,0,color,.71*edge,1.35);
      }
      invocation();
      const r=R*(.011+.055*charge+spread*.113+.014*impact);
      sun(r);
      if (spread>0) {
        ctx.save();ctx.beginPath();ctx.arc(cx,cy,boundary,0,tau);ctx.clip();
        paddies();rice();ctx.restore();
      }
    }
    if(spread) {
      if (front && spread>.55) {
        ctx.save();
        opacity(step(.44,.53));
        ctx.beginPath();ctx.arc(cx,cy,R*.08+radius*spread,0,tau);ctx.clip();
        rice();ctx.restore();
      }
      gust();
    }
    contact();
  } finally {
    ctx.restore();
    ctx.beginPath();
  }
}

// The last answered question supplies the geometry. No separate animation clock.
function mathCast(ctx, {q, t = 0, p, W, H, yes, reduce}) {
  if (!q?.diagram || !(p > 0 && p < .36) || W < 2 || H < 2) return;
  const [a, b, c, d] = (q.stem.match(/\d+/g) || []).map(Number);
  const {kind, ends, symbols} = q.diagram;
  if (!a || !['line', 'circle', 'square', 'triangle', 'sticks', 'seats', 'pattern'].includes(kind)) return;

  const tau = Math.PI * 2, dir = yes ? -1 : 1;
  const blue = yes ? '#65d9ff' : '#ff536a', gold = yes ? '#ffd074' : '#ffac8c';
  const white = yes ? '#eeffff' : '#fff1e7', ink = '#071120';
  const unit = Math.min(W / 940, H / 430), dx = dir * W * .21 / unit, dy = H * .20 / unit;
  function ease(from, to, at) {
    const r = Math.max(0, Math.min(1, (at - from) / (to - from)));
    return r * r * (3 - 2 * r);
  }
  // The edge nearest the caster leaves first. All paths end at the same focus.
  function project(x, y, at = p) {
    const u = reduce ? 0 : ease(.125, .304, at + dir * x * .00012);
    const k = (1 - u) * (reduce ? 1 : .84 + .16 * ease(0, .054, at));
    return {x: dx * u + x * k, y: dy * u + y * k - (dy * .45 - x * .08) * Math.sin(Math.PI * u), k};
  }
  function glow(x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  function link(v, w, color, weight = 3) {
    ctx.beginPath();
    ctx.moveTo(v.x, v.y);
    ctx.lineTo(w.x, w.y);
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function dot(v, radius, color) {
    ctx.beginPath();
    ctx.arc(v.x, v.y, radius, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function label(value, x, y, px, width, color = white) {
    const v = project(x, y);
    if (v.k < .16) return;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(v.k, v.k);
    ctx.font = '900 ' + px + 'px Arial, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = ink;
    ctx.strokeText(value, 0, 0, width);
    ctx.fillStyle = color;
    ctx.fillText(value, 0, 0, width);
    ctx.restore();
  }
  const center = project(0, 0);
  const alpha = ctx.globalAlpha * ease(0, .038, p) * (1 - ease(.31, .36, p));
  ctx.save();
  ctx.translate(W * .5, H * .34);
  ctx.scale(unit, unit);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = alpha;
  if (center.k > .08) {
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(center.k, center.k * .50);
    glow(0, 0, 145, '#050e22f5');
    glow(0, 0, 118, blue + '3b');
    ctx.restore();
    let expr;
    if (kind === 'line') {
      const adjust = q.title === '間距調整', between = q.title === '指定位置距離';
      const offset = ends - 1;
      let n;
      if (between) {
        n = a - 1;
        expr = `(${d}−${c})×${b}=${(d - c) * b}`;
      } else if (adjust) {
        n = a / b;
        expr = `${n + 1}−${a / c + 1}=${n - a / c}`;
      } else if (q.title === '端點判斷') {
        n = a / b;
        expr = `${a}÷${b}${['−1', '', '+1'][ends]}=${n + offset}`;
      } else if (q.title === '反推間隔') {
        n = b - offset;
        expr = `${a}÷${n}=${a / n}`;
      } else {
        n = a - offset;
        expr = `${n}×${b}=${n * b}`;
      }
      const point = i => project(-121 + 242 * i / n, -18);
      link(point(0), point(n), blue, 3.4);
      if (between) link(point(c - 1), point(d - 1), gold, 5);
      for (let i = 0; i <= n && i <= 40; i++) {
        if ((!i && ends !== 2) || (i === n && !ends)) continue;
        const mark = between ? i + 1 === c || i + 1 === d : adjust ? i % 2 : !i || i === n;
        const v = point(i), r = Math.min(5.3, 90 / n);
        dot(v, r + 1.1, ink);
        dot(v, r, mark ? gold : white);
      }
    } else if (kind === 'sticks') {
      const inverse = q.title === '逆推短棒', n = inverse ? (a - 1) / 3 : a;
      const size = Math.min(26, 240 / n), left = -n * size / 2;
      for (let i = 0; i <= n && i <= 40; i++) {
        const x = left + size * i, top = -21 - size / 2, bottom = top + size;
        const hi = project(x, top), lo = project(x, bottom), color = i % 2 ? blue : white;
        link(hi, lo, i ? color : gold, i ? 2.6 : 4.8);
        if (i) {
          link(project(x - size, top), hi, color, 2.6);
          link(project(x - size, bottom), lo, color, 2.6);
        }
      }
      expr = inverse ? `(${a}−1)÷3=${n}` : `3×${n}+1=${3 * n + 1}`;
    } else if (kind === 'pattern' && symbols?.length) {
      const n = symbols.length / 2, chosen = (a - 1) % n;
      for (let i = 0; i < n && i < 5; i++) {
        const v = project((i - (n - 1) / 2) * 43, -21), color = i === chosen ? gold : blue;
        const shape = symbols[i], count = {'★':10, '◆':4, '■':4, '▲':3}[shape];
        const size = v.k * (i === chosen ? 16 : 12);
        if (shape === '●') dot(v, size * .86, color);
        else if (count) {
          ctx.beginPath();
          for (let j = 0; j < count; j++) {
            const angle = tau * j / count - Math.PI / (shape === '■' ? 4 : 2);
            const r = shape === '★' && j % 2 ? size * .43 : size;
            ctx.lineTo(v.x + Math.cos(angle) * r, v.y + Math.sin(angle) * r);
          }
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
        }
      }
      expr = `${a}÷${n}`;
    } else if (kind === 'seats') {
      const start = Math.floor((a - 1) / 4) * 4;
      [1, 3, 4, 2].forEach((offset, i) => {
        const number = start + offset, x = [-90, -39, 39, 90][i];
        const v = project(x, -18), r = 18 * v.k;
        ctx.strokeStyle = number === a ? gold : blue;
        ctx.lineWidth = 2.8;
        ctx.strokeRect(v.x - r, v.y - r, 2 * r, 2 * r);
        label(String(number), x, -18, 23, 30, number === a ? gold : white);
      });
      expr = `${a}÷4`;
    } else if (kind === 'circle') {
      const n = q.title === '封閉路徑' ? a / b : b;
      const ring = i => project(-93 + 33 * Math.sin(i * tau / n), -33 * Math.cos(i * tau / n));
      for (let i = 0; i < n && i < 40; i++) link(ring(i), ring(i + 1), blue, 2);
      for (let i = 0; i < n && i < 40; i++) dot(ring(i), 3.25, i ? white : gold);
      label(`${a}÷${b}=${a / b}`, 40, 0, 27, 166);
    } else if (kind === 'triangle' || kind === 'square') {
      const tri = kind === 'triangle', count = tri ? a / 3 : a - 1;
      const vertices = tri ? [[-92,-37],[-52,32],[-132,32]] : [[-126,-34],[-58,-34],[-58,34],[-126,34]];
      vertices.forEach(([x,y], i) => {
        const [u,v] = vertices[(i + 1) % vertices.length];
        for (let j = 0; j < count && j < 40; j++) {
          dot(project(x + (u-x) * j / count, y + (v-y) * j / count), j ? Math.min(4, 26 / count) : 3.9, j ? blue : gold);
        }
      });
      label(tri ? `${a}÷3+1=${count + 1}` : `${a}×4−4=${count * 4}`, 42, 0, 26, 168);
    }
    if (expr) label(expr, 0, 21, 30, 248);
  }

  // A few short traces follow the same projected points as the glyphs.
  if (!reduce && p > .117) {
    const power = ease(.117, .29, p);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 35, y = 24 * Math.sin(i * 2.4);
      const head = project(x, y);
      ctx.globalAlpha = alpha * (.2 + .46 * power);
      link(project(x, y, p - .021), head, i % 3 ? blue : gold, 1.8);
      dot(head, 2.2, white);
    }
    ctx.globalAlpha = alpha * power;
    const r = 9 + power * 25 + 2 * Math.cos(t * 15);
    glow(center.x, center.y, r, blue);
    dot(center, r * .16, white);
    link({x:center.x - r, y:center.y}, {x:center.x + r, y:center.y}, gold, 1.9);
    link({x:center.x, y:center.y - .55*r}, {x:center.x, y:center.y + .55*r}, white, 1.5);
  }
  ctx.restore();
}

// Counterattacks share the battle's seekable timeline. All random samples
// are indexed by the object they belong to, never by the rendered frame.
function counterFX(ctx, {kind,p,W,H,hx,bx,ground,hHero,hBoss,front,reduce}) {
  const spear=kind==='enemyArrow', storm=kind==='enemyBolt', rupture=kind==='enemySpikes';
  if (!(spear||storm||rupture) || p<=0 || p>=.94 || W<2 || H<2) return;
  const {PI:pi,sin,cos,min,max,floor,abs}=Math, tau=2*pi;
  const rad=min(W,H), px=max(.55,min(1.75,rad/400));
  const t=reduce ? (spear?.501:storm?.56:.604) : p;
  const mix=(a,b,f)=>a+(b-a)*f;
  const hash=i=>{const x=13225.164*sin(31.783*i+1.16);return x-floor(x)};
  function ramp(a,b,v=t) {
    const u=min(1,max(0,(v-a)/(b-a)));return u*u*(3-2*u);
  }
  const visibility=ctx.globalAlpha*ramp(0,.085,p)*(1-ramp(.78,.94,p));
  const alpha=a=>{ctx.globalAlpha=visibility*min(1,max(0,a))};
  function gradient(x,y,X,Y,...stops) {
    const g=ctx.createLinearGradient(x,y,X,Y);
    stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));
    return g;
  }
  function glow(x,y,w,h,c,a) {
    if (a<=0 || w<=0 || h<=0) return;
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,c);g.addColorStop(.36,c+'88');g.addColorStop(1,c+'00');
    ctx.fillStyle=g;alpha(a);ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function shade(colors,a) {
    ctx.fillStyle=gradient(0,0,0,H,...colors);
    alpha(a);ctx.fillRect(-W*.14,-H*.14,W*1.28,H*1.28);
  }
  function line(c,width,a) {
    ctx.strokeStyle=c;ctx.lineWidth=width*px;alpha(a);ctx.stroke();
  }
  function poly(c,a,x,y,...coords) {
    ctx.beginPath();ctx.moveTo(x,y);
    for(let i=0;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
    ctx.closePath();ctx.fillStyle=c;alpha(a);ctx.fill();
  }
  function arc(x,y,w,h,tilt,c,width,a,from=0,to=tau) {
    ctx.beginPath();ctx.ellipse(x,y,w,h,tilt,from,to);line(c,width,a);
  }
  function streak(x,y,X,Y,w,c,a) {
    const f=w*px/max(1,Math.hypot(X-x,Y-y)), u=(X-x)*f, v=(Y-y)*f;
    const dx=mix(x,X,.64),dy=mix(y,Y,.64);
    poly(c,a,x,y,dx-v,dy+u,X,Y,dx+v,dy-u);
  }
  // A flame curls back on itself. Rotating this local basis works for both
  // the jet along the spear's axis and radial tongues from the explosion.
  function flame(x,y,len,width,angle,c,a,k) {
    const dx=len*cos(angle),dy=len*sin(angle);
    const u=width*sin(angle),v=-width*cos(angle);
    ctx.beginPath();ctx.moveTo(x-u,y-v);
    ctx.bezierCurveTo(x+dx*.29-u*1.6,y+dy*.29-v*1.6,x+dx*.59+u*k,y+dy*.59+v*k,x+dx,y+dy);
    ctx.quadraticCurveTo(x+dx*.6+u*(k+1.4),y+dy*.6+v*(k+1.4),x+dx*.33+u,y+dy*.33+v);
    ctx.quadraticCurveTo(x+u*.8,y+v*.8,x-u,y-v);
    ctx.fillStyle=c;alpha(a);ctx.fill();
  }
  function arrow() {
    const sx=bx-.16*H, sy=.33*H, tx=.275*W, ty=.43*H;
    const charge=ramp(0,.314),flight=ramp(.322,.52),burn=1-ramp(.52,.59);
    const hit=ramp(.501,.554)*(1-ramp(.628,.827));
    const x=mix(sx,tx,flight),y=mix(sy,ty,flight);
    const angle=Math.atan2(sy-ty,sx-tx);
    if(!front) {
      shade(['#230817','#340a10','#621412'],.28*charge+.19*hit);
      glow(x,y,rad*.44,rad*.35,'#ff3b01',burn*charge*.88);
      glow(x,ground,rad*.56,rad*.102,'#ff6000',charge*.55*burn);
      // Spiraling sparks condense onto a series of gold compression rings.
      for(let i=0;i<40 && burn;i++) {
        const k=hash(i), q=(k+t*2.65)%1, a=i*2.39996+q*1.8;
        const d=rad*(.015+(1-q)**2*(.19+.28*k));
        const X=x+d*cos(a),Y=y+d*sin(a);
        const w=sin(pi*q)*burn;
        streak(X,Y,X+d*.34*cos(a-.89),Y+d*.34*sin(a-.89),1.28+k,'#ffb91b',w);
      }
      for(let i=0;i<3;i++) {
        const q=ramp(.03+i*.062,.32+i*.044);
        const d=rad*(.31-.15*q+.028*i),a=q*(1-ramp(.33+i*.033,.47+i*.039));
        arc(sx+rad*(.13-i*.09),sy,d*.31,d,angle,'#ff610d',5,a*.5);
        arc(sx+rad*(.13-i*.09),sy,d*.31,d,angle,'#ffda4b',1.65,a);
      }
    }
    if (burn>0) {
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      const s=rad*(.11+.89*charge), v=charge*burn;
      if (!front) {
        const tail=s*(.23+.47*flight);
        for(let j=0;j<19;j++) {
          const a=(hash(j)-.5)*(.61-.35*flight);
          const b=s*.047*sin(j*6.84+t*17), len=tail*(.48+.59*hash(j+34));
          flame(s*.024,b,len,s*(.017+.017*hash(j)),a,j%3?'#ff5a00':'#ffb000',v*.69,1.49*sin(t*32+j));
        }
        glow(.3*tail,0,tail*.81,s*.09,'#ffc700',v*.91);
        for(let j=0;j<8;j++) {
          const d=s*.054*sin(t*41+j*.9);
          streak(0,d,tail*1.23,d*1.54,1.5,'#ffed92',v*.71);
        }
      } else {
        // Faceted spearhead, split fins and a white-hot spine.
        const tip=-s*.085*(1-flight), tail=s*(.28+.22*flight);
        poly('#ff8411',v,tip,0,s*.12,-s*.075,s*.085,0,s*.12,s*.075);
        poly('#fff686',v,tip,0,s*.118,-s*.054,s*.069,0,s*.118,s*.054);
        poly('#ffba26',v,tip,0,tail,-s*.026,tail*.84,0,tail,s*.026);
        streak(tip,0,tail*1.12,0,5.4,'#fffce3',v);
        for(let i=0;i<4;i++) {
          const d=s*(.08+.036*i), dy=s*(.077-.007*i);
          poly('#ffec5c',v,d,0,d+.09*s,-dy,d+.031*s,0,d+.09*s,dy);
        }
        glow(0,0,s*.075,s*.075,'#fffceb',v);
      }
      ctx.restore();
    }
    if(t<.51) return;
    // The contact produces an asymmetric crown of fire followed by a rising
    // plume, a ground reflection and longer-lived incandescent cinders.
    const u=ramp(.51,.82), blast=1-ramp(.655,.883);
    if(!front) {
      glow(tx,ty,rad*.69,rad*.68,'#ff3700',hit);
      glow(tx,ground,rad*.54,rad*.12,'#ff9b00',hit);
      for(let j=0;j<43;j++) {
        const a=j*2.39996, k=hash(j), q=sin(pi*min(1,u*(.7+.34*k)));
        const dist=rad*(.025+.18*u), len=rad*(.1+.4*k)*q;
        const X=tx+cos(a)*dist, Y=ty+sin(a)*dist-.23*rad*u*u;
        const dx=cos(a),dy=sin(a);
        flame(X,Y,len,rad*(.023+.047*k)*q,a-.54*u*dx,j%2?'#ff3100':'#ff7100',blast*.91,sin(j+u*8));
        flame(X,Y,len*.66,.029*rad*q,a-.4*u*dx,'#ffc000',blast,.74*cos(j+u*9));
        streak(X,Y,X+dx*len*1.17,Y+dy*len*1.17,2,'#ffdd56',q*blast);
      }
      glow(tx,ty-rad*.091*u,rad*.37,rad*.44,'#ffae00',hit*.96);
      glow(tx,ty,rad*.22,rad*.22,'#fffdd2',hit);
    } else {
      const d=rad*(.021+.38*ramp(.518,.704));
      arc(tx,ty,d*.75,d,.24,'#ff8500',6.4,hit*.72);
      arc(tx,ty,d*.75,d,.24,'#ffe572',1.7,hit);
      glow(tx,ty,rad*.167,rad*.133,'#ffed67',.83*hit);
      streak(tx-rad*.38,ty,tx+rad*.51,ty,2.8,'#fffce1',hit);
    }
    for(let j=0;j<(front?17:53);j++) {
      const k=hash(j+(front?735:0)), a=j*2.39996, v=ramp(.51+.07*k,.77+.16*k);
      const d=rad*(.14+.49*k)*(v*2-v*v);
      const X=tx+d*cos(a), Y=ty+d*sin(a)+v*v*rad*(k-.7);
      streak(X,Y,X-rad*.068*cos(a)*(1-v),Y-rad*.068*sin(a)*(1-v),1.1+1.78*k,
        j%3?'#ffbf28':'#ff6101',sin(pi*v));
    }
  }
  function thunder() {
    const cx=.247*W, cy=.126*H, charge=ramp(0,.386)*(1-ramp(.701,.943));
    const blue='#418cff', ice='#9efaff';
    if(!front) {
      shade(['#02021b','#080d33','#10124b'],.79*charge);
      glow(cx,cy,W*.52,H*.41,'#1635ff',.74*charge);
      ctx.save();ctx.translate(cx,cy);ctx.scale(1,.33);
      const r=rad*(.10+.31*charge);
      // Tapered bands of dark cloud rotate in opposite directions at the
      // edge and in the eye, defining a deep inverted funnel.
      for(let j=0;j<23;j++) {
        const k=hash(j), a=t*(j%2?-2.4:2.45)+j*2.39996;
        const d=r*(.31+.94*k), x=d*cos(a),y=d*sin(a);
        ctx.beginPath();ctx.moveTo(x*.32,y*.32);
        ctx.bezierCurveTo(x*.56-y,y*.56+x,-x*.73-y,-y*.73+x,-x*1.41,-y*1.41);
        ctx.bezierCurveTo(-x*.76-y*1.35,-y*.76+x*1.35,x*1.32-y*.75,y*1.32+x*.75,x*.32,y*.32);
        ctx.fillStyle=j%4?'#02051f':'#0c2477';alpha(charge*.76);ctx.fill();
        arc(0,0,d,d,0,k>.62?'#1435bd':'#698dfa',1.4+2*k,charge*(.33+.5*k),a,a+.87);
      }
      glow(0,0,r*.79,r*.79,'#067afe',charge);
      for(let j=0;j<10;j++) {
        const a=j*2.39996+t*7.3,d=r*(.21+.047*j);
        arc(0,0,d,d,0,j%3?ice:'#516bff',j%3?2:6,charge*.89,a,a+1.43);
      }
      ctx.restore();
      glow(cx,cy,r*.39,r*.11,'#e7fbff',charge);
      for(let j=0;j<31;j++) {
        const u=(hash(j)+t*1.35)%1;
        const x=cx+RNG(j)*rad*(.41-u*.37),y=mix(ground,cy,u);
        const endX=mix(x,cx,.074),endY=mix(y,cy,.092);
        streak(x,y,endX,endY,1+hash(j),j%3?blue:ice,charge*sin(pi*u)*.71);
      }
    }
    function RNG(i) {return hash(i+57)*2-1}
    for(let j=0;j<3;j++) {
      const at=.43+.12*j;
      if(t<at-.1 || t>at+.215) continue;
      const u=ramp(at-.071,at), power=ramp(at-.049,at+.003)*(1-ramp(at+.029,at+.157));
      const stopX=.232*W+(-.058+j*.068)*rad;
      const topX=cx+(.117-j*.11)*rad, length=ground-cy;
      const rootX=stopX+rad*(j===1?0:.064*(j-1));
      if (!front) {
        const q=ramp(at-.1,at);
        arc(stopX,ground,rad*(.23-.144*q),rad*(.05-.027*q),0,ice,1.48,q*(1-ramp(at,at+.08)));
        glow(stopX,ground,rad*.42,rad*.155,blue,power);
        glow(stopX,cy+length*.5,rad*.24,rad*.54,'#2969ff',power*.73);
        glow(topX,cy,rad*.26,rad*.084,'#d9faff',power);
      }
      if(u>0 && power>0) {
        // Each stepped leader and its forks keep their topology throughout
        // the pulse. Only the inner electric filament vibrates.
        const n=23, count=u*n;
        const knot=i=>{
          const v=min(i,count)/n, k=j*199+i;
          const bend=sin(v*pi)*rad*(.085*RNG(k)+.014*sin(t*69+i)+.076*sin(v*6+j));
          return [mix(topX,rootX,v)+bend,cy+v*length];
        };
        ctx.beginPath();ctx.moveTo(topX,cy);
        for(let i=1;i<=Math.ceil(count);i++) {
          const [x,y]=knot(i);ctx.lineTo(x,y);
          if (!front && i%4===0 && i<count-2) {
            const sense=i%8===0?1:-1;
            for(let k=1;k<=6;k++) {
              const v=min(k,count-i)/6;
              ctx.lineTo(x+sense*rad*v*(.13+.1*hash(k+i)),y+rad*v*(.16+.094*RNG(k+j)));
            }
            ctx.moveTo(x,y);
          }
        }
        if (front) {
          line('#3177ff',4.7,power*.67);line('#defcff',1.95,power*.95);
        } else {
          line('#1715cc',22,power*.27);line('#2346ec',12,power*.62);
          line('#419eff',6,power*.88);line('#c1fcff',2.55,power);
        }
      }
      const shock=ramp(at,at+.201);
      if(!shock || shock===1) continue;
      const d=rad*(.026+.34*shock);
      if(front) {
        arc(rootX,ground,d,d*.21,0,ice,2.1,sin(pi*shock));
        glow(rootX,ground,rad*.16,rad*.07,'#f4ffff',power);
      } else {
        for(let i=0;i<15;i++) {
          const ang=-pi*hash(i+j*90),len=d*(.38+.56*hash(i));
          const a=rootX+len*cos(ang),b=ground+len*sin(ang);
          streak(a,b,mix(a,rootX,.58),mix(b,ground,.58),1.66,i%2?blue:ice,sin(pi*shock));
        }
      }
    }
  }
  function fault() {
    const gold='#ffc15c', ruby='#ff154b', charge=ramp(.03,.29)*(1-ramp(.73,.94));
    if(!front) {
      shade(['#100617','#300415','#5d0017'],.5*charge);
      const q=ramp(.014,.587);
      glow(mix(bx,hx,q),ground,W*.23,H*.18,'#ec1a37',charge);
      // The fault arrives slightly before the crystals and splinters outward.
      ctx.beginPath();ctx.moveTo(.77*W,ground);
      for(let i=1;i<=Math.ceil(36*q);i++) {
        const x=W*(.77-i*.0166),y=ground+rad*(hash(i)-.5)*.051;
        ctx.lineTo(x,y);
        if(i%3===0) {
          const dir=i%2?1:-1;
          ctx.lineTo(x-rad*.032,y+rad*.041*dir);
          ctx.lineTo(x-rad*.011,y+rad*.079*dir);
          ctx.lineTo(x-rad*.071,y+rad*.115*dir);
          ctx.moveTo(x,y);
        }
      }
      line('#230218',13,charge);line(ruby,6,charge*.9);line(gold,1.9,charge);
    }
    // A crystal is composed of several independently shaded facets and a
    // central inclusion. All points retain their position relative to its tip.
    function crystal(x,y,w,h,lean,power,j) {
      const tip=x+lean, yy=y-h;
      const a=x+.40*lean-.94*w,b=y-.41*h;
      const c=x+.62*lean+.79*w,d=y-.56*h;
      const u=x+.23*lean+.04*w,v=y-.31*h;
      const shade=gradient(x,y,tip,yy,'#1e031e','#750831','#ff2c55','#ffbf6d');
      poly('#31041f',power,x-w,y,a,b,tip,yy,c,d,x+w,y);
      poly(shade,power,x-w,y,a,b,tip,yy,u,v,x+.28*w,y);
      poly('#520525',power,tip,yy,c,d,u,v);
      poly('#a80736',power,x+w,y,c,d,u,v,x+.28*w,y);
      poly('#ffcc75',power*.79,tip,yy,a,b,a+.18*w,b-.011*h);
      poly('#ff2d63',power*.84,u,v,x+.08*lean-w*.13,y-.08*h,x+.44*lean-.37*w,y-.47*h);
      poly('#ffb65b',power*.56,a,b,u,v,x-w*.8,y-.21*h);
      streak(tip,yy,u,v,1.36,'#ffdd91',power*.99);
      streak(tip,yy,c,d,1.95,gold,power*.83);
      streak(c,d,x+w,y,1.25,ruby,power);
      if (j%2===0) streak(a,b,x-w,y,1.41,'#ffee98',power*.9);
    }
    for(let j=0;j<=9;j++) {
      const at=.212+j*.041;
      if(t<at-.05) continue;
      const reach=ramp(at-.017,at+.091),tail=1-ramp(.681+.012*j,.833+.011*j);
      if(!tail) continue;
      const q=1-(1-reach)**2, force=ramp(at-.05,at+.024)*(1-ramp(at+.063,at+.173));
      const x=W*(.708-.056*j), y=ground+rad*(.022*hash(j)-.01);
      const h=rad*(.22+.17*hash(j+3)+.025*j+(j===8?.178:0))*q*tail;
      const w=rad*(.053+.037*hash(j+42)), lean=-h*(.18+.23*hash(j+229));
      if (!front) {
        glow(x,y,rad*.17,rad*.22,'#ff1c4c',.88*force);
        if (q) {
          // Secondary needles flare in fans behind each main spire.
          crystal(x+w*.48,y,w*.53,h*.72,lean+w*1.15,q*tail*.91,j);
          crystal(x-w*.44,y,w*.54,h*.76,lean-w*.94,q*tail*.92,j);
          crystal(x,y,w,h,lean,q*tail,j);
          glow(x+lean,y-h,rad*.099,rad*.098,'#ffaa4d',force);
          streak(x+lean-rad*.082,y-h,x+lean+rad*.083,y-h,1.9,'#fff4a2',force);
        }
      } else if (q) {
        // Low foreground facets leave the upper bodies readable.
        crystal(x-w*.4,y+rad*.027,w*.72,h*.23,-w*.47,q*tail*.94,j);
        const tilt=w*q*(j%2?.53:.79)*tail;
        poly('#171020',q*tail,x-w,y,x+w*.35,y-tilt,x+w,y+tilt*.88,x-w*.58,y+tilt*.68);
        poly('#5d3340',q*tail,x-w,y,x+w*.35,y-tilt,x+w*.6,y+tilt*.16,x-w*.58,y+tilt*.33);
        streak(x-w,y,x+w*.35,y-tilt,1.26,gold,q*tail);
      }
      const flight=ramp(at-.016,at+.288);
      if (flight===0 || flight===1) continue;
      for(let k=0;k<(front?3:9);k++) {
        const index=j*50+k+(front?28:0), r=hash(index);
        const dx=rad*(r-.52)*.55*flight;
        const z=flight*(1-flight)*4*(.11+.31*hash(index+29));
        const X=x+dx,Y=y-z*rad;
        const f=sin(pi*flight);
        if(k%3===0) {
          const a=flight*(2+r*6)+r,d=rad*(.008+.026*r),u=cos(a)*d,v=sin(a)*d;
          poly('#170c20',f,X-u,Y-v,X-v*.83,Y+u*.83,X+u,Y+v,X+v*.75,Y-u*.75);
          poly('#885052',f,X-u,Y-v,X+u,Y+v,X+v*.75,Y-u*.75);
          streak(X+u,Y+v,X+v*.75,Y-u*.75,1.06,gold,f);
        } else {
          streak(X,Y,X-dx*.26,Y+rad*(.5-flight)*.15,1.68,k%2?gold:ruby,f);
        }
      }
    }
  }
  ctx.save();
  try {
    ctx.lineJoin='round';
    ctx.globalCompositeOperation='source-over';
    if(spear) arrow();
    else if(storm) thunder();
    else fault();
  } finally {
    ctx.restore();
    ctx.beginPath();
  }
}

// The summoning seal, falling facets and claws use the same clock as makeFox.
// No per-frame randomness: seeking the timeline in either direction is stable.
function summonFX(ctx,{p,W,H,hx,ground,hHero,kind,reduce},front,in3d){
 if(kind!=='enemyFox'||p<=0||p>=.95||W<2||H<2)return;
 const {min,max,PI,sin,cos}=Math, tau=2*PI;
 const mix=(a,b,f)=>a+(b-a)*f;
 const t=reduce?.355:p;
 const step=(a,b,v=t)=>{const u=max(0,min(1,(v-a)/(b-a)));return u*u*(3-2*u)};
 const alpha=step(0,.085,p)*(1-step(.765,.91,p));
 const mint='#6bffeb',ice='#eeffff',gold='#ffcf73',teal='#00a5bf';
 const lx=step(.411,.62),air=sin(PI*lx),back=step(.657,.87);
 const crouch=step(.317,.428)*(1-step(.428,.536));
 const x=W*(.507-.102*lx+.059*back)+.021*H*crouch;
 const r=min(.133*H,W*.088),stroke=max(.65,r/51);
 let targetX=hx,targetY=ground-hHero*.49;
 ctx.save();
 // WebGL uses an orthographic overlay. Undo the Canvas lens just for this
 // overlay, mapping the animated player's contact point into that projection.
 if(in3d&&ctx.getTransform&&ctx.canvas?.width){
  const m=ctx.getTransform(),d=ctx.canvas.width/W;
  targetX=(hx*m.a+m.e)/d;targetY=(targetY*m.d+m.f)/d;
  ctx.setTransform(d,0,0,d,0,0);
 }
 const polygon=(color,points)=>{
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
  ctx.closePath();ctx.fill();
 };
 const flare=(cx,cy,radius,color)=>{
  if(radius<=0)return;
  const g=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,125,170,0)');
  ctx.fillStyle=g;ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2);
 };
 if(!front){
  const X=x+r*.9,Y=.836*H,R=r*(2.34+air*.34)*(.1+.9*step(0,.163));
  // Twelve faceted inlays and three turning arcs on the wet pavement.
  ctx.save();ctx.translate(X,Y);ctx.scale(1,.203);
  ctx.globalAlpha=alpha*.78;flare(0,0,R*1.37,'#15cbc9');
  ctx.globalCompositeOperation='lighter';ctx.rotate(t*2.6);
  for(let i=0;i<3;i++){
   ctx.strokeStyle=i===2?gold:mint;ctx.lineWidth=stroke*(i===1?2:3.6);
   ctx.beginPath();ctx.arc(0,0,R*(1-i*.129),0,tau);ctx.stroke();
  }
  for(let i=0;i<12;i++){
   ctx.rotate(PI/6);
   polygon(i%4?teal:gold,[.72*R,0,.925*R,-.078*R,1.08*R,0,.926*R,.079*R]);
   polygon(ice,[.82*R,0,.925*R,-.045*R,1.035*R,0]);
   if(i%4===0){
    ctx.lineWidth=stroke*5;ctx.strokeStyle=mint;
    ctx.beginPath();ctx.arc(0,0,R*.59,.01,1.72);ctx.stroke();
   }
  }
  ctx.restore();
  // Edge crystals rise around, rather than across, the fox's silhouette.
  for(let j=0;j<18;j++){
   const u=(j*.618034+t*2.3)%1,side=j%2===0?1:-1;
   const px=X+side*R*(.82+.21*sin(j*2.11+u*4)),py=Y-u*H*(.42+.22*cos(j));
   const h=r*(.06+.19*(.5+.5*sin(j*5)))*sin(PI*u);
   ctx.globalAlpha=alpha*.78;
   polygon(j%3===0?gold:mint,[px,py-h,px+h*.22,py,px,py+h,px-h*.2,py]);
   polygon(teal,[px,py-h,px+h*.22,py,px,py+h]);
  }
  if(!in3d){
   // Low-power renderer. Articulated paper tails, layered mane and dark
   // sapphire muzzle share the 3D fox's leap, silhouette and contact point.
   const y=H*(.61-.15*step(0,.236)+.063*crouch-.097*air-.053*back);
   const s=r*(.46+.54*step(.018,.207))*(1+air*.08);
   ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(s,s);
   flare(.45,.04,2.9,'#35fcdf');
   const fan=step(.122,.38);
   for(let j=2;j>=0;j--){
    ctx.save();ctx.translate(.38,.79);
    ctx.rotate(.98*(1-fan)+.15+j*.51+.25*air+.045*sin(14*t+j));
    const L=1.96+j*.19;
    polygon('#070c25',[0,.19,.26,-.83,.15,-L*.73,.64,-L,.5,-L-.72,1.15,-L+.12,.87,-1,1.03,-.51,.57,.2]);
    polygon('#305477',[.12,.05,.3,-.85,.19,-L*.73,.62,-L+.04,.74,-1.26,.49,-.67]);
    polygon('#0097a4',[.39,-.71,.44,-1.43,.64,-L-.1,1.06,-L+.1,.8,-1.06]);
    polygon(mint,[.57,-L+.4,.51,-L-.71,1.1,-L+.09,.91,-L+.02,.75,-L+.22]);
    polygon(gold,[.14,.02,.6,-.79,.92,-.9,.67,-.58]);
    polygon(ice,[.5,-L-.72,.78,-L+.08,.55,-L+.28]);
    ctx.restore();
   }
   ctx.rotate(-.105-.086*air+.13*lx);
   polygon('#05091e',[-.85,-.41,0,-.95,.85,-.41,.66,.68,.08,1.12,-.3,1.11,-.8,.62]);
   for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    const ear=.93+fan*.25;
    polygon('#10152d',[.22,-.64,ear,-1.97,1.07,-.06,.65,.34]);
    polygon(gold,[.22,-.64,ear,-1.97,ear-.14,-1.46,.42,-.5]);
    polygon('#157889',[.44,-.58,ear-.08,-1.64,.9,-.31]);
    polygon(mint,[.61,-.4,ear-.08,-1.64,.77,-.4]);
    for(let i=0;i<3;i++){
     const by=-.57+i*.41,bx=1.16+fan*(.35-.06*i);
     polygon('#090d23',[.43,by+.14,bx,by-.18,.93,by+.48,.36,by+.72]);
     polygon(i===1?'#4c7992':'#274364',[.58,by+.2,bx,by-.18,.9,by+.3]);
     polygon(i===1?gold:mint,[.75,by+.1,bx,by-.18,bx-.28,by+.065]);
    }
    polygon(side===1?'#1e324b':'#486885',[0,-.99,.79,-.56,.86,-.24,0,.13]);
    polygon('#050918',[.09,.17,.96,-.31,.61,.29,.32,.42]);
    polygon(gold,[.07,.1,.91,-.4,.65,-.17]);
    polygon(mint,[.14,.19,.76,-.12,.48,.23]);
    polygon(ice,[.21,.19,.62,.005,.45,.16]);
    polygon('#9cb8cc',[.24,.36,.95,.16,.43,.58,-.17,.93]);
    polygon('#365579',[.42,.52,1.07,.29,.61,.66,.04,.87]);
    ctx.restore();
   }
   polygon('#fac569',[0,-.82,.173,-.42,0,.023,-.173,-.42]);
   polygon(ice,[0,-.71,.106,-.42,0,-.11,-.106,-.42]);
   const mouth=.16*step(.34,.56)*(1-step(.65,.76));
   polygon('#09091c',[-.57,.62,.44,.62,.14,1.01+mouth,-.42,1.01+mouth]);
   for(const dx of [-.44,.165])polygon(ice,[dx,.68,dx+.18,.63,dx+.067,.884+mouth]);
   polygon('#d7f1ff',[0,.06,.35,.6,-.19,.81,-.61,.61]);
   polygon('#7898ab',[0,.06,.35,.6,-.19,.81]);
   polygon('#060916',[-.4,.576,.049,.584,-.17,.791]);
   polygon(teal,[-.44,1+mouth,.15,1+mouth,-.16,1.16+mouth]);
   ctx.restore();
  }
 }else if(p>.493&&p<.868){
  // Rake sweeps out of the near paw. The tips cross the torso at .62.
  const progress=reduce?.63:p;
  const fade=step(.493,.576,p)*(1-step(.682,.847,p));
  const ax=mix(.294*W+.45*r,.41*W,reduce?1:0),ay=H*.592;
  const ex=targetX-r*.72,ey=targetY-r*.5;
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.74*fade;
  flare(ax,ay,r*.59,'#31dbcc');
  for(let j=-1;j<=1;j++){
   const reach=step(.515+j*.013,.653+j*.008,progress);
   if(reach<=0)continue;
   const a=ax+j*r*.083,b=ay+j*r*.245;
   const c=mix(ax,ex,.52),d=mix(ay,ey,.42)+r*(.63+j*.36);
   const e=ex-j*.32*r,f=ey+j*.59*r;
   const point=(start,control,end,u)=>start*(1-u)*(1-u)+2*control*u*(1-u)+end*u*u;
   const start=step(.631,.819,progress)*reach;
   const headX=point(a,c,e,reach),headY=point(b,d,f,reach);
   const tailX=point(a,c,e,start),tailY=point(b,d,f,start);
   const cx=tailX+(reach-start)*mix(c-a,e-c,start);
   const cy=tailY+(reach-start)*mix(d-b,f-d,start);
   for(const band of [1,.4,.104]){
    ctx.globalAlpha=fade*(band===1?.23:.9);
    ctx.fillStyle=band===1?teal:band===.4?mint:ice;
    ctx.beginPath();ctx.moveTo(tailX,tailY);
    ctx.quadraticCurveTo(cx,cy-r*.15*band,headX,headY);
    ctx.quadraticCurveTo(cx,cy+r*.31*band,tailX,tailY);ctx.fill();
   }
  }
  if(p>=.62){
   const burst=step(.62,.862,progress);
   ctx.globalAlpha=(1-step(.62,.79,p))*(reduce?.28:.85);
   flare(targetX,targetY,r*1.16,'#b4ffef');
   if(!reduce)for(let i=0;i<17;i++){
    const a=i*2.399,dx=cos(a),dy=sin(a);
    const len=r*(.52+.38*sin(7*i)+2.89*burst),tip=len+r*(.32+.24*cos(i));
    const px=targetX+dx*len,py=targetY+dy*len+burst*burst*r;
    polygon(i%3?mint:gold,[px-dy*r*.049,py+dx*r*.049,px+dx*(tip-len),py+dy*(tip-len),px+dy*r*.049,py-dx*r*.049]);
   }
  }
 }
 ctx.restore();
}

// Canvas counterpart for low-power displays, CPU graphics and context loss.
// Position and size are in the same pre-camera pixels as the fighter sprites.
function relic2D(ctx,key,x,y,h,t,active,p,enemy,reduce){
 if(!(h>0))return;
 const {cos,sin,PI,min,max}=Math,TAU=2*PI;
 const c=ctx,reverse=key==='back',cube=key==='lock'||reverse;
 const gold='#ffe5a1',bronze='#995132',ink='#0b1023',silver='#cce6fa';
 const accent=reverse?'#65fff5':cube?'#ff523a':key==='court'?'#ffc259':'#cf87ff';
 const stroke=(a,col,w=1,closed=false)=>{
  c.beginPath();a.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(closed)c.closePath();
  c.lineWidth=w;c.strokeStyle=col;c.stroke()
 };
 const shape=(a,col,outline=ink,w=1)=>{
  c.beginPath();for(const [i,pt] of a.entries())i?c.lineTo(...pt):c.moveTo(...pt);
  c.closePath();c.fillStyle=col;c.fill();if(outline){c.strokeStyle=outline;c.lineWidth=w;c.stroke()}
 };
 const oval=(x,y,a,b,inside,edge,w=1,angle=0)=>{
  c.beginPath();c.ellipse(x,y,a,b,angle,0,TAU);
  if(inside){c.fillStyle=inside;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
 };
 const colors=(g,arr)=>{arr.forEach((v,i)=>g.addColorStop(i/(arr.length-1),v));return g};
 const gradient=(x,y,a,b,...arr)=>colors(c.createLinearGradient(x,y,a,b),arr);
 const aura=(x,y,r,col)=>oval(x,y,r,r,colors(c.createRadialGradient(x,y,0,x,y,r),[col+'d2',col+'50',col+'00']));
 const diamond=(x,y,w,d,color)=>shape([[x-w,y],[x,y-d],[x+w,y],[x,y+d]],color,gold,.6);
 const bar=(a,b,r,col)=>{stroke([a,b],ink,r+1.5);stroke([a,b],col,r)};
 const fl=active&&!reduce?max(0,1-Math.abs(p-.519)*6.2):0;
 const cast=active&&enemy&&!reduce?min(1,max(0,p*3))*max(0,min(1,(.52-p)*11)):0;
 t=reduce?0:t;
 c.save();c.translate(x,y);c.scale(h*.01,h*.01);c.lineJoin='round';c.lineCap='round';
 oval(0,-2,40,6,'#020719a4');oval(0,-2,31+2*fl,5,null,accent,.6);
 c.translate(0,-51+sin(t*2.2)*1.3-3*cast);c.rotate(!enemy?.11*fl:0);
 aura(0,0,53+7*cast,accent);
 if(cube){
  c.rotate(-.11+.049*sin(t*1.3));
  const edge=reverse?'#75fbff':gold,wire=reverse?'#07caee':'#ed2539';
  const gap=reverse?1+9*fl:0;
  // Parallel projection keeps opposite edges aligned, even during the split.
  for(const side of [-1,1]){
   c.save();c.translate(0,gap*side);
   const front=gradient(-35,-24,14,26,...(reverse?['#f7fff4','#6fb4be','#eef7ed']:['#627191','#16182f','#462139']));
   const roof=reverse?'#e6fcff':'#485675',face=reverse?'#437987':'#0f1526';
   const hi=side<0?-21:5,lo=hi+26;
   shape([[-34,hi-7],[12,hi+4],[35,hi-10],[-11,hi-21]],roof,edge,1.1);
   shape([[-34,hi-7],[12,hi+4],[12,lo+4],[-34,lo-7]],front,edge,1);
   shape([[12,hi+4],[35,hi-10],[35,lo-10],[12,lo+4]],face,edge,1);
   if(side<0){
    shape([[-24,-28],[-10,-37],[25,-30],[11,-20]],face,edge,1);
    oval(0,-28,11,5,ink,edge,1,.15);
    diamond(0,-28,6,3,accent);
   }
   for(const a of [-1,1]){
    const P=(u,v)=>a<0?[-34+46*u,hi-7+11*u+26*v]:[12+23*u,hi+4-14*u+26*v];
    stroke([P(.08,.1),P(.92,.1),P(.92,.9),P(.08,.9)],edge,.7,true);
    for(const i of [.09,.91])for(const j of [.13,.87])diamond(...P(i,j),1.2,1.45,bronze);
    for(const i of [.22,.76]){
     stroke([P(i,.14),P(i,.28),P(i+.067,.28)],edge,1);
     stroke([P(i,.86),P(i,.72),P(i-.057,.72)],edge,1);
    }
    const A=P(0,.34),B=P(1,.68);
    bar(A,B,3.7,wire);stroke([A,B],reverse?'#d7ffff':'#ff9784',.6);
    for(let j=1;j<(a<0?13:7);j++){
     const u=j/(a<0?13:7),v=.34+.34*u;
     stroke([P(u-.023,v-.06),P(u+.023,v+.06)],bronze,.57);
    }
   }
   c.restore()
  }
  if(reverse){
   aura(-11,3,23,accent);diamond(-11,3,10,12,ink);diamond(-11,3,7,8,accent);
   for(let i=0;i<6;i++){
    const a=t*.43+i*PI/3;
    oval(-11+13*cos(a),3+13*sin(a),1,1,gold)
   }
  }else{
   oval(-11,-1,6.5,9,null,ink,4);oval(-11,-1,6.5,9,null,gold,2.4);
   shape([[-23,-1],[0,4],[0,19],[-23,14]],gradient(-20,-2,0,15,bronze,gold,bronze),ink,1.4);
   diamond(-11,9,7,6,ink);oval(-11,8,2,2,wire);
   for(const s of [-1,1]){
    const a=-11+s*6,b=a+sin(t*2+s)*2;
    bar([a,16+s],[b,27+s],1.7,wire);
    shape([[b,24+s],[b-3,32+s],[b+3,33+s]],wire,bronze,.9);oval(b,24+s,2,2,gold);
   }
  }
 }else if(key==='court'){
  const gild=gradient(-5,0,5,0,bronze,gold,bronze);
  bar([0,-34],[0,33],7,gild);
  oval(0,35,17,4,bronze,gold);oval(0,32,14,4,gild,gold);
  diamond(0,-38,5,9,gold);diamond(0,-38,3,5,'#f33550');
  const a=.13*sin(t*1.48)-cast*.28+fl*.17;
  const ends=[-1,1].map(s=>[s*29*cos(a),-22+s*29*sin(a)]);
  bar(...ends,3.7,gold);oval(0,-22,6,6,bronze,gold);diamond(0,-22,3,4,'#ff334c');
  for(const [i,[x,y]] of ends.entries()){
   oval(x,y,2.4,2.4,ink,gold);
   for(const s of [-1,1])bar([x,y+2],[x+s*12,y+27],.8,gold);
   shape([[x-12,y+27],[x-6,y+32],[x+6,y+32],[x+12,y+27]],bronze,gold,1.4);
   oval(x,y+27,12,2.5,ink,gold);
   diamond(x,y+22,5,7,i?'#ff4569':'#6fffff')
  }
  c.save();c.translate(20-16*fl,28-13*cast);c.rotate(.29+.76*cast-.55*fl);
  bar([-31,0],[9,0],5,bronze);bar([-11,0],[9,0],6,ink);
  for(const x of [-13,10])bar([x,-2.2],[x,2.2],3.4,gold);
  const oak=gradient(-39,0,-19,0,'#231322','#8c3544','#1f1421');
  shape([[-38,-12],[-20,-12],[-20,12],[-38,12]],oak,gold,1.2);
  for(const y of [-12,12,0])bar([-38,y],[-20,y],4.2,gold);
  diamond(-29,0,3,4,'#ff454b');c.restore()
 }else{
  const R=32.5;
  for(let j=0;j<29;j++){
   const a=j*TAU/29+t*.39,b=a+.105,r=38+2*sin(j*4),q=43+2*sin(j*5)+3*fl;
   const P=(a,r)=>[r*cos(a),r*sin(a)];
   shape([P(a,r-3),P(a-.045,r+1),P(b,q),P(a+.042,r)],j%2?'#615ac0':'#2f153e',j%3?gold:'#c6c5ff',.8);
  }
  const sky=gradient(0,-R,0,R,'#ccedff','#1a2351','#090a1c','#973446','#110e27','#0b0821','#5a3f95');
  oval(0,0,R,R,sky,'#ffc28b',.9);
  c.save();c.beginPath();c.arc(0,0,R,0,TAU);c.clip();c.rotate(-.12);
  aura(13,-3,19,'#ff803e');oval(13,-3,3.5,3.5,'#ffe791');
  for(let j=-15;j<16;j++){
   const x=j*2.2,y=3+Math.abs(j)*.28-7*(1+sin(j*27.9))*.5;
   shape([[x,y],[x+2.34,y],[x+2.34,19],[x,19]],'#0c0c20',null);
   if(j%3)stroke([[x,y],[x+2,y]],'#ffc071',.44);
  }
  oval(-15,-19,9,2.3,'#a3c4ff',null,0,-.62);
  oval(0,0,R-1,R-1,null,'#acb4ff',.6);
  c.restore();oval(0,0,43,23,null,'#ffd18a',.8,-.53-.1*sin(t*.77));
 }
 c.restore();
}

// Each encounter replays off the action's normalized pose clock. The two
// layers share trajectories so vines, swarms and chains can encircle the rig.
function encounterFX(ctx,params,front){
 const {kind,p,W,H,hx,bx,ground,hHero,hBoss,reduce}=params;
 if(params.event===8&&kind==='enemyWake')return;
 const root=kind==='enemyRoot',moth=kind==='enemyMoth',seal=kind==='enemySeal';
 const wave=kind==='enemyWake',court=kind==='enemyScales',ladder=kind==='ladder';
 if(!(root||moth||seal||wave||court||ladder)||p<=0||p>=.987||W<1||H<1)return;
 const {sin,cos,PI,min,max,pow,abs,floor,hypot}=Math,TAU=2*PI,c=ctx;
 const unit=H/400,w=W/unit,g=ground/unit,h=hHero/unit,b=hBoss/unit;
 const X=hx/unit,Y=g-.47*h,B=bx/unit,D=g-.49*b;
 const impact=ladder?.6:.55,t=reduce?impact+.016:p;
 const mix=(a,b,t)=>a+(b-a)*t,lim=u=>min(1,max(0,u));
 const rnd=i=>{const q=sin(i*112.293+12.62)*4775.7;return q-floor(q)};
 const f=(a,b,u=t)=>{const v=lim((u-a)/(b-a));return v*v*(3-2*v)};
 const kick=f(impact-.03,impact+.024)*(1-f(impact+.045,impact+.22));
 const alpha=c.globalAlpha*f(0,.094,p)*(1-f(.777,.985,p));
 const opacity=n=>c.globalAlpha=alpha*lim(n);
 const gold='#ffcb68',ivory='#fff7c0',dark='#090921',ice='#e1ffff';
 function stroke(col,width=1,a=1){opacity(a);c.strokeStyle=col;c.lineWidth=width;c.stroke()}
 function fill(col,a=1){opacity(a);c.fillStyle=col;c.fill()}
 function path(coords,closed){
  c.beginPath();c.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  if(closed)c.closePath()
 }
 function poly(coords,col,a=1,edge=null,width=1){
  path(coords,true);fill(col,a);if(edge)stroke(edge,width,a)
 }
 function line(coords,col,width=1,a=1){path(coords,false);stroke(col,width,a)}
 function oval(x,y,r,q,col,width=1,a=1,angle=0,start=0,end=TAU){
  if(r<=0||q<=0||a<=0)return;
  c.beginPath();c.ellipse(x,y,r,q,angle,start,end);stroke(col,width,a)
 }
 function grad(x,y,X,Y,...colors){
  const g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 }
 function glow(x,y,r,q,col,a=1){
  if(r<=0||q<=0||a<=0)return;
  c.save();c.translate(x,y);c.scale(r,q);
  const rad=c.createRadialGradient(0,0,0,0,0,1);rad.addColorStop(0,col);rad.addColorStop(.35,col+'71');rad.addColorStop(1,col+'00');
  c.fillStyle=rad;opacity(a);c.fillRect(-1,-1,2,2);c.restore()
 }
 function flare(x,y,r,col,a=1){
  poly([x,y-r,x+r*.15,y-r*.14,x+r*.77,y,x+r*.15,y+r*.14,x,y+r,x-r*.14,y+r*.14,x-r*.77,y,x-r*.14,y-r*.14],col,a)
 }
 function spike(x,y,a,b,r,col,op=1){
  const u=(a-x),v=(b-y),d=r/max(hypot(u,v),.1),s=x+u*.61,z=y+v*.61;
  poly([x,y,s-v*d,z+u*d,a,b,s+v*d,z-u*d],col,op)
 }
 function burst(x,y,dist,col,a,sy=1,count=18){
  if(a<=.001)return;
  for(let i=0;i<count;i++){
   const r=rnd(i+27),k=i*2.39996,d=dist*(.62+r*.63),u=d*cos(k),v=sy*d*sin(k);
   spike(x+u*.2,y+v*.2,x+u,y+v,.84+r*1.71,i%3?col:ice,a)
  }
 }
 function sky(col,v=.5){
  opacity(v);c.fillStyle=grad(0,-25,0,390,col+'ee',col+'66',col+'ba');
  c.fillRect(-w*.3,-120,w*1.6,620)
 }
 c.save();c.scale(unit,unit);c.lineJoin='round';c.lineCap='round';
 if(root){
  const leaf='#c7ff61',mint='#3bffb6',ochre='#7a9a28';
  if(!front){
   sky('#052823',.75);
   const reach=f(.063,.411),tip=mix(B,X,reach);
   for(let i=0;i<5;i++){
    const a=[];
    for(let j=0;j<=22;j++){
     const u=j/22,x=mix(B,tip,u);
     a.push(x,g-9+9*sin(u*17+4*i)+10*i-18-47*sin(u*PI)*rnd(i))
    }
    line(a,'#140c1c',7);line(a,i%2?ochre:mint,1.65,.86)
   }
   glow(tip,g,135,42,mint,.85);
   glow(X,Y,148,188,mint,.75*f(.38,.57));
  }
  // The climbing stalks stay behind the head; tapered spines grow from their joints.
  for(let i=0;i<5;i++){
   const side=i%2?1:-1,r=rnd(i),up=f(.195+.027*i,.489+.021*i);
   if(up<=0||front!==(i===3||i===4))continue;
   const span=front?h*.45:h*(.81+.28*r);
   const pts=[],shine=[],thorns=[];
   for(let j=0;j<=28;j++){
    const v=j/28,u=v*up,k=u*TAU*(front?.89:.6)+i*.85,radius=(front?48:92)+26*r-19*kick;
    const xx=X+side*(front?radius*cos(k):36+radius*(.63+.23*sin(k*2+3*t)));
    const yy=g+12-span*u+8*sin(k*2+t*4);
    pts.push(xx,yy);shine.push(xx+2.3*side,yy-1.8);
    if(j>0&&j<28&&j%4===0)thorns.push([xx,yy,side*(j%8===0?1:-1),v])
   }
   const width=front?13:19;
   line(pts,'#100e21',width+2);line(pts,'#154938',width);line(shine,front?mint:ochre,3.1);
   line(pts,leaf,1.2,.81);
   for(const [xx,yy,s,v] of thorns){
    const a=8+19*v,d=(9+13*v)*s;
    poly([xx-4,yy+4,xx+d*.71,yy-3,xx+d,yy-a,xx+3,yy-6],'#257c4c',1,mint,1.2);
    spike(xx,yy,xx+d,yy-a,1.7,leaf)
   }
   const x=pts.at(-2),y=pts.at(-1);
   poly([x-8,y+5,x+side*3,y-20,x+side*17,y-36,x+8,y+5],'#77aa2c',1,leaf,1.5);
  }
  if(front){
   burst(X,g-h*.36,130,leaf,kick*.88,.87);
   for(let i=0;i<25;i++){
    const r=rnd(i+64),u=(t*1.86+r)%1,d=36+117*u,a=i*2.4+t*4;
    const x=X+d*cos(a),y=g-u*331;
    spike(x,y,x+13*cos(a),y-9,3,i%2?leaf:mint,sin(PI*u)*f(.29,.53))
   }
  }
 }
 if(moth){
  const violet='#c1a0ff',amber='#ffac32';
  if(!front){sky('#1f0b36',.91);glow(B,D,153,167,amber,.57*(1-f(.34,.65)));glow(X,Y,160,195,violet,.53*f(.3,.6))}
  const count=w<530?27:41;
  for(let i=0;i<count;i++){
   const r=rnd(i),s=rnd(i+88),phase=TAU*s,start=.065+.28*r,u=lim((t-start)/(.69-.16*r));
   if(!u||u>=1)continue;
   const v=f(.08,.75,u),a=phase+t*(7+5*r);
   const R=(1-v)*78+v*(112-69*kick)+98*f(.66,.94);
   const z=sin(a);if((z>.14)!==front)continue;
   const x=mix(B,X,v)+cos(a)*R,y=mix(D,Y,v)+(.45-s)*99+sin(phase+u*8)*R*.78-sin(PI*u)*(94-183*r);
   const size=(4+10*r)*(1+.38*z)*sin(PI*u)**.45;
   const body=front?1:.85;
   const flap=(.23+abs(cos(t*45+i))*.77)*size;
   const col=i%3?amber:violet;
   spike(x+(1-v)*72,y+sin(a)*29,x,y,1.6,col,.52*sin(PI*u));
   c.save();c.translate(x,y);c.rotate(-.42+z*.91);
   for(const d of [-1,1]){
    poly([-size*.41,0,-size*.92,-flap*d*1.39,size*.15,-flap*d*1.18,size*.61,-flap*d*.72,size*.97,-flap*d*.85,size*.35,0],dark,body,col,1.17);
    spike(-.3*size,0,-size*.69,-flap*d*1.18,1.75,col,body);
    spike(0,0,size*.53,-flap*d*.69,1.27,ivory,body);
   }
   line([-.55*size,0,.57*size,0],col,1.87,body);c.restore()
  }
  if(front){glow(X,Y,74,85,amber,.58*kick);burst(X,Y,133,amber,kick*.87,.92)}
 }
 if(seal){
  const ruby='#ff3254',locklight='#ff7846';
  const close=f(.255,.56),scatter=f(.693,.96);
  if(!front){
   sky('#39081b',.82);glow(X,Y,197,203,ruby,.68);
   for(let i=0;i<3;i++){
    const an=t*(i%2?-1:1)*1.51+i*PI/4,R=112+i*15+(1-close)*39+scatter*59;
    const corners=[];
    for(let j=0;j<4;j++)corners.push(X+R*cos(an+j*PI/2),Y+R*sin(an+j*PI/2));
    corners.push(...corners.slice(0,2));line(corners,i%2?gold:ruby,2.2,.92-scatter*.6);
   }
   for(let j=0;j<15;j++){
    const a=j*TAU/15+t*2;flare(X+155*cos(a),Y+155*sin(a),4+4*rnd(j),gold,.82)
   }
  }
  // Interlocking links advance in four directions and flatten as they pull tight.
  for(let j=0;j<4;j++){
   if(front!==(j===1||j===2))continue;
   const s=j%2?1:-1,k=j<2?1:-1;
   const fromX=j<2?B:X-w*.43,fromY=s<0?-23:425;
   const u=f(.06+.031*j,.431+.027*j);
   const endX=mix(fromX,X-k*(81-61*close+92*scatter),u),endY=mix(fromY,Y-s*72+42,u);
   const dx=endX-fromX,dy=endY-fromY,len=hypot(dx,dy),n=min(36,1+floor(len/17));
   for(let i=0;i<n;i++){
    const v=i/n,sag=(1-close)*52*sin(PI*v);
    const x=fromX+v*dx+scatter*12*sin(9*i),y=fromY+v*dy+sag+scatter*39*cos(i);
    const a=Math.atan2(dy+(1-close)*PI*52*cos(PI*v),dx),h=i%2?3.1:6.3;
    oval(x,y,11,h,'#2b0d1b',6.4,1,a);oval(x,y,11,h,i%2?gold:locklight,3.5,1,a);
    oval(x-1,y-1,11,h,ivory,1.3,1,a,PI*.6,PI*1.7)
   }
  }
  if(front){
   const q=Y+39;
   glow(X,q,73,73,ruby,.83*close);burst(X,q,112,gold,kick,.76);
   const r=29*close;
   if(r>0){
    poly([X-r,q,X,q-r,X+r,q,X,q+r],'#430f19',1-scatter,gold,2.5);
    flare(X,q,r*.82,ivory,1-scatter);
   }
  }
 }
 if(wave){
  const foam='#8bfaff',ocean='#116bd8';
  const grow=f(.033,.314),run=f(.163,.6),collapse=f(.545,.863);
  const tip=mix(B+55,X-76,run)-102*collapse;
  const tall=(218+26*sin(8*t))*grow*(1-.89*collapse);
  if(!front){
   sky('#031443',.72);glow(tip+65,g-tall*.65,234,211,ocean,.72);
   for(let j=3;j>=0;j--){
    const x=tip+j*24,y=g+20+j*5,d=tall*(1-.127*j);
    c.beginPath();c.moveTo(x-58,y+14);
    c.bezierCurveTo(x+48,y-4,x+135,y-.73*d,x-4,y-.65*d);
    c.bezierCurveTo(x-31,y-.62*d,x-52,y-.52*d,x-56,y-.39*d);
    c.bezierCurveTo(x-85,y-1.1*d,x+27,y-1.16*d,x+97,y-.92*d);
    c.bezierCurveTo(x+211,y-.49*d,x+175,y-17,x+415,y+11);c.closePath();
    fill(grad(x,y-d,x+72,y+11,foam,'#117ee8','#132d77','#070e39'),.94);stroke(ice,2.4,.86);
    for(let i=0;i<7;i++){
     const v=i/7;
     c.beginPath();c.moveTo(x-43+v*17,y-d*.61);
     c.bezierCurveTo(x-2+v*12,y-d*(.88+v*.21),x+108+v*45,y-d*(.69+v*.22),x+37+v*193,y-7);
     stroke(i%2?foam:'#5ab8fc',1.8+(i%3),.8)
    }
    for(let i=0;i<14;i++){
     const a=PI*(.9+i*.066),r=rnd(17*j+i);
     oval(x+17+68*cos(a),y-d*.64+sin(a)*d*.35,4+11*r,3+8*r,ice,2.4,.9,a,.27,4.56)
    }
   }
  }else{
   const surge=f(.39,.6),R=surge*133;
   glow(X,g-25,R*1.4,93,foam,.62*kick);
   for(let i=0;i<9;i++){
    const y=g+9+12*sin(t*9+i*4);
    c.beginPath();c.moveTo(tip-85,y);c.quadraticCurveTo(tip+110,y-(35+57*kick)*rnd(i),tip+312,y+9);
    stroke(i%2?ice:'#47c5ff',7-i*.56,.79)
   }
   for(let i=0;i<43;i++){
    const u=lim((t-.403-rnd(i)*.166)*2.47),a=rnd(91+i),alt=(77+180*rnd(i+11))*4*u*(1-u);
    const x=X+u*(a-.5)*491,y=g-alt+u*54;
    spike(x,y,x+18*(a-.5),y+18*(1-u*2),1.6+2.5*a,i%2?ice:foam,sin(PI*u))
   }
  }
 }
 if(court){
  const drop=f(.297,.553),raise=f(.594,.885),charge=f(.04,.292),q=X+23;
  const headY=mix(-91,70,charge)+drop*(g-145)-114*raise;
  const headX=q+155*(1-drop)+80*raise;
  if(!front){
   sky('#370d19',.68);glow(headX,headY,149,188,gold,.72);
   for(let i=-4;i<=4;i++){
    const x=q+i*24;
    spike(x+94,-28,x,headY+35,2.5,ivory,drop*.63*(1-raise));
   }
   for(const side of [-1,1]){
    const chain=[];
    for(let i=0;i<11;i++)chain.push(q+side*i*16,g+4*sin(i*2)+16*rnd(i));
    line(chain,dark,8,kick);line(chain,gold,2,kick)
   }
  }
  if(front){
   if(drop>.66){
    glow(q,g,176,68,gold,kick);burst(q,g,178,gold,kick,.52);
    for(let i=0;i<20;i++){
     const u=lim((t-.519)*3),r=rnd(i),x=q+(r-.5)*384*u,y=g-(45+103*rnd(i+38))*4*u*(1-u);
     poly([x-9,y,x+3,y-8,x+8,y,x+3,y+5],i%2?'#492334':'#66371c',sin(PI*u),gold,1)
    }
   }
   c.save();c.translate(headX,headY);c.rotate(-.54+.65*drop-.29*raise);
   const brass=grad(-49,0,49,0,'#843419',gold,ivory,'#ea8523','#74332a',gold);
   const oak=grad(-41,0,41,0,'#120920','#8a3036','#411629','#1e1323');
   const v=(1-raise)*.96;
   // Brass-bound redwood head on a turned ebony handle.
   line([0,0,189,-2],dark,24,v);line([0,0,189,-2],'#683025',17,v);line([0,-5,189,-7],gold,3,v);
   for(const x of [51,69,154,180])line([x,-11,x,10],gold,6,v);
   poly([-38,-51,38,-51,38,51,-38,51],oak,v,gold,2.4);
   for(const side of [-1,1]){
    const y=side*54;
    poly([-48,y-13,48,y-13,48,y+13,-48,y+13],brass,v,dark,3);
    oval(0,y+13,47,7,dark,2.3,v);
    line([-38,side*29,38,side*29],gold,4.8,v)
   }
   poly([-23,0,0,-24,23,0,0,24],dark,v,gold,2.6);flare(0,0,18,ivory,v);c.restore()
  }
 }
 if(ladder){
  const sunlight='#fff29f',rise=f(.033,.287),illum=f(.22,.578),fade=1-f(.76,.969);
  const floorY=mix(-47,g+6,illum),R=rise*41+illum*44+kick*28;
  if(!front){
   sky('#26163f',.73);
   glow(B,55,220,119,sunlight,.98*rise);glow(B,D,208,274,gold,.82*illum);
   for(let i=-7;i<=7;i++){
    const dx=i*17;
    spike(B+dx*.31,-23,B+dx*1.85,g+3,3+6*rnd(i),ivory,(.2+.42*illum)*fade);
   }
   poly([B-R*.68,-44,B+R*.68,-44,B+R,floorY,B-R,floorY],
    grad(B-R,0,B+R,0,'#fff7b600','#ffda82','#fffde7','#ffda82','#fff7b600'),fade*.95);
   for(const s of [-1,1]){
    const x=B+s*48;
    for(let j=0;j<8;j++){
     const v=j/7,dy=86+v*13,x0=x+s*14*(1-v);
     poly([x0,dy,x0+s*(81+46*(1-v)),dy-29-82*v,x0+s*(28+54*(1-v)),dy+18,x0+s*5,dy+42],
      grad(x,dy,x+s*126,dy-53,'#fa9928',ivory,'#eeffff'),rise*fade*.81,gold,1.4)
    }
   }
  }else{
   glow(B,floorY,R*1.5,41,ivory,fade*.82);burst(B,D,169,ivory,kick,.9);
   for(let j=0;j<7;j++){
    const y=(j*58+235*t)%406;
    if(y>floorY+19)continue;
    const u=y/400,a=fade*(.71+.24*sin(t*18+j));
    oval(B,y,R*(.75+.41*u),9+u*12,gold,3.7,a);
    oval(B,y-1.2,R*(.75+.41*u),9+u*12,ice,1.5,a);
   }
   for(const s of [-1,1])line([B+s*R*.68,-44,B+s*R,floorY],ivory,2.4,fade*rise);
   for(let j=0;j<29;j++){
    const u=(rnd(j)*2+t*1.5)%1;
    flare(B+(rnd(j+43)-.5)*(223-91*u),u*394-17,3+10*rnd(j+97),j%2?gold:ice,sin(PI*u)*rise*fade)
   }
   flare(B,59,52,ice,fade*rise);flare(B,D,56,ice,kick*.93)
  }
 }
 c.restore();
}

// Ambient motifs persist between turns. Each attack uses the move's contact time.
function paintEvent(c,{W:w,H:h,t,reduce},i){
 const {sin,cos,PI}=Math;
 if(reduce)t=0;
 c.save();
 const ink=['#0a182d','#561932','#2d2337','#192744','#36212a','#202638','#270d22','#46162c','#151528','#183d42','#003860','#77402c'][i];
 const sky=c.createLinearGradient(0,-.1*h,0,h);
 sky.addColorStop(0,ink+(i===10?'fb':'95'));sky.addColorStop(.65,ink+'15');sky.addColorStop(1,ink+'64');c.fillStyle=sky;c.fillRect(-w,-h,3*w,3*h);
 if(i<2){
  c.fillStyle='#11102229';c.fillRect(-w,-h,3*w,3*h);
  const alpha=.047+.039*sin(t*2.6);
  const lit=c.createLinearGradient(0,0,0,h*.62);lit.addColorStop(0,'#e3f9ff');lit.addColorStop(1,'#c8f1ff00');c.fillStyle=lit;
  c.save();c.globalAlpha=alpha;c.fillRect(0,0,w,h);c.restore()
 }else if(i===10||i===9||i===11){
  if(i===10){c.fillStyle='#021627ef';c.fillRect(-w,-h,3*w,3*h)}
  c.globalCompositeOperation='lighter';
  for(let j=0;j<12;j++){
   const x=(j*.113-.05)*w+sin(t*.53+j)*.017*w;
   c.fillStyle=i===10?'#6bfcff12':'#ffe6850f';
   c.beginPath();c.moveTo(x,-.2*h);c.lineTo(x-.35*h,h);c.lineTo(x-.18*h,h);c.closePath();c.fill()
  }
 }else if(i===7){
  c.save();c.translate(.63*w,.82*h);c.scale(1,.33);c.strokeStyle='#ff93c15e';
  for(let n=0;n<14;n++){c.rotate(PI/7);c.beginPath();c.moveTo(0,0);c.lineTo(w*1.5,0);c.stroke()}
  for(let n=1;n<7;n++){c.beginPath();c.arc(0,0,n*.12*w,0,2*PI);c.stroke()}
  c.restore()
 }
 for(let j=0;j<34;j++){
  const x=((j*.618+.013*sin(j+t)+1)%1)*w,y=(1-(j*.371+t*(.038+j%4*.011))%1)*h,r=h*(.0016+.0011*(j%4));
  c.save();c.translate(x,y);c.rotate(j+t);c.fillStyle=i===3?'#ffb3cccd':i===5?'#130d15dc':i===10?'#68dfff28':i===11?'#ffdf89a6':'#f9dccf74';c.strokeStyle='#80e4ffaa';
  c.beginPath();c.ellipse(0,0,r*(i===5||i===3?2.4:1),r,i,.01,2*PI);c.fill();
  if(i===10)c.stroke();
  if(i===5){c.rotate(-1.22);c.fillRect(-r,-r,r*3,r*2)}
  c.restore()
 }
 c.restore()
}
function beacon(c,{hx:x,hHero:h,ground:g,t,reduce}){
 const {sin,cos,PI}=Math;if(reduce)t=0;
 c.save();c.translate(x,g-h*.53);c.scale(h,h);
 const col=c.createLinearGradient(0,-1,0,.6);col.addColorStop(0,'#ffcd4200');col.addColorStop(.6,'#ffc44985');col.addColorStop(1,'#fffadb00');c.fillStyle=col;c.fillRect(-.12,-1,.24,1.6);
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.rotate(.07*sin(t*2));
  for(let j=0;j<9;j++){
   const y=j*.043;c.fillStyle=j%2?'#fff7da':'#ffcd63';c.strokeStyle='#aa6626';c.lineWidth=.004;
   c.beginPath();c.moveTo(.035,.05);c.quadraticCurveTo(.21,-.24+y,.38-j*.024,-.4+y*1.45);c.quadraticCurveTo(.34-j*.021,-.15+y*1.08,.09,.12);c.closePath();c.fill();c.stroke()
  }c.restore()
 }
 c.fillStyle='#48243a';c.strokeStyle='#ffdd89';c.lineWidth=.008;
 for(const r of [.128,.154,.203]){c.beginPath();c.arc(0,0,r,0,2*PI);if(r<.13)c.fill();c.stroke()}
 for(let j=0;j<24;j++){const a=j*PI/12+t*.47;c.fillStyle='#fff9df';c.fillRect(.18*cos(a),.18*sin(a),.009,.009)}
 c.beginPath();c.moveTo(0,-.3);for(const [u,v] of [[.036,-.051],[.15,0],[.032,.042],[0,.4],[-.032,.042],[-.15,0],[-.036,-.051]])c.lineTo(u,v);c.closePath();c.fill();c.stroke();c.restore()
}
function duelFX(c,a,front){
 const {p,kind:k,W:w,H:h,hx:x,bx:b,ground:g,reduce}=a;
 const {sin,cos,PI,abs}=Math,T=PI*2,y=g-.365*h,hit=moves[k][1],punch=ramp(p,hit-.01,hit+.25),life=ramp(p,0,.17)*(1-ramp(p,.75,.977)),spin=reduce?0:p;
 const arc=(X,Y,r,s,col,l=1,rot=0,fill=false)=>{c.beginPath();c.ellipse(X,Y,Math.max(.01,r),Math.max(.01,s),rot,0,T);if(fill){c.fillStyle=col;c.fill()}else{c.lineWidth=l;c.strokeStyle=col;c.stroke()}};
 const line=(list,col,l)=>{c.strokeStyle=col;c.lineWidth=l;c.beginPath();list.forEach(([X,Y],j)=>j?c.lineTo(X,Y):c.moveTo(X,Y));c.stroke()};
 const flare=(X,Y,r,col)=>{const d=c.createRadialGradient(X,Y,0,X,Y,r);d.addColorStop(0,'#ffffff');d.addColorStop(.15,col);d.addColorStop(1,col+'00');c.fillStyle=d;c.fillRect(X-r,Y-r,r*2,r*2)};
 const burst=(X,Y,n,col,q)=>{for(let j=0;j<n;j++){const f=j*2.399,L=(.11+j%7*.064)*h,q1=q*q*.17*h;line([[X+L*q*.7*cos(f),Y+L*q*.7*sin(f)+q1],[X+L*q*cos(f),Y+L*q*sin(f)+q1]],j%3?col:'#fff',.9+j%3)}};
 if(!life)return;
 c.save();c.globalAlpha=life;c.lineCap='round';c.lineJoin='round';
 if(front&&!reduce&&p<.255&&(k==='domain'||k==='enemyDomain'||(heroAvatar==='yuji'&&['echo','black','soul'].includes(k)))){
  const im=ready(k==='domain'?'gojo4':k==='enemyDomain'?lateForm()?'bossCut4':'bossCut1':'yujiCut'),size=h*.255*hump(p,0,.118,.255);
  if(im){
   c.save();c.translate(w*.5,h*.32);c.rotate(-.061);c.beginPath();c.rect(-w,-size,w*2,size*2);c.clip();c.fillStyle='#040819';c.fillRect(-w,-h,2*w,2*h);
   const wid=Math.max(w*.78,h*.86),height=wid*im.naturalHeight/im.naturalWidth;
   c.drawImage(im,-wid*(.54-.33*p),-height*.39,wid,height);
   for(const s of [-1,1])line([[-w,s*size],[w,s*size]],moves[k][2],5);c.restore()
  }
 }
 if(k==='enemyVeil'){
  if(!front){flare(b,y,h*.52,'#75bcff');arc(b,g,h*.28,.037*h,'#e2faff',3)}
  for(let j=0;j<17;j++){
   const f=spin*11+j*2.399;if(front!==(cos(f)>0))continue;
   c.beginPath();c.moveTo(b+h*.11*sin(f),g);c.bezierCurveTo(b+.31*h*sin(f+.44),g-.19*h,b+.23*h*sin(f-.34),g-.59*h,b+h*.09*sin(f+.5),g-.77*h);
   c.lineWidth=j%4+1;c.strokeStyle=front?'#ebffff84':'#97caffbf';c.stroke()
  }
  if(front&&p>hit)burst(x+.08*h,y,26,'#a9eeff',punch)
 }else if(k==='enemyAdapt'){
  if(!front){
   c.save();c.translate(b-h*.019,y-.108*h);c.rotate(-.4+PI*.75*ramp(spin,.18,.616));
   for(const r of [.254,.269,.292])arc(0,0,h*r,h*r,'#ffda78',r<.26?4:1.6);
   for(let j=0;j<8;j++){
    c.rotate(PI/4);line([[0,0],[.32*h,0]],'#ffbf41',4);line([[0,0],[.32*h,0]],'#fff6cc',1.5);
    arc(h*.287,0,h*.035,h*.035,'#2b1522',1,0,true);arc(h*.287,0,h*.035,h*.035,'#ffdc7e',3);flare(.287*h,0,.045*h,'#ffe589')
   }c.restore()
   const striking=p>hit-.16&&p<hit+.14;
   const guard=ready(attackFrame('guard',striking));if(guard){
    const d=Math.min((striking?.46:.53)*h,.42*w*guard.naturalHeight/guard.naturalWidth),wide=d*guard.naturalWidth/guard.naturalHeight;
    const shift=reduce?0:.119*w*ramp(p,hit-.24,hit)*(1-ramp(p,hit+.09,hit+.34));
    c.drawImage(guard,.551*w-shift-wide*.5,g-d,wide,d)
   }
  }else{
   const r=.071*h;
   for(let n=-2;n<=2;n++)for(let j=-2;j<=2;j++){
    if(abs(n)+abs(j)>3)continue;
    const f=n*2.03+j*4.11,xx=x+(.105*n+.085+.31*punch*cos(f))*h,yy=y+(.126*j+.061*(n%2)+.35*punch*sin(f))*h;
    c.globalAlpha=life*(1-.78*punch);line(Array.from({length:7},(_,u)=>[xx+r*cos(f*punch+u*PI/3),yy+r*sin(f*punch+u*PI/3)]),punch?'#fff9aa':'#92deff',1.8)
   }
  }
 }else if(k==='enemyHares'){
  if(!front)arc(b,g,h*.34,.055*h,'#020419',1,0,true);
  for(let j=0;j<35;j++){
   if((j%3===0)!==front)continue;
   const q=ramp(p,.105+.012*j,.596+.011*j),s=h*(.031+.007*(j%5)),f=abs(sin(PI*q*(j%3+1)));
   if(q===1||!q)continue;
   c.save();c.translate(b-(b+w*.24)*q,g-h*(.07+.042*(j%4)+f*(.21+.049*(j%7))));c.scale(s,s);c.rotate(-.15+.32*cos(q*T*2));
   const fur=j%3===0?'#f6f9fe':'#93abd0';
   for(const [X,Y,R,S,A] of [[.16,0,1,.49,-.19],[-.69,-.36,.47,.41,0],[-.56,-.94,.12,.71,.33],[-.25,-.84,.125,.68,.65],[1,-.29,.26,.26,0],[.86,.22,.58,.15,.45],[-.75,.24,.62,.116,-.15]]){
    arc(X,Y,R,S,'#051123',.092,A);arc(X,Y,R,S,fur,1,A,true)
   }arc(.13,0,.83,.465,fur,1,-.19,true);arc(-.64,-.36,.41,.374,fur,1,0,true);arc(-.87,-.4,.086,.086,'#aa152e',1,0,true);arc(-.88,-.42,.023,.023,'#fff',1,0,true);arc(-.51,-.96,.045,.46,'#f2b0ba',1,.33,true);c.restore()
  }
 }else if(k==='enemyJet'&&front){
  const start=b-.103*h,end=start+(x-start)*ramp(p,.355,.47);
  c.globalCompositeOperation='lighter';
  for(let j=0;j<12;j++){
   const q=(j*.083+spin*3)%1,R=h*(.025+.128*(1-q));
   arc(start+(end-start)*q,y,R*.28,R,'#6feeffa4',1.7,-.18)
  }
  flare(start,y,h*.18,'#007cff');
  if(p>.355&&p<.82){c.globalAlpha*=1-ramp(p,.58,.82);for(const [col,r] of [['#0677ff52',.055],['#07e2ff94',.021],['#ecffff',.007]])line([[start,y],[end,y]],col,h*r)}
  if(p>hit){c.globalAlpha=life;burst(x,y,56,'#39c5ff',punch);flare(x,y,h*(.21-.16*punch),'#13cbff')}
 }else if(k==='enemyPack'){
  for(let j=0;j<3;j++){
   const ax=[.49*w,.48*w,b][j],ay=[.324*h,h*.693,y][j],ink=['#fecc76','#c3b7ff','#ff557c'][j],f=ramp(p,.19+.055*j,.55+.02*j);
   if(!front){
    flare(ax,ay,.21*h,ink);const path=[];
    for(let n=0;n<=30;n++){const d=n/30*f,v=n===0||n===30?0:.034*h*cos(n*193+Math.floor(spin*24));path.push([ax+(x-ax)*d+v,ay+(y-ay)*d+v*.7])}
    line(path,ink,3.45);line(path,'#fff9d5',1.3)
   }else if(p>.43){
    c.save();c.translate(x,y);c.rotate(j*T/3+punch*.56);
    for(let u=-1;u<2;u++){c.beginPath();c.moveTo((.37-.28*f)*h,u*.045*h);c.quadraticCurveTo(.33*h,(u*.04+.021)*h,.47*h,(.22+u*.02)*h);c.strokeStyle=ink;c.lineWidth=4;c.stroke()}
    c.restore()
   }
  }
  if(!front&&p>.11&&p<.846){
   const enter=ramp(p,.11,.312),strike=ramp(p,.348,.598),out=ramp(p,.655,.846);
   for(let i=0;i<2;i++){
    const X=(.626-strike*.181+out*.104)*w,Y=h*(i?.685:.3)+(i?-1:1)*strike*h*.041;
    const im=ready(attackFrame(i?'storm':'guard',p>.354&&p<.735));
    c.save();c.globalAlpha=enter*(1-out);c.translate(X,Y);c.rotate((i?1:-1)*.16);
    if(im){
     const hh=Math.min(h*(i?.412:.33),.35*w*im.naturalHeight/im.naturalWidth),ww=hh*im.naturalWidth/im.naturalHeight;
     c.drawImage(im,-ww/2,-hh/2,ww,hh)
    }else if(!i){
     c.rotate(.91*spin);const r=h*.129;
     for(const a of [.96,1.05])arc(0,0,r*a,r*a,'#fff0bc',2.4);
     for(let j=0;j<8;j++){
      c.rotate(PI/4);line([[0,0],[r,0]],'#fff3bb',2.2);
      arc(r,0,r*.146,r*.146,'#1a131f',1,0,true);arc(r,0,r*.146,r*.146,'#ffdb8c',2.7)
     }
     flare(0,0,r*.35,'#f8cc58')
    }
    c.restore()
   }
  }
  if(front&&p>hit)burst(x,y,36,'#ffc94c',punch)
 }else if(k==='enemyShade'){
  const sx=.775*w+(.22*w-.775*w)*ramp(p,.17,.469);
  if(!front){arc(sx,g,h*.46,.085*h,'#060419',1,0,true);arc(sx,g,h*.45,.083*h,'#a060ff',2)}
  for(let j=0;j<14;j++){
   if(front!==(j%4===0))continue;
   const X=sx+h*.33*sin(j*8),height=h*(.13+.035*j)*hump(p,.18,.54,.81);
   c.beginPath();c.moveTo(X,g);c.quadraticCurveTo(X-.12*h,g-height*.77,X+.02*h,g-height);c.quadraticCurveTo(X-.068*h,g-height*.74,X+.035*h,g);c.fillStyle='#0c0323';c.fill();c.strokeStyle='#a74cff';c.stroke()
  }
 }else if(k==='enemyWorld'){
  const fade=ramp(p,.17,.47)*(1-ramp(p,.67,.968));
  c.globalAlpha*=fade;
  if(!front){c.fillStyle='#020112e6';c.fillRect(-w,-h,3*w,3*h)}
  else{
   c.save();c.translate(x,y);c.rotate(-.29);c.globalAlpha*=.79;c.fillStyle='#01030b';c.fillRect(-w,-h*.018*punch,w*3,h*.036*punch);
   const a=(1-ramp(p,.545,.624))*w-.32*w;
   for(const [col,d] of [['#ff145671',12],['#ff527f',4],['#ffffff',1.65]])line([[a,0],[w,0]],col,d);
   if(p>.579){for(let j=0;j<64;j++){
    const xx=w*((j*.618)%1-.27),z=h*(j%2?1:-1),yy=z*punch*(.074+.077*(j%7));
    line([[xx,yy],[xx+.05*h,yy+.07*z],[xx-.049*h,yy+.024*z],[xx,yy]],j%3?'#a6d1ff72':'#ffcedfc9',1.12)
   }flare(0,0,h*(.176-.14*punch),'#ff3087')}
   c.restore()
  }
 }else if(k==='salute'||k==='enemyWait'){
  const X=(x+b)/2,A=k==='salute',col=A?'#ffcb61':'#9acbff',Y=y-h*(.15+.17*punch);
  if(front){
   if(A&&p>.54)burst(X,Y,56,col,ramp(p,.54,.944));
   for(let j=0;j<28;j++){
    const m=j/28*T,r=h*(.108+.05*punch);
    line([[X+r*sin(m),Y+r*cos(m)],[X+(r+.012*h)*sin(m),Y+(r+.012*h)*cos(m)]],col,1.7)
   }
   if(A)flare(X,Y,.105*h,col);else line([[X-.05*h,Y],[X,Y],[X+.065*h*sin(spin*T),Y-.065*h*cos(spin*T)]],col,2)
  }else for(const u of [x,b]){const q=ramp(p,.095,.55);flare(u+(X-u)*q,y+(Y-y)*q,.126*h,col)}
 }
 c.restore()
}

function attackFrame(key,active){
 if(!key||!active||!ready(key+'Cast')||(typeof privateArt!=='undefined'&&privateArt.has(key)))return key;
 return key+'Cast'
}
const eventCues={
 '0:enemySpikes':['#d8e597','扎根','蔓延','樹刺突起'],
 '2:enemySpikes':['#89f1dc','重組','臂刃突進','斬落'],
 '2:enemy':['#a0e8e1','分裂','包抄','合擊'],
 '4:enemy':['#f9cb5c','舉槌','逼近','重槌'],
 '4:enemyScales':['#f9cb5c','開庭','審理','沒收'],
 '5:enemySlash':['#d5f1a4','展翅','蟲刃','突刺'],
 '7:enemySpikes':['#ff9a91','伏掌','蜘蛛之絲','地面崩裂'],
 '8:enemyWake':['#c8dcff','金屬聚合','真球推進','接觸'],
 '8:enemySpikes':['#d3e3fc','構築','液態金屬','貫穿'],
 '8:slash':['#f8de8a','適應','迎擊','破球'],
 '9:ladder':['#ffda7f','聚光','術式消滅','破封'],
 '9:blue':['#ffe0a6','聚光','淨光','照射']
};
function panelCue(index,key){
 const base=moves[key],special=eventCues[index+':'+key];
 return special?[base[0],base[1],...special,base[6]]:base
}
// Keep the recorded counter kind so old checkpoints still replay. The actual
// shape of a counter depends on the person who was in that encounter.
function inkCounter(c,{event:i,kind:k,W:w,H:h,ground:g,hx:x,bx:b,p,reduce},front){
 const metal=i===8&&(k==='enemyWake'||k==='enemySpikes'),fissure=i===7&&k==='enemySpikes',blade=i===2&&k==='enemySpikes';
 if(!metal&&!fissure&&!blade)return false;
 const {sin,cos,PI}=Math,T=2*PI,hit=moves[k][1],travel=ramp(p,hit-.235,hit);
 const t=reduce?.56:p,opacity=ramp(p,0,.15)*(1-ramp(p,.72,.925)),q=ramp(p,hit,hit+.26);
 if(!opacity)return true;
 const line=(points,color,l)=>{c.strokeStyle=color;c.lineWidth=l;c.beginPath();points.forEach(([u,v],j)=>j?c.lineTo(u,v):c.moveTo(u,v));c.stroke()};
 c.save();c.globalAlpha=opacity;c.lineCap='round';
 const y=g-.344*h;
 if(metal){
  const sphere=k==='enemyWake',cx=w*.51+(x+.048*h-w*.51)*travel,cy=g-h*(.225+.154*ramp(p,.09,hit-.148));
  const R=h*(.04+.154*ramp(p,.035,hit-.09))*(1-.325*q);
  if(!front){
   const shine=c.createRadialGradient(cx,cy,0,cx,cy,R*1.7);
   shine.addColorStop(0,'#efffff');shine.addColorStop(.56,'#afbcffe0');shine.addColorStop(1,'#637fff00');c.fillStyle=shine;
   c.fillRect(cx-R*1.7,cy-R*1.7,R*3.4,R*3.4);
   for(let j=0;j<28;j++){
    const theta=j*2.399-t*2,dist=R*(1+.16*sin(j)+1.66*(1-travel));
    const X=cx+dist*cos(theta),Y=cy+dist*sin(theta)*.66;
    c.save();c.translate(X,Y);c.rotate(theta-.3);c.beginPath();c.ellipse(0,0,h*(.017+.014*(j%3)),h*.007,0,0,T);
    c.fillStyle='#0a0b15';c.fill();c.strokeStyle='#d1e0ff';c.lineWidth=1.15;c.stroke();c.restore()
   }
  }
  if(sphere&&front){
   const grad=c.createLinearGradient(cx-.11*R,cy-R,cx+.21*R,cy+R);
   ['#94acdc','#354267','#141527','#04040d','#04050b','#101329','#3b4654','#121524','#666b8e'].forEach((s,j)=>grad.addColorStop(j/8,s));
   c.beginPath();c.arc(cx,cy,R,0,T);c.fillStyle=grad;c.fill();c.lineWidth=1.8;c.strokeStyle='white';c.stroke();
   c.beginPath();c.ellipse(cx-.36*R,cy-.73*R,R*.338,R*.044,-.38,0,T);c.fillStyle='#e1f5ff';c.fill();
   c.save();c.translate(cx,cy);c.rotate(-.16);c.beginPath();c.ellipse(0,0,R*1.22,R*.34,0,.02,PI);c.lineWidth=1.4;c.stroke();c.restore()
  }
  if(!sphere&&front)for(let j=0;j<5;j++){
   const z=h*(j-2)*.082,trail=[[b,y+.42*z],[w*.559,y+1.25*z],[cx,y+z*.77]];
   line(trail,'#e2eafe',.038*h);line(trail,'#171424',.029*h);line(trail,'#7a88a9',.009*h)
  }
 }else if(fissure&&!front){
  const u=ramp(p,.09,hit);
  c.save();c.translate(b,g);c.scale(1,.32);
  const cracks=[];
  for(let j=0;j<19;j++){
   const theta=T*j/19,reach=(.67+.087*cos(j))*w*u,points=[[0,0]];
   for(let j=1;j<=9;j++)points.push([reach*j/9*cos(theta)+sin(j*14)*h*.018,reach*j/9*sin(theta)+h*.02*cos(j*13)]);
   line(points,'#090512',5);line(points,'#ff9094',1.5);cracks.push(points)
  }
  for(let j=1;j<10;j+=2){
   const net=cracks.map(points=>points[j]);net.push(net[0]);line(net,'#160a15',5);line(net,'#f9a3b1',1.1)
  }c.restore()
 }else if(blade&&front&&p>.394&&p<.75){
  // The knife travels with the outstretched arm. Trails converge on its tip.
  const scale=Math.min(h*.708*.94*.837,w*.435/1.386/(typeof currentLens==='number'?currentLens:1));
  const reach=scale*1.386,tipX=b-.505*reach,tipY=g-.69*scale;
  const arc=Math.min(1,ramp(p,.397,hit)),end=x+h*.072;
  c.save();c.globalAlpha*=1-ramp(p,hit+.04,.747);
  for(let j=-1;j<=1;j++){
   const tX=tipX+(end-tipX)*arc,dy=h*(.023+.116*j)*arc;
   const glint=c.createLinearGradient(tipX,tipY,tX,tipY+dy);
   glint.addColorStop(0,'#38c8d1');glint.addColorStop(.55,'#c7fffc');glint.addColorStop(1,'#6bb5ff');
   c.beginPath();c.moveTo(tipX,tipY);c.quadraticCurveTo((tX+tipX)/2,tipY+dy*.18-.047*h*arc,tX,tipY+dy);
   c.quadraticCurveTo(tipX+(tX-tipX)*.36,tipY+dy*.21+.015*h*arc,tipX,tipY);
   c.fillStyle=glint;c.fill();c.strokeStyle='#eeffff';c.lineWidth=1.2;c.stroke()
  }
  c.restore()
 }
 if(front&&q>0){
  for(let n=0;n<32;n++){
   const f=n*2.4,r=h*(.072+n%6*.056),y1=fissure?g:y;
   line([[x+r*q*cos(f)*.68,y1+r*q*sin(f)*.68],[x+r*q*cos(f),y1+r*q*sin(f)]],n%2?'white':'#0c1121',1+n%3)
  }
 }
 c.restore();return true
}

// Contact is measured from the lead fist on the supplied punching frame.
function boxPose(k,p,q){
 const soul=k==='soul',black=k==='black',echo=k==='echo',u=moves[k][1];
 const first=echo?.322:u,drive=ramp(p,first-.134,first-.009);
 const v=drive*(1-ramp(p,u+.119,.895)),step=hump(p,.005,.13,first-.028);
 const arm=clamp(.65*H*.708/W,.154,.39);
 const m=.646-arm;
 const recoil=hump(p,u-.008,u+.086,.912);
 q.hp=p<.065?'idle':p<first-.061?'wind':p<u+.115?'punch':p<u+.225?'wind':'idle';
 q.hx=.225+(m-.225)*v-.033*step+.014*hump(p,u-.022,u+.025,u+.15);
 q.bx=.775-.073*v+.085*recoil+(echo?.026*hump(p,.321,.36,.519):0);
 q.tiltH=.115*step-.042*v;q.tiltB=.18*recoil;
 q.lift=.024*hump(p,first-.12,first-.052,first+.025);
 q.enemyLift=(soul?.16:echo?.113:.08)*recoil;
 q.contact=(p>=u-.003&&p<u+(black?.115:.069))||(echo&&p>.32&&p<.38);
 q.bp=p<first-.049?'idle':q.contact||recoil>.11?'recoil':p<.79?'block':'idle';
 return q
}
function punchFX(c,a,front){
 const {p,kind:k,W:w,H:h,hx:x,bx:b,hHero:r,ground:g,reduce}=a;
 if(heroAvatar!=='yuji'||!['melee','echo','soul','black'].includes(k))return;
 const echo=k==='echo',soul=k==='soul',black=k==='black',u=moves[k][1],first=echo?.322:u;
 const fist=x+.76*r,y=g-.786*r,cx=Math.min(fist,b),impact=hump(p,u-.006,u+.042,u+.27),pre=hump(p,.048,first-.071,first+.02);
 const color=soul?'#52ffd7':black?'#ff1d45':'#ff9143';
 const {PI,sin,cos}=Math,TAU=PI*2;
 c.save();c.lineCap='round';
 const ring=(xx,yy,R,skew,tilt,col,l,z)=>{if(R<=0||z<=0)return;c.strokeStyle=col;c.lineWidth=l;c.globalAlpha=z;c.beginPath();c.ellipse(xx,yy,R*skew,R,tilt,0,TAU);c.stroke()};
 const sliver=(x0,y0,x1,y1,width,col,z)=>{c.globalAlpha=z;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1-width);c.lineTo(x1+width*1.4,y1);c.lineTo(x1,y1+width);c.closePath();c.fillStyle=col;c.fill()};
 const dust=(n,xx,yy,q,sz)=>{for(let i=0;i<n;i++){
  const a=i*2.4,len=sz*(.32+.68*Math.abs(sin(i*13)))*q;
  const xx2=xx+len*cos(a),yy2=yy+len*sin(a)+q*q*sz*.34;
  sliver(xx2-len*cos(a)*.29,yy2-len*sin(a)*.29,xx2,yy2,1+i%3,i%3?color:'#fff7d5',.95*sin(q*PI))
 }};
 if(!front){
  if(pre>.05&&!reduce){
   for(let i=0;i<24;i++){
    const yy=g-r*(i/24+.12),len=r*(.13+.36*Math.abs(sin(i*234)));
    sliver(x-len,yy+11,x+len*.34,yy,1.2+i%2,color,pre*(.21+.32*(i%3===0)))
   }
   for(let i=0;i<3;i++)ring(x,g,r*(i*.065+pre*.23),.155,1.52,color,2,pre*.43);
  }
  if(black&&impact>0){
   c.globalAlpha=impact*.91;c.fillStyle='#020009';c.fillRect(-w,-h,3*w,3*h);
   for(let j=0;j<35;j++){
    const phi=j*2.399,dist=r*(.21+.73*Math.abs(sin(j*.11)));
    sliver(cx+cos(phi)*dist*2.8,y+sin(phi)*dist*2.8,cx+cos(phi)*dist*.41,y+sin(phi)*dist*.41,4+j%4,j%4?'#a3082f':'white',impact*.67)
   }
  }
  if(soul&&impact>0){
   // A separate colour pass traces the opponent's silhouette past the body.
   const frame=ready(sceneFoe('recoil'));
   if(frame)for(let i=1;i<=3;i++){
    const dh=a.hBoss,dw=dh*frame.naturalWidth/frame.naturalHeight;
    c.globalAlpha=.38*impact*(1-i*.15);c.globalCompositeOperation='lighter';
    c.filter='brightness(1.5) hue-rotate(132deg)';c.drawImage(frame,b-dw*.49+i*impact*r*.092,g-dh-r*.05*i*impact,dw,dh)
   }
  }
  c.restore();return
 }
 c.globalCompositeOperation='lighter';
 if(!reduce&&pre>0){
  const f=x+r*.038,yy=g-.718*r;
  for(let i=0;i<5;i++){
   const a=p*21+i*1.26;c.beginPath();c.moveTo(f,yy);
   for(let j=1;j<23;j++){const d=j*r*.0094;c.lineTo(f+cos(a+d*.07)*d,yy+sin(a+d*.07)*d*.74)}
   c.strokeStyle=color;c.globalAlpha=pre*.78;c.lineWidth=1.45;c.stroke()
  }
 }
 if(echo){
  const instant=hump(p,.315,.35,.455),follow=hump(p,.345,.542,.608);
  ring(cx,y,r*(.025+.23*ramp(p,.32,.45)),.63,.1,'#ffe6ac',3,instant);
  dust(16,cx,y,ramp(p,.317,.46),r*.31);
  const lead=ramp(p,.344,.585),xx=cx-r*.53*(1-lead);
  if(follow>0){
   for(let j=0;j<6;j++){
    ring(xx-j*r*.047,y,r*(.135-j*.015),.46,-.14,j%2?'#53baff':'#b0fffa',2.7,follow*(.86-j*.1))
   }
   c.globalAlpha=follow;gradientOrb(xx,y,r*.183,'#fff','#2478ff',follow*.91)
  }
 }
 if(impact>0){
  if(soul){
   const z=ramp(p,u,u+.291);
   // Concentric, paired orbitals separate on a compression wave.
   for(let i=0;i<3;i++){
    const l=(i-1)*.82;
    ring(b,y+r*.08,r*(.046+z*.53),.4,l,'#51ffd2',3.5,impact);
    ring(b,y+r*.08,r*(.03+z*.516),.4,l,'#f0ffff',1.15,impact)
   }
  }
  const z=ramp(p,u,u+.27);
  for(let i=0;i<3;i++){
   const col=black?'#dd0e26':echo?'#57caff':color;
   ring(cx+r*.14*z,y,r*(.072+z*(.32+i*.08)),.35+i*.072,.18,col,2+i,impact*.93)
  }
  if(!reduce)dust(32,cx,y,z,r*.66);
  if(black){
   c.globalCompositeOperation='source-over';
   for(let i=0;i<10;i++){
    const angle=i*.628+sin(i)*.26,dist=r*(.46+.45*Math.abs(sin(i*15)))*impact;
    for(const [tone,l] of [['#ff1847',r*.043],['#100008',r*.025]]){
     c.globalAlpha=impact;lightning(cx,y,cx+cos(angle)*dist,y+sin(angle)*dist*.71,tone,l,15*i)
    }
   }
  }
 }
 c.restore()
}

function drawRain(t){if(reduce)return;ctx.strokeStyle='#b7d6ff36';ctx.lineWidth=.7;for(let i=0;i<47;i++){let x=(i*147.31+t*23)%W,y=(i*69.87+t*(121+i%4*29))%H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-4,y+10+i%3*2);ctx.stroke()}}
function draw(tms){framePending=false;if($('raid').hidden||document.hidden)return;
 if(tms-prevTime<(reduce&&tms>eventUntil?135:demoRunning&&frozen!==null?45:14)){requestFrame();return}
 if(prefs.quality==='auto'&&prevTime&&!reduce){slow=clamp(slow+(tms-prevTime>38?1:-.35),0,50);if(slow>30)scaleAuto=.75;else if(slow<4)scaleAuto=1}
 prevTime=tms;const t=reduce?0:demoRunning&&frozen!==null?frozen*3:tms/1000;pan+=(targetPan-pan)*.085;cameraZoom+=(zoomTarget-cameraZoom)*.09;
 ctx.clearRect(0,0,W,H);
 const kind=combatStyle(),cue=panelCue(playingEvent,kind),ground=H*.855,field=['farm','domain','enemyDomain'].includes(kind);
 const progress=demoRunning&&frozen!==null?frozen:clamp((tms-sceneStarted)/Math.max(1,eventUntil-sceneStarted),0,1);
 const active=progress<1&&['hit','black','enemy'].includes(sceneType);
 const hHero=H*(heroAvatar==='yuji'?.65:.70),hBoss=H*(visualStage===4?.746:visualStage===3?.732:.708),poses=turnDirector(kind,progress,active,stagedPose(progress,kind,active));
 if(demoRunning){
  if(frozen===null)$('scrub').value=Math.round(progress*1000);$('hitWord').textContent=progress>cue[1]-.21&&progress<cue[1]+.23?(previewCounter?previewCounter.name:sceneType==='enemy'||demoCategory==='past'?demoSteps[chosenDemo][2]:lastMove):'';
  $('hitWord').style.color=cue[2];$('scrub').style.setProperty('--progress',progress*100+'%');
 }
 const motion=!active?'待命':progress<cue[1]*.54?cue[3]:progress<cue[1]?cue[4]:progress<cue[1]+.205?cue[5]:'回位';
 if(motion!==lastMotion){lastMotion=motion;$('motionPhase').textContent=motion;$('motionPhase').classList.toggle('impactPhase',motion===cue[5])}
 const shake=!reduce&&active&&poses.contact?Math.sin(progress*92)*Math.min(W,H)*.008:0;
 ctx.save();ctx.translate(W/2+shake+pan*W*.035,H/2);const zoom=cameraZoom*(1+(active&&!reduce?cue[6]*hump(progress,cue[1]-.14,cue[1]+.028,cue[1]+.19):0));currentLens=zoom;ctx.scale(zoom,zoom);ctx.translate(-W/2,-H/2);
 const foeType=encounters[playingEvent]?.foe;
 const paired=!!embodiment[playingEvent];
 const prop=relicKeys.includes(foeType)?{key:foeType,hit:cue[1],x:paired?(playingEvent===1?.483:.51):reduce?.775:poses.bx,y:(playingEvent===1?.741:paired?.797:.838)-(reduce?0:(poses.enemyLift||0)*.64),size:paired?.339:.62}:null;
 const onTop=prop&&active&&field;
 const hideSphere=playingEvent===8&&active&&['enemyWake','enemySpikes'].includes(kind)&&progress>.13&&progress<.81;
 const in3d=drawCity(tms,active,progress,kind,zoom,onTop||hideSphere?null:prop);
 if(!in3d){ctx.save();ctx.translate(W/2,H/2);ctx.scale(1.1,1.1);ctx.translate(-W/2,-H/2);
 cover(ready(sets10[playingEvent])?sets10[playingEvent]:'city');ctx.restore()}
 if(visualStage===3)tone('#7d225a',.09);if(visualStage===4)tone('#6a0f26',.13);if(kind==='domain'&&active)tone('#1c195e',.19*Math.sin(Math.PI*progress));
 // Characters in the same continuous world. Their position, pose, strike and
 // recoil are animated on each frame; no full-screen fight image replaces them.
 const hx=(reduce?.225:poses.hx)*W,bx=(reduce?.775:poses.bx)*W-judgeContact(kind,active,progress,poses,hBoss),bob=reduce?0:Math.sin(t*3)*H*.004;
 if(active&&!reduce&&progress>.12&&progress<.34&&(kind==='melee'||kind==='enemy'||kind==='black')){ctx.save();ctx.globalAlpha=.36;ctx.strokeStyle=kind==='enemy'?'#e5a1ad':'#b7ddff';ctx.lineWidth=1.3;let moving=kind==='enemy'?bx:hx,dir=kind==='enemy'?1:-1;for(let j=0;j<5;j++){let y=ground-hHero*(.18+j*.11),start=moving+dir*(hHero*(.18+j*.04));ctx.beginPath();ctx.moveTo(start,y);ctx.lineTo(start+dir*hHero*(.19+j*.06),y+2);ctx.stroke()}ctx.restore()}
 const params={t,p:progress,kind,event:playingEvent,W,H,hx,bx,ground,hHero,hBoss,active,reduce,stage:visualStage,level:heroLevel};
 if(playingEvent>=0)paintEvent(ctx,params,playingEvent);
 if(active){encounterFX(ctx,params,false);duelFX(ctx,params,false);punchFX(ctx,params,false)}
 if(active&&kind.startsWith('enemy')&&!inkCounter(ctx,params,false))counterFX(ctx,{...params,front:false});
 if(active&&kind==='enemyFox')summonFX(ctx,params,false,in3d);
 if(field&&active)fieldFX(ctx,{...params,front:false});
 else{
  impactFX(ctx,{...params,active:active&&['black','melee','enemy'].includes(kind)});
  if(active&&!['salute','enemyWait'].includes(kind))strikeLayer(kind,progress,hx,bx,ground,hHero,false,in3d)
 }
 const floatY=reduce?0:(poses.lift||0)*H,foeY=reduce?0:(poses.enemyLift||0)*H*.64;
 if(reduce){poses.hx=.225;poses.bx=.775}

 const heroKey=sceneHero(poses.hp),bossKey=attackFrame(sceneFoe(poses.bp),active&&kind.startsWith('enemy')&&progress>=Math.max(.125,cue[1]-.177)&&progress<cue[1]+.167),heroFallback=heroAvatar==='light'?'light':heroAvatar==='yuta'?'yuta1':heroAvatar==='yuji'?'yuji1':'g1';
 if(heroLevel>=1||heroAvatar!=='gojo')gradientOrb(hx,ground-hHero*.24,hHero*.34,heroAvatar==='yuta'?'#ad89ff':heroLevel>=3?'#b88bff':'#76d9ff','#2b527c',.21);
 if(visualStage>=2&&playingEvent<0){gradientOrb(bx,ground-hBoss*.30,hBoss*.42,'#ff5674','#4b1642',visualStage>=4?.31:.17);ring2d(bx,ground,hBoss*.25,'#f36a81',.42,1.5,.13)}
 if(prop&&!hideSphere&&(!in3d||onTop))relic2D(ctx,prop.key,prop.x*W,prop.y*H,prop.size*H,t,active,progress,kind.startsWith('enemy'),reduce);
 if(playingEvent===2&&active&&kind==='enemy'){for(const d of [-1,1])spriteDraw('change',bx+d*.129*W,ground,hBoss*.79,{alpha:.27*hump(progress,.07,.36,.75)})}
 if(!heroKey)beacon(ctx,params);
 else spriteDraw(heroKey,hx,ground+bob-floatY,hHero,{fallback:heroAvatar==='sukuna'?'s1':heroFallback,mirror:heroAvatar==='sukuna',tilt:reduce?0:poses.tiltH,flash:active&&poses.contact&&kind.startsWith('enemy'),sx:poses.contact&&kind==='enemy'?.95:1});
 if(bossKey)spriteDraw(bossKey,bx,ground-bob-foeY,hBoss*(['root','change','deep','swarm'].includes(bossKey.replace(/Cast$/,''))?.94:1),{fallback:playingEvent>=0?bossKey:'sukuna'+visualStage,mirror:foeType==='gojo'||foeType==='yuta',alpha:kind==='enemyShade'&&active?1-.93*hump(progress,.09,.29,.46):1,tilt:reduce?0:poses.tiltB,flash:active&&poses.contact&&!kind.startsWith('enemy'),sx:poses.contact&&kind!=='enemy'?.96:1});
 if(active){
  encounterFX(ctx,params,true);duelFX(ctx,params,true);punchFX(ctx,params,true);
  if(kind.startsWith('enemy')&&!inkCounter(ctx,params,true))counterFX(ctx,{...params,front:true});
  if(kind==='enemyFox')summonFX(ctx,params,true,in3d);
  if(field)fieldFX(ctx,{...params,front:true});
  if(!['salute','enemyWait'].includes(kind)&&(!field||sceneType==='black'))strikeLayer(kind,progress,hx,bx,ground,hHero,true,in3d);
  const last=state?.you?.last;
  if(!demoRunning&&last?.q&&kind!=='salute')mathCast(ctx,{q:last.q,t,p:progress,W,H,yes:last.yes,hx,bx,ground,reduce});
  const enemy=kind.startsWith('enemy'),dmg=enemy?last?.lost:last?.damage??state?.lastHit?.damage;
  if(kind!=='salute'&&!demoRunning&&dmg&&progress>cue[1]&&progress<cue[1]+.31){
   const f=(progress-cue[1])/.31;
   ctx.save();ctx.font='italic 900 '+Math.max(16,H*.085)+'px Arial';ctx.textAlign='center';ctx.lineWidth=4;
   ctx.globalAlpha=1-ramp(f,.62,1);ctx.strokeStyle='#090d16';ctx.fillStyle=enemy?'#ff8693':'#ffe593';
   const label=(enemy?'−':'+')+dmg,x=clamp(enemy?hx:bx,W*.12,W*.88),y=H*(.36-(reduce?0:.145*f));
   ctx.strokeText(label,x,y);ctx.fillText(label,x,y);ctx.restore()
  }
 }
 if((!field||!active)&&playingEvent<0)drawRain(t);ctx.restore();

 // restrained vignette; no overlay HUD across artwork
 const g=ctx.createRadialGradient(W*.5,H*.5,Math.min(W,H)*.2,W*.5,H*.5,Math.max(W,H)*.65);g.addColorStop(0,'transparent');g.addColorStop(1,'#05071355');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 if(!document.hidden)requestFrame()
}
function requestFrame(){if(framePending)return;framePending=true;requestAnimationFrame(draw)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestFrame()});
const demoSteps=[
 ['咒力打擊','hit','突進直拳','gojo',1,0],
 ['術式順轉・蒼','hit','引力漩渦','gojo',1,1],
 ['術式反轉・赫','hit','斥力衝擊波','gojo',1,2],
 ['虛式・茈','hit','雙極融合貫穿','gojo',1,3],
 ['黑閃','black','瞬步重擊','gojo',1,0],
 ['領域展開・無量空處','hit','無量空處','gojo',4,4,'domain'],
 ['咒力斬擊','hit','交叉斬','yuta',2,0],
 ['里香・完全顯現','hit','巨爪合擊','yuta',3,0],
 ['逕庭拳','hit','逕庭拳・二重勁','yuji',2,0,'echo'],
 ['靈魂打擊','hit','靈魂打擊','yuji',3,0,'soul'],
 ['虎杖・黑閃','black','黑閃','yuji',3,0,'black'],
 ['神秘農家樂・領域展開','hit','金色稻浪','yuji',4,0,'farm','extra'],
 ['乙骨・五條型態','hit','無量空處','yutajo',3,4,'domain'],
 ...duelNames.map((key,index)=>['宿儺・'+enemyNames[key],'enemy',enemyNames[key],'gojo',[1,1,1,2,2,3,3,3,3,4][index],3,key,'enemy']),
 ...bonusKeys.map((key,index)=>[enemyNames[key],'enemy',enemyNames[key],'gojo',index===0?3:2,2,key,'extra']),
 ...encounters.map((e,i)=>[numbered(i+1)+'　'+castNotes[i][0],'hit',e.skills.at(-1).name,e.hero,Math.floor(i/3)+1,1,e.skills.at(-1).kind,'past',i])
];
const reelGroup=i=>demoSteps[i][7]||'hero';
const reelTabs={hero:'demoHero',enemy:'demoEnemy',extra:'demoExtra',past:'demoPast'};

let frozen=null,demoSpeed=1;
let city=null,requested=false,slow=0,scaleAuto=1,prevTime=0,prevCity=0,paused=false,chosenDemo=0;
function loadCity(){
 if(requested||prefs.quality==='low')return;
 requested=true;
 const tag=document.createElement('script');tag.src='./assets/engine.js';
 tag.onload=()=>{
  try{city=window.YuliCity.buildCity($('city3d'))}catch(e){console.warn('WebGL fallback',e)}
  if(!city)fallback()
 };
 tag.onerror=()=>{requested=false;fallback()};document.head.append(tag);
}
function fallback(){
 city=null;$('qualityNote').textContent='這台裝置目前使用 2D 戰場，所有答題和技能功能都可使用。';
}
function enterRaid(demo=false){
 document.body.classList.toggle('previewMode',demo);window.scrollTo(0,0);
 document.body.classList.remove('home');$('home').hidden=true;$('raid').hidden=false;
 $('demoPanel').hidden=!demo;document.querySelector('.missionColumn').hidden=demo;
 show('teacherEntry',false);
 for(const key of ['light','guard','sealerCast','changeCast','judgeCast','alloyCast','rootCast','swarmCast','deepCast','stormCast','lightCast','guardCast','rail','trial','ruins','dawn','storm','root','deep','swarm','sealer','change','judge','alloy','yuji','yujiCut','gojo1','gojo4','bossCut1','bossCut4','city','g1','s1','g2','s2','s4','g3','s5','g4','g5','g6','s3','s6','l1','l2','l3','l4','l5','l6','pose2','pose3','pose4','pose5','yuta1','yuta2','yuji1','yuji2']){
  if(!sprites[key]){let im=new Image();im.src=art[key];sprites[key]=im}
 }
 loadCity();resize();
}
function drawCity(tms,active,progress,kind,zoom,prop){
 if(!city||prefs.quality==='low')return false;
 if(!active&&playingEvent<0&&tms-prevCity<(drag||Math.abs(pan-targetPan)>.01?0:reduce?350:40)&&prevCity)return true;
 prevCity=tms;
 try{return city({t:tms/1000,w:W,h:H,pan,zoom,attack:active,p:progress,kind,prop,backdrop:ready(sets10[playingEvent]),reduce,stage:visualStage,scale:prefs.quality==='high'?Math.min(pixel,1920/W):Math.min(pixel,scaleAuto,1440/W)})}
 catch(e){console.warn('WebGL fallback',e);fallback();return false}
}
for(const id of ['quality','autoStory','motion','chapterAuto'])$(id).onchange=()=>{
 prefs[id]=id==='quality'?$(id).value:$(id).checked;
 try{localStorage.setItem(prefKey,JSON.stringify(prefs))}catch{}
 applyPrefs();if(!prefs.autoStory)closeComic();
 if(!document.body.classList.contains('home')){loadCity();resize()}
};
function homeRain(){
 const canvas=$('weather'),c=canvas.getContext('2d');
 let prev=0;
 function render(t){
  if($('home').hidden)return;
  if(t-prev>32){
   const w=canvas.offsetWidth,h=canvas.offsetHeight;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   c.clearRect(0,0,w,h);
   if(!reduce){
    c.lineCap='round';
    for(let i=0;i<w*.12;i++){
     const x=(i*463.261+t*.007)%w,y=(i*173.27+t*(.45+(i%4)*.12))%h;
     c.strokeStyle=i%2?'#dfebff37':'#b8ceff24';c.lineWidth=.6+i%3*.38;
     c.beginPath();c.moveTo(x,y);c.lineTo(x+1,y+6+i%6*6);c.stroke()
    }
    for(let i=0;i<54;i++){
     let x=(i*273.12+t*.013+30*Math.cos(i+t*.001))%w,y=h-(i*173.78+t*(.02+i%5*.008))%h;
     c.save();c.translate(x,y);c.rotate(i+t*.001);c.fillStyle=x>w*.5?'#ff6252':'#51d3ff';c.globalAlpha=.55+.38*Math.sin(i+t*.003);
     c.shadowBlur=7;c.shadowColor=c.fillStyle;c.fillRect(-1,-1,1.4+i%3,3+i%6);c.restore()
    }
   }prev=t
  }
  requestAnimationFrame(render)
 }
 requestAnimationFrame(render)
}
function nextDemo(i){
  const group=reelGroup(i);
  const same=demoSteps.map((s,index)=>({s,index})).filter(x=>reelGroup(x.index)===group);
  return (same.find(x=>x.index>i)||same[0]).index
 }
function demoStep(i,counter=null){
 previewCounter=counter;
 const entry=demoSteps[i];chosenDemo=i;resetCast();demoCategory=reelGroup(i);
 const [move,attack,title,avatar,stage]=entry;const type=counter?'enemy':attack;
 heroAvatar=avatar||'gojo';visualStage=stage||1;heroLevel=entry[5];lastMove=move;
 frozen=null;$('pauseShot').textContent='定格';
 $('demoCue').textContent=(type==='enemy'?'兩面宿儺':avatarName(heroAvatar))+'　／　'+title;
 $('heroBadgeMode').textContent=type==='enemy'?'格擋':move;
 $('heroBadge').style.backgroundImage=bgArt(avatarCut(heroAvatar,heroLevel));
 $('bossBadge').style.backgroundImage=bgArt(rivalArt());$('heroBadgeName').textContent=avatarName(heroAvatar);
 $('stage').textContent=stageNames[visualStage-1];$('roundLabel').textContent='預演 '+(i+1)+' / '+demoSteps.length;
 const foe=type==='enemy';
 for(const b of $('demoList').children){const idx=+b.dataset.demo;b.hidden=reelGroup(idx)!==demoCategory;b.classList.toggle('active',idx===i);b.setAttribute('aria-pressed',String(idx===i))}
 for(const [a,id] of Object.entries(reelTabs))$(id).setAttribute('aria-pressed',String(a===demoCategory));
 $('demoList').classList.toggle('opposing',foe);
 $('duelNotes').textContent=duelGuides[entry[6]]||'';
 const replies=$('counterChoices');replies.hidden=demoCategory!=='past'||entry[8]===11;replies.replaceChildren();
 if(demoCategory==='past'){
  const index=entry[8],c=castNotes[index];stageCast(index);
  $('demoCue').textContent=avatarName(heroAvatar)+(index===11?' ＋ ':'　VS　')+c[1];$('duelNotes').textContent=eventNote(index);
  if(!replies.hidden)for(const response of encounters[index].counters){
   const button=document.createElement('button');button.textContent=response.name;button.setAttribute('aria-pressed',String(response===counter));
   button.onclick=()=>{paused=true;$('playAll').textContent='自動輪播';demoStep(i,response)};replies.append(button)
  }
  if(counter){lastMove=counter.name;$('heroBadgeMode').textContent='格擋'}
  else lastMove=title;
 }else if(demoCategory==='extra')$('duelNotes').textContent='原創演練　／　獨立於新宿決戰的招式。';
 else if(heroAvatar==='yuji')$('duelNotes').textContent=entry[6]==='black'?'咒力與拳擊幾乎同時抵達，命中瞬間短暫定格。':move==='逕庭拳'?'先看拳頭命中，再看延遲追上的咒力。':'拳勁穿過外層，震出第二道靈魂輪廓。';
 announce(counter?castNotes[entry[8]][1]:foe?'首領反擊':avatarName(heroAvatar),type,2050);renderStages();
 syncPreviewBar(i);
 const token=++demoToken;
 if(!paused)setTimeout(()=>{if(demoRunning&&token===demoToken)demoStep(nextDemo(i))},eventUntil-sceneStarted+520)
}
function stopDemo(){document.body.classList.remove('previewMode');previewCounter=null;resetCast();selectedMotion=null;frozen=null;demoToken++;demoRunning=false;paused=false;sceneType='idle';eventUntil=0;heroAvatar='gojo';heroLevel=0;visualStage=1;$('eventBanner').textContent='雙方對峙';$('hitWord').textContent='';closeComic()}
$('battlePreview').onclick=()=>{
 if(session||pending)return;
 waiting=false;demoRunning=true;enterRaid(true);setStatus('戰鬥預演');
 $('bossline').hidden=true;document.querySelector('.subnav').hidden=true;
 $('demoList').innerHTML=demoSteps.map((s,i)=>'<button data-demo="'+i+'">'+(esc(s[0]))+'</button>').join('');
 for(const b of $('demoList').children)b.onclick=()=>{paused=true;$('playAll').textContent='自動輪播';demoStep(+b.dataset.demo)};
 const first=group=>demoSteps.findIndex((s,i)=>reelGroup(i)===group);
 for(const [a,id] of Object.entries(reelTabs))$(id).onclick=()=>$('demoList').children[a==='enemy'?demoSteps.findIndex(e=>e[6]==='enemyDomain'):first(a)].click();
 const query=new URLSearchParams(location.search),preset=query.get('move');
 const target=preset?demoSteps.findIndex(d=>d[6]===preset||d[0]===preset):-1;
 const section=query.get('boss')==='1'?'enemy':query.get('reel');
 const selectedEvent=section==='past'?demoSteps.findIndex(step=>step[7]==='past'&&step[8]===Number(query.get('event'))-1):-1;
 paused=selectedEvent>=0||target>=0;$('playAll').textContent=paused?'自動輪播':'停止輪播';demoStep(selectedEvent>=0?selectedEvent:target>=0?target:section==='enemy'?demoSteps.findIndex(e=>e[6]==='enemyDomain'):Math.max(0,first(section)))
};
$('playAll').onclick=()=>{paused=!paused;demoToken++;$('playAll').textContent=paused?'自動輪播':'停止輪播';if(!paused)demoStep(nextDemo(chosenDemo))};
$('demoBack').onclick=()=>{
 if(new URLSearchParams(location.search).has('preview'))history.replaceState(null,'',location.pathname+'?menu=1');
 stopDemo();panelStoryKey='';renderStory(null);$('raid').hidden=true;$('home').hidden=false;document.body.classList.add('home');
 show('teacherEntry',true);$('bossline').hidden=false;document.querySelector('.subnav').hidden=false;
 $('cameraReset').click();homeRain();renderStages();syncScore();poll()
};

function holdFrame(v){
 demoToken++;paused=true;frozen=clamp(v,0,.999);
 $('playAll').textContent='自動輪播';$('pauseShot').textContent='續播';
}
$('scrub').oninput=e=>holdFrame(Number(e.target.value)/1000);
$('pauseShot').onclick=()=>{
 if(frozen===null){
  const val=(performance.now()-sceneStarted)/(eventUntil-sceneStarted);
  holdFrame(val>=.995?moves[combatStyle()][1]+.02:val);
 }else{
  const duration=eventUntil-sceneStarted;sceneStarted=performance.now()-duration*frozen;eventUntil=sceneStarted+duration;
  frozen=null;$('pauseShot').textContent='定格'
 }
};
$('slowShot').onclick=()=>{demoSpeed=demoSpeed===1?2:1;$('slowShot').textContent=demoSpeed===2?'0.5 倍速':'1 倍速';demoStep(chosenDemo)};
function start(){
 let saved;
 saved=null;
 const url=new URLSearchParams(location.search);
 if(url.get('preview')==='1'){
  $('battlePreview').click();
 }else if(url.get('story')==='1'){
  beginCampaign(!!getSlot())
 }else if(url.get('practice')==='1'||url.get('drill')==='1'){
  homeRain();soloMenu(url.get('drill')==='1')
 }else if(saved?.token&&(!teacherMode||saved.role==='teacher')){
   session=saved;waiting=false;enterRaid();show('exit',true);setStatus('重新連線中…')
 }else{
  homeRain();
  if(teacherMode)location.replace('https://yuli-shinjuku-manga-raid.chang12.chatgpt.site/?teacher=1');
  else waiting=!new URLSearchParams(location.search).has('menu')
 }
 poll()
}
// Single-player actions use the same saved checkpoint on all entry surfaces.
function checkpointTitle(saved){
 const correct=Number(saved?.run?.student?.correct);
 const i=Number.isInteger(correct)&&correct>=0&&correct<castNotes.length?correct:0;
 return (i+1)+' 關・'+castNotes[i][1]
}
function prepareEntry(){
 const saved=getSlot();
 $('studentChoice').before($('practiceChoice'),$('drillChoice'));
 if(saved){
  $('storyStart').textContent='繼續劇情';
  $('storyStartHint').textContent='第 '+checkpointTitle(saved);
 }
}
function nextStep(last){
 if(!last.yes)return '本關再試・換一題 →';
 const i=last.encounter+1;
 if(i>=castNotes.length)return '查看戰果';
 const label=i===11?'送行五條悟':i===7?'蜘蛛之絲':castNotes[i][1];
 return '下一關・'+label+' →'
}
function battlePrompt(){
 if(state?.phase==='end')return state.won?'四章通關':'戰鬥已結算';
 if(state?.you?.hp<=0)return '轉生後繼續本關';
 if(showing)return showing.last.yes?'已過關・按下一關':'留在本關・換題再試';
 return '第 '+state.stage+' 章・答對過關'
}
// Progress and story belong to the arena. Keep the question panel for maths.
document.querySelector('.bosslabel').prepend($('storyCue'));
document.querySelector('.subnav').append($('finishSolo'));
const sideActions=document.querySelector('.subnav');
const desktopPlay=matchMedia('(min-width:960px)');
function positionPlayActions(){
 const destination=document.querySelector(document.body.classList.contains('playing')&&desktopPlay.matches?'.missionColumn':'.arenaColumn');
 if(sideActions.parentElement!==destination)destination.append(sideActions)
}
desktopPlay.addEventListener('change',positionPlayActions);
let foldedMath=false;
function setDiagram(open){
 $('diagram').hidden=!open;
 $('toggleDiagram').textContent=open?'收起圖解':'展開圖解';
 $('toggleDiagram').setAttribute('aria-expanded',String(open))
}
$('toggleDiagram').onclick=()=>{foldedMath=!$('diagram').hidden;setDiagram(!foldedMath)};
function syncPlayQuestion(answer){
 const n=answer?.number||state?.you?.number||1;
 $('qIndex').textContent='第 '+n+' 題';
 $('toggleDiagram').hidden=!$('diagram').firstElementChild;
 setDiagram(!foldedMath || ['車廂座位','循環圖案'].includes($('qTitle').textContent));
}
$('stageSize').onclick=()=>{
 const small=document.body.classList.toggle('smallStage');
 $('stageSize').setAttribute('aria-pressed',String(small));
 $('stageSize').textContent=small?'放大戰場':'縮小戰場';
 requestFrame()
};
function judgeContact(kind,active,p,poses,h){
 if(!active||reduce||kind!=='enemy'||playingEvent!==4||privateArt.has('judge'))return 0;
 const reach=h*.911*1.07*.552+H*.125;
 const arm=(poses.bx-poses.hx)*W-reach;
 return Math.min(.11*W,Math.max(0,arm))*ramp(p,.19,.34)*(1-ramp(p,.444,.602))
}

// Keep the arena and playback controls visible. The index uses the same
// buttons as the full preview so that keyboard and pointer selection match.
function preparePreviewBar(){
 const panel=$('demoPanel'),tools=panel.querySelectorAll('.demoBtns');
 panel.setAttribute('aria-label','戰鬥預演');
 panel.insertAdjacentHTML('beforeend',`
  <div class="reelNav" role="group" aria-label="預演進度">
   <button id="reelPrev" aria-label="上一場" title="上一場">‹</button>
   <button id="reelIndex" aria-haspopup="dialog" aria-controls="reelDrawer">
    <span id="reelNumber"></span><span id="reelTitle"></span>
    <span class="reelIndexHint"><span>列表</span><svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 4h2m2 0h10M2 9h2m2 0h10M2 14h2m2 0h10"/></svg></span>
   </button>
   <button id="reelNext" aria-label="下一場" title="下一場">›</button>
  </div>
  <button id="reelPractice" class="primary">劇情闖關</button>
  <div class="reelTools"><button id="reelReplay" class="ghost">重播</button></div>
  <dialog id="reelDrawer" aria-labelledby="reelHeading">
   <div class="modalHead"><h2 id="reelHeading">選擇場次</h2><button id="reelClose" aria-label="關閉選單">×</button></div>
  </dialog>`);
 const drawer=$('reelDrawer'),index=$('reelIndex');
 const close=()=>{if(drawer.open)drawer.close()};
 panel.querySelector('.reelTools').append($('playAll'));
 drawer.append($('demoCue'),$('duelNotes'),$('demoList'),tools[0]);
 tools[0].append($('demoBack'));tools[1].remove();
 drawer.addEventListener('click',e=>{
  if(e.target.closest('[data-demo],#demoBack,#demoStory,#demoGallery,#reelClose'))close()
 },true);
 index.onclick=()=>{
  holdDemo();
  drawer.showModal();
  drawer.scrollTop=0
 };
 const turn=delta=>{
  const eligible=Array.from($('demoList').children).filter(b=>!b.hidden);
  const pos=eligible.findIndex(b=>Number(b.dataset.demo)===chosenDemo);
  if(pos>=0)eligible[(pos+delta+eligible.length)%eligible.length].click()
 };
 $('reelPrev').onclick=()=>turn(-1);
 $('reelNext').onclick=()=>turn(1);
 $('reelReplay').onclick=()=>{holdDemo();demoStep(chosenDemo,previewCounter)};
 $('reelPractice').onclick=()=>{
  if(session||pending)return;
  // Continue an existing run without overwriting the player's checkpoint.
  const resume=!!getSlot();
  $('demoBack').click();
  beginCampaign(resume);
  if(!campaign)soloMenu()
 }
}
function syncPreviewBar(i){
 if(!$('reelIndex'))preparePreviewBar();
 const entries=Array.from($('demoList').children).filter(b=>!b.hidden);
 const pos=entries.indexOf($('demoList').children[i])+1,total=entries.length;
 const group=reelGroup(i),pastScene=group==='past';
 const label=pastScene?castNotes[demoSteps[i][8]][0]:demoSteps[i][0];
 const number=numbered(pos)+' / '+numbered(total);
 $('reelNumber').textContent=number;$('reelTitle').textContent=label;
 $('reelIndex').style.setProperty('--reel-progress',100*pos/total+'%');
 $('reelIndex').setAttribute('aria-label',number+' '+label+'，開啟列表與說明');
 $('reelIndex').title=label+'　／　列表與說明';
 $('reelHeading').textContent=$(reelTabs[group]).textContent+'　／　'+number;
 $('reelPractice').textContent=getSlot()?'繼續闖關':'劇情闖關';
 $('reelPractice').title='進入單人修練劇情，從目前的進度開始作答';
 $('reelReplay').title='重播'+(previewCounter?.name||label)
}

prepareEntry();
// In this static edition, solo play stays on this origin. Class actions open the live room service.


$('teacherEntry').title='前往共鬥站開戰';
$('studentChoice').title='前往共鬥站加入班級';
renderRoster();renderStages();renderStory(null);$('heroBadge').style.backgroundImage=bgArt('gojo1');$('bossBadge').style.backgroundImage=bgArt('sukuna1');
start();
})();
