const fs=require('node:fs');
const path=require('node:path');
const game=fs.readFileSync(process.argv[2]||'game-public.html','utf8');
function slice(start,end){
  const a=game.indexOf(start), b=game.indexOf(end,a+start.length);
  if(a<0||b<0) throw Error('Game source changed: '+start);
  return game.slice(a,b);
}
const table=slice('const HISTORICAL_ROWS_ALL = [','];for(const r of HISTORICAL_ROWS_ALL)').split(' = [')[1];
const raw=JSON.parse('['+table.trim().replace(/,$/,'')+']');
const retired=new Set(slice('const RETIRED_HISTORICAL_IDS = [','];').match(/\d+/g).map(Number));
for(const r of raw)r[0]=(Math.floor(r[0]/4294967296)^21)*4294967296+((r[0]^0x5a3c96e1)>>>0);
raw.push(JSON.parse(game.match(/HISTORICAL_ROWS\.push\((\[[^\n]+?\])\);/)[1]));
const people=raw.filter(r=>r[7]!==null&&!retired.has(r[0])).map(r=>[r[0],r[1],r[16],Math.min(1463,Math.max(0,r[7]-r[4]-1)),r[3]]);
const nameResolver=[
  slice('const tokens = value','const HISTORICAL_BONUS'),
  slice('const pick = (items','const RARITIES'),
  slice('const EPOCHS = [','const jobTable='),
  slice('const BIRTH_ANCHORS=[','// A post,'),
  'function ordinaryName(id){if(id===1635859085)return "埃伦·里福·马斯可";if(id===4469487301)return "唐纳多·约翰·特朗朴";',
  slice('  const rng=randomFor(id,0x243f6a88);','  const name=profileName(profile,female,birth,rng,id);'),
  'return profileNameBase(profile,female,birth,rng,id);}'
].join('\n');

// A shared card is a 25-character code sealed with the game's symmetric seal.
// The seal needs only the card's id and age, so a lookup hit can produce the
// same code the game's share button would issue. The few rule constants below
// feed the seal's key schedule; the values are re-read from each game release
// and the three recorded codes from the live game guard the copy.
const seal=slice('const giftSeal=(()=>{','})();')+'})();';
const total=Number(slice('const TOTAL = ','\n').match(/[\d_]+/)[0].replace(/_/g,''));
const [pxW,pxH]=game.match(/const PX_W=(\d+),PX_H=(\d+)/).slice(1);
const attributeCount=slice('const ATTRIBUTES=[',']').match(/'[^']*'|"[^"]*"/g).length;
const rarityCount=slice('const RARITIES = [','\n];').match(/\{key:/g).length;
// The code reserves 13 bits for the wish id, so 8192 stands in for the game's
// wish table; only encoding is used here, and it always writes wish 0.
const sealData='const PX_W='+pxW+',PX_H='+pxH+',TOTAL='+total+
  ',ATTRIBUTES={length:'+attributeCount+'},RARITIES={length:'+rarityCount+'},WISH_BY_ID={length:8192};\n'+seal;
const sealCheck=new Function(sealData+'\nreturn giftSeal;')();
for(const [id,age,code] of [
  [20890647841,0,'S6XFZ-EZRBR-UBCVY-NH6LJ-8JZEA'],
  [63308321176,428,'RH94L-UYE5X-45A8R-CMB3D-ZTM8F'],
  [41102248844,35,'VRH4A-F9TTP-GSP6K-ABVEM-96AKN']
]){
  if(sealCheck.encode(id,age,0)!==code)throw Error('Share seal changed: '+id+':'+age);
}
const round=sealCheck.decode(sealCheck.encode(94542063321,360,0));
if(!round||round.id!==94542063321||round.age!==360)throw Error('Share seal does not round-trip');

const engine=require('./build-match-engine.cjs')(game);
const index=require('./build-reverse-index.cjs')(nameResolver,game,people,retired);
const data=['const people='+JSON.stringify(people)+';',nameResolver,engine,
  'const reverseNames='+JSON.stringify(index)+';',
  'const excludedReverseIds=new Set('+JSON.stringify([...retired])+');',
  'const readingGroups='+fs.readFileSync(path.join(__dirname,'mandarin-readings.json'),'utf8')+';',
  sealData+'\n;'];
fs.writeFileSync(path.join(__dirname,'cards-data.js'),data.join('\n'));
