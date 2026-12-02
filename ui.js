const $=id=>document.getElementById(id);
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s·•・.\-]/g,'');
const ageText=n=>Math.floor(n/12)+' 岁'+(n%12?' '+n%12+' 个月':'');
const personIndex=new Map(people.map(row=>[String(row[0]),row]));
const rulesName=id=>personIndex.get(String(id))?.[1]??ordinaryName(id);
let rules,items=[],selected=null;

function lookupNumber(input){
  items=[];
  const match=/^(\d+)(?:\s*:\s*(\d+))?$/.exec(input),id=Number(match?.[1]);
  let message='请输入有效编号，或使用「编号:月龄」格式。';
  if(Number.isSafeInteger(id)&&id>=1&&id<=BIRTH_PERIODS.at(-1).last&&!excludedReverseIds.has(id)){
    rules??=prepareMatchRules();
    const p=rules.overview(id),age=match[2]===undefined?p.age:Number(match[2]);
    if(Number.isSafeInteger(age)&&age>=0&&age<=p.max){
      const desc=[age===p.age?p.role:'',ageText(age),id+':'+age].filter(Boolean).join(' · ');
      items.push({id,title:p.name,max:p.max,age,desc});
      message=match[2]===undefined?'已按角色编号找到，显示代表月龄。':'已找到这个月龄的卡。';
    }else message='该角色的月龄范围为 0 至 '+p.max+' 个月。';
  }
  paintRows();
  $('reverseInfo').textContent=message;
}
function paintRows(){
  const list=$('results');list.replaceChildren();
  for(const item of items){
    const row=document.createElement('article'),title=document.createElement('strong');
    title.textContent=item.title;row.append(title);
    const detail=document.createElement('p');detail.textContent=item.desc;row.append(detail);
    const age=item.age??Math.min(360,item.max),key=item.id+':'+age,actions=document.createElement('div');
    actions.className='actions';
    const copy=document.createElement('button');copy.textContent='复制卡号';copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(key);copy.textContent='已复制 '+key;}
      catch{const field=document.createElement('input');field.value=key;field.readOnly=true;field.setAttribute('aria-label','卡号');copy.replaceWith(field);field.focus();field.select();}
    };
    // The game seals a shared card from its id and age alone, so the share code
    // can be produced here without owning the card or opening the game.
    const share=document.createElement('button');share.textContent='生成分享码';share.onclick=async()=>{
      const code=giftSeal.encode(Number(item.id),age,0);
      let field=row.querySelector('.share-code');
      if(!field){field=document.createElement('input');field.className='share-code';field.readOnly=true;field.setAttribute('aria-label','分享码');row.append(field);}
      field.value=code;
      try{await navigator.clipboard.writeText(code);share.textContent='已复制分享码';}
      catch{share.textContent='请手动复制';field.focus();field.select();}
    };
    actions.append(copy,share);row.append(actions);list.append(row);
  }
}
$('search').onsubmit=e=>{e.preventDefault();startReverse();};
$('query').oninput=e=>{
  resetReverse();items=[];paintRows();if(!e.isComposing)queueReverse();
};
$('query').addEventListener('compositionend',()=>{resetReverse();queueReverse();});
