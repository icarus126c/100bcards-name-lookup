module.exports=function makeEngine(game){
  function part(start,end){
    const a=game.indexOf(start),b=game.indexOf(end,a+start.length);
    if(a<0||b<0)throw Error('Missing card rule: '+start);
    return game.slice(a,b);
  }
  // Keep the game's numerical and talent rules. Localized labels, wishes and
  // illustrations are not inputs to these calculations.
  const rules=part('const __u=i=>','const WISH_GROUPS=')
    .replace('registerLatinName(profileNameBase(profile,female,year,rng,id),profile.key)','profileNameBase(profile,female,year,rng,id)')
    .replace('for(const sp of Object.values(SPECIAL_PEOPLE))if(sp.latin)NAME_LATIN.set(sp.name,sp.latin);','')
    .replace('const wish=wishFor(identity,age,year,attributes);','')
    .replace('nation:originOf(identity)[0],era:eraFor(identity),','')
    .replace('wish:wish?.text,wishKind:wish?.kind,wishId:wish?.id??0,','');
  return 'function prepareMatchRules(){\n'+rules+'\n'+part('function lifespanSurvival(months){','function lifespanPlacement(months){')+
    `\nreturn {
      traits:ABILITIES.map(a=>a.name),
      needsNative(key){const id=Number(key.split(':')[0]);return !historicalById.has(id)&&giftTierOf(BigInt(id)-1n)>0;},
      ages(id){const identity=identityOf(id);return historicalAgeBoundaries(identity).filter(n=>n<=identity.maxAge);},
      overview(id){const identity=identityOf(id),age=Math.min(360,identity.maxAge),p=snapshot(identity,age);return {name:p.name,role:p.role,max:identity.maxAge,age};},
      card(key){const p=loadPerson(key);return {key:personKey(p),name:p.name,score:p.score,stats:p.attributes.map(a=>a.score),tags:p.tags.map(t=>[ABILITIES[t.i].name,RARITIES[t.tier].key])};}
    };}\n`;
};
