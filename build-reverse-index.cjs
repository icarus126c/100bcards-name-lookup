const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');

module.exports=function buildReverseIndex(resolver,game,historical,retired){
  const cache=path.join(__dirname,'reverse-index-cache.json');
  const fingerprint=createHash('sha256').update(resolver).update(game).update(fs.readFileSync(__filename)).digest('hex');
  if(fs.existsSync(cache)){
    const saved=JSON.parse(fs.readFileSync(cache,'utf8'));
    if(saved.fingerprint===fingerprint)return saved.index;
  }
  const [nameOf,periods]=Function(resolver+'\nreturn [ordinaryName,BIRTH_PERIODS]')();
  const excluded=new Set([...retired,...historical.map(r=>r[0])]);
  const records=new Map();
  function scan(start,count,allNames){
    for(let id=start;id<start+count;id++){
      const name=nameOf(id);
      if(!allNames && (name.length>4 || name.includes('·')))continue;
      if(excluded.has(id))continue;
      const ids=records.get(name);
      if(!ids)records.set(name,[id]);
      else if(ids.length===1 && ids[0]!==id)ids.push(id);
    }
  }
  // Sample all eras, then cover the much larger Chinese given-name pools.
  for(const [i,p] of periods.entries()){
    const begin=i?periods[i-1].last+1:1;
    for(let band=0;band<6;band++)scan(begin+Math.floor((p.last-begin)*band/6),5000,true);
  }
  for(const [year,n] of [[1,1200000],[1201,16000000],[1951,20000000]]){
    const i=periods.findIndex(p=>p.epoch[0]===year);
    scan(periods[i-1].last+1,n,false);
  }
  for(const id of [11451419198,1635859085,4469487301])scan(id,1,true);
  const buckets=new Map();
  for(const [name,ids] of records){
    const head=Array.from(name.normalize('NFKC').toLowerCase())[0];
    if(!buckets.has(head))buckets.set(head,[]);
    buckets.get(head).push(...ids);
  }
  const blocks={};
  for(const [head,ids] of buckets){
    ids.sort((a,b)=>a-b);
    const bytes=[];
    let previous=0;
    for(const id of ids){
      let delta=id-previous;
      while(delta>=128){bytes.push(128+delta%128);delta=Math.floor(delta/128);}
      bytes.push(delta);previous=id;
    }
    blocks[head]=Buffer.from(bytes).toString('base64');
  }
  const index={count:records.size,blocks};
  fs.writeFileSync(cache,JSON.stringify({fingerprint,index}));
  return index;
};
