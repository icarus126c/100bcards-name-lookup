// Only decode the initials needed for the search. Each block contains sorted
// native person IDs stored as delta varints; names are regenerated on device.
let reverseGeneration=0,reverseTimer=0,readings;
let directPlan=null;
const reverseBuckets=new Map();
const discoveryKey='100bcards.name-discoveries.v1';
const discoveries=new Map();
function rememberDiscovery(id){
  if(!Number.isSafeInteger(id)||id<1||id>BIRTH_PERIODS.at(-1).last||personIndex.has(String(id))||excludedReverseIds.has(id))return;
  discoveries.set(id,ordinaryName(id));
}
// Include the card verified in the previous release's direct search.
rememberDiscovery(94542063321);
try {
  const ids=JSON.parse(localStorage.getItem(discoveryKey)||'[]');
  if(Array.isArray(ids))for(const id of ids.slice(-256))rememberDiscovery(id);
}catch{}
function saveDiscovery(id){
  rememberDiscovery(id);
  try{localStorage.setItem(discoveryKey,JSON.stringify([...discoveries.keys()].slice(-256)));}catch{}
}
const reverseYield=()=>new Promise(resolve=>setTimeout(resolve,0));
function resetReverse(){
  ++reverseGeneration;clearTimeout(reverseTimer);$('reverseInfo').textContent='';
  directPlan=null;$('directName').disabled=false;$('directName').textContent='直接推算一张';$('stopDirect').hidden=true;
}
function queueReverse(){
  const q=$('query').value.normalize('NFKC').trim();
  if(q.length>=2 || /^\d/.test(q))reverseTimer=setTimeout(startReverse,350);
}
function makeReadings(){
  if(readings)return;
  readings=new Map();
  for(const [syllable,chars] of Object.entries(readingGroups)){
    for(const c of chars)readings.set(c,syllable);
  }
}
const familyReadings=new Map(Object.entries({'单':'shàn','仇':'qiú','解':'xiè','区':'ōu','曾':'zēng','查':'zhā','朴':'piáo','尉迟':'yù chí','万俟':'mò qí'}));
function phonetics(name){
  const chars=Array.from(name);
  const compound=familyReadings.get(chars.slice(0,2).join(''));
  const sound=chars.map((c,i)=>readings.get(c)??c);
  if(compound)sound.splice(0,2,...compound.split(' '));
  else if(familyReadings.has(chars[0]))sound[0]=familyReadings.get(chars[0]);
  return sound.join('/');
}
const withoutTone=s=>s.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g,'').normalize('NFC');
function spellingDistance(a,b,max){
  if(Math.abs(a.length-b.length)>max)return max+1;
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const row=[i];let least=i;
    for(let j=1;j<=b.length;j++){
      row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));least=Math.min(least,row[j]);
    }
    if(least>max)return max+1;
    prev=row;
  }
  return prev[b.length];
}
async function reverseBucket(initial,generation){
  if(reverseBuckets.has(initial))return reverseBuckets.get(initial);
  const raw=atob(reverseNames.blocks[initial]||'');
  const rows=[];let id=0,delta=0,scale=1;
  for(let i=0;i<raw.length;i++){
    const byte=raw.charCodeAt(i);delta+=(byte%128)*scale;
    if(byte>=128){scale*=128;continue;}
    id+=delta;delta=0;scale=1;
    rows.push([ordinaryName(id),id]);
    if(rows.length%1500===0){await reverseYield();if(generation!==reverseGeneration)return [];}
  }
  if(reverseBuckets.size>=8)reverseBuckets.delete(reverseBuckets.keys().next().value);
  reverseBuckets.set(initial,rows);return rows;
}
async function additionalExact(q,generation){
  const starts=new Set();
  for(const [culture,[m,f,families]] of Object.entries(NAME_POOLS)){
    const east=culture.startsWith('china')||['japan','korea','vietnam'].includes(culture);
    const fits=east?families.some(n=>q.startsWith(n)&&(m.includes(q.slice(n.length))||f.includes(q.slice(n.length)))):
      [...m,...f].some(n=>q.includes(normalize(n))) && (culture==='early'||families.some(n=>q.includes(normalize(n).replace(/夫$/,''))));
    if(!fits)continue;
    for(let i=0;i<BIRTH_PERIODS.length;i++){
      const year=BIRTH_PERIODS[i].epoch[0];
      if(culture==='chinaModern' && year<1901 || culture==='chinaImperial' && (year<1||year>=1951) || culture==='chinaEarly' && year>=1201)continue;
      const lo=i?BIRTH_PERIODS[i-1].last+1:1;
      starts.add(lo+Math.floor((BIRTH_PERIODS[i].last-lo)*0.78));
    }
  }
  const found=[];
  if(!starts.size)return found;
  const perEra=Math.floor(700000/starts.size);
  for(let offset=0;offset<perEra;offset+=4000){
    for(const start of starts){
      for(let j=offset;j<Math.min(perEra,offset+4000);j++){
        const id=start+j,name=ordinaryName(id);
        if(normalize(name)===q && !personIndex.has(String(id)) && !excludedReverseIds.has(id))found.push({name,id,rank:0,label:'原名匹配'});
      }
      if(found.length>=2)return found;
      await reverseYield();if(generation!==reverseGeneration)return [];
    }
  }
  return found;
}
async function reverseSearch(input,generation){
  const q=normalize(input), first=Array.from(q)[0];
  const same=[], near=[];
  const known=new Map();
  for(const [id,n,en] of people)known.set(id,[n,id,en]);
  const ownBucket=await reverseBucket(first,generation);
  if(generation!==reverseGeneration)return;
  const initialRows=[...known.values(),...ownBucket,...Array.from(discoveries,([id,name])=>[name,id])];
  for(const [name,id,alias] of initialRows){
    if(normalize(name)===q || (alias && normalize(alias)===q))same.push({name,id,rank:0,label:normalize(name)===q?'原名匹配':'外文原名匹配'});
  }
  if(!same.length)same.push(...await additionalExact(q,generation));
  if(generation!==reverseGeneration)return;
  if(!same.length){
    makeReadings();
    const sound=phonetics(q),simple=withoutTone(sound),headSound=withoutTone(phonetics(first));
    const max=q.length<=3?1:2;
    function consider(name,id,alias){
      const n=normalize(name);
      if(Math.abs(q.length-n.length)>max && !n.includes(q) && !normalize(alias).includes(q))return;
      const s=phonetics(n),surname=n.startsWith(first);
      let rank,label;
      if(s===sound){rank=1;label='同音同调';}
      else if(withoutTone(s)===simple){rank=2;label='读音相近（声调不同）';}
      else if(n.includes(q)||normalize(alias).includes(q)){rank=3;label='包含输入姓名';}
      else {
        const d=spellingDistance(q,n,max);if(d>max)return;
        rank=4+d+(surname?0:0.5);label='近似姓名';
      }
      near.push({name,id,rank,label});
    }
    for(const row of initialRows)consider(...row);
    const heads=Object.keys(reverseNames.blocks).filter(c=>c!==first);
    const siblings=heads.filter(c=>withoutTone(phonetics(c))===headSound);
    for(const c of siblings){
      const rows=await reverseBucket(c,generation);if(generation!==reverseGeneration)return;
      for(const row of rows)consider(...row);
    }
    // If even the first character is mistyped, search other initials for a
    // one-character surname difference instead of returning unrelated cards.
    if(!near.length && q.length>=2 && q.length<=28){
      for(const c of heads){
        if(siblings.includes(c))continue;
        const rows=await reverseBucket(c,generation);if(generation!==reverseGeneration)return;
        for(const [name,id] of rows){
          const n=normalize(name);
          if(n.length===q.length && n.slice(1)===q.slice(1))near.push({name,id,rank:5.5,label:'近似姓名'});
        }
      }
    }
  }
  if(generation!==reverseGeneration)return;
  const ranked=same.length?same:near;
  ranked.sort((a,b)=>a.rank-b.rank || a.name.localeCompare(b.name,'zh-CN') || Number(discoveries.has(b.id))-Number(discoveries.has(a.id)) || a.id-b.id);
  const found=[],seen=new Set(),perName=new Map();
  for(const r of ranked){
    if(seen.has(r.id) || (!same.length && !discoveries.has(r.id) && (perName.get(r.name)||0)>=2))continue;
    seen.add(r.id);if(!discoveries.has(r.id))perName.set(r.name,(perName.get(r.name)||0)+1);found.push(r);
    if(found.length===40)break;
  }
  rules??=prepareMatchRules();
  const result=[];
  for(const r of found){
    const p=rules.overview(r.id);if(p.name!==r.name)continue;
    result.push({id:String(r.id),title:p.name,max:p.max,reverse:true,desc:(discoveries.has(r.id)?'推算已核对 · ':'')+r.label+' · '+p.role+' · '+ageText(p.age)+' · '+r.id+':'+p.age});
  }
  items=result;selected=result[0]??null;paintRows();
  $('reverseInfo').textContent=same.length?' 找到原名匹配。':
    result.length?' 索引内未命中原名，已按同音同调、近音和近似姓名排序。':' 当前索引未找到原名或足够接近的卡。';

}
function startReverse(){
  resetReverse();const q=$('query').value.normalize('NFKC').trim();if(!q)return;
  if(/^\d/.test(q)){lookupNumber(q);return;}
  if(!normalize(q))return;
  const generation=reverseGeneration;
  $('reverseInfo').textContent=' 正在检索原名和卡号…';
  reverseSearch(q,generation).catch(e=>{if(generation===reverseGeneration)$('reverseInfo').textContent=' 查找失败：'+e.message;});
}
// Test the game's permitted word orders before looking for a witness ID.
function poolFits(q,culture,[male,female,family]){
  const given=new Set([...male,...female].map(normalize)),last=family.map(normalize);
  const familyFirst=last.some(s=>q.startsWith(s)&&given.has(q.slice(s.length)));
  if(culture.startsWith('china')||culture==='korea'||culture==='vietnam')return familyFirst;
  if(culture==='early')return familyFirst||given.has(q);
  if(culture==='japan'&&familyFirst)return true;
  const endings=new Set(last);
  if(culture==='russian')for(const s of last)if(s.endsWith('夫'))endings.add(s.slice(0,-1)+'娃');
  if(culture==='west')for(const s of family){
    const tail=normalize(s.split('·').at(-1));for(const prefix of ['','宾特','本'])endings.add(prefix+tail);
  }
  for(const s of endings){
    if(!q.endsWith(s))continue;
    const head=q.slice(0,-s.length);
    if(given.has(head))return true;
    if(['europe','spanish','north'].includes(culture)){
      for(const first of given)if(head.startsWith(first)&&given.has(head.slice(first.length)))return true;
    }
  }
  return false;
}
function makeDirectPlan(q){
  const cultures=Object.entries(NAME_POOLS).filter(([c,p])=>poolFits(q,c,p)).map(([c])=>c);
  const years={chinaEarly:[-3199,500],chinaImperial:[500,1949],chinaModern:[1949,Infinity]};
  const bands=cultures.map(c=>years[c]||[-Infinity,Infinity]);
  const ranges=[];
  for(const [i,p] of BIRTH_PERIODS.entries()){
    if(!bands.some(([lo,hi])=>lo<p.epoch[1] && hi>p.epoch[0]))continue;
    const lo=i?BIRTH_PERIODS[i-1].last+1:1;
    const size=p.last-lo+1;
    ranges.push({lo,size,offset:Math.floor(size*0.53),done:0});
  }
  return {q,ranges,next:0,checked:0};
}
function showDirect(id,alreadyKnown){
  rules??=prepareMatchRules();
  const p=rules.overview(id), key=id+':'+p.age;
  if(!alreadyKnown)saveDiscovery(id);
  selected={id:String(id),title:p.name,max:p.max,reverse:true,desc:'原名匹配 · '+p.role+' · '+ageText(p.age)+' · '+key};
  items=[selected];paintRows();
  $('reverseInfo').textContent='找到原名匹配：'+p.name+'（'+key+'）。'+(alreadyKnown?'':'已用游戏规则读回核对。');
  directPlan=null;
}
function pauseDirect(){
  ++reverseGeneration;clearTimeout(reverseTimer);$('directName').disabled=false;
  $('directName').textContent='继续推算';$('stopDirect').hidden=true;
  $('reverseInfo').textContent='已核对 '+directPlan.checked.toLocaleString()+' 个编号，暂未命中。继续将从当前位置查起。';
}
async function startDirect(){
  const input=$('query').value.normalize('NFKC').trim(),q=normalize(input);if(!q)return;
  const previous=directPlan;
  resetReverse();
  if(/^\d/.test(input)){lookupNumber(input);return;}
  const generation=reverseGeneration;
  $('directName').disabled=true;
  try{
    const historical=people.find(([,n,en])=>normalize(n)===q||normalize(en)===q);
    if(historical){showDirect(historical[0],true);return;}
    const known=[11451419198,1635859085,4469487301];
    for(const id of known)if(normalize(rulesName(id))===q){showDirect(id,true);return;}
    directPlan=previous?.q===q?previous:makeDirectPlan(q);
    if(!directPlan.ranges.length){
      directPlan=null;
      await reverseSearch(q,generation);
      if(generation===reverseGeneration && selected)$('reverseInfo').textContent='未命中原名；起名词库没有这个组合。最接近的是「'+selected.title+'」，已为你选中。';
      return;
    }
    const plan=directPlan,stopAt=plan.checked+6000000;
    selected=null;items=[];paintRows();
    $('stopDirect').hidden=false;
    while(plan.ranges.length && plan.checked<stopAt){
      const end=performance.now()+15;
      do{
        const r=plan.ranges[plan.next], n=Math.min(1000,r.size-r.done,r.size-r.offset);
        for(let j=0;j<n;j++){
          const id=r.lo+r.offset+j, name=ordinaryName(id);
          if((name===q || normalize(name)===q) && !personIndex.has(String(id)) && !excludedReverseIds.has(id)){
            showDirect(id,false);return;
          }
        }
        plan.checked+=n;r.done+=n;r.offset=(r.offset+n)%r.size;
        if(r.done===r.size)plan.ranges.splice(plan.next,1);
        else plan.next++;
        if(plan.next>=plan.ranges.length)plan.next=0;
      }while(plan.ranges.length && plan.checked<stopAt && performance.now()<end);
      $('reverseInfo').textContent='正在按原名验证编号，已查 '+plan.checked.toLocaleString()+' 个…';
      await reverseYield();if(generation!==reverseGeneration)return;
    }
    if(plan.ranges.length){pauseDirect();return;}
    directPlan=null;await reverseSearch(q,generation);
  }catch(e){if(generation===reverseGeneration)$('reverseInfo').textContent='推算失败：'+e.message;}
  finally{
    if(generation===reverseGeneration){$('directName').disabled=false;$('stopDirect').hidden=true;}
  }
}
$('directName').onclick=startDirect;
$('stopDirect').onclick=()=>{if(directPlan)pauseDirect();};
