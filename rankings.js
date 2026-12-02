// Representative cards checked at these exact ages against the game's displayed rank.
(() => {
  const cards = [
    { axis: '名气', name: '耶稣', key: '46744181390:360' },
    { axis: '智力', name: '深风·蒙瓦', key: '9946564199:360' },
    { axis: '体质', name: '陆柔秋', key: '69962991405:287' },
    { axis: '幸福', name: '帕丽·驿道边', key: '55916839743:104' },
    { axis: '相貌', name: '赤火·萨希', key: '20981939726:360' },
    { axis: '运气', name: '阿卜杜勒·伊斯兰', key: '90181437056:360', rank: 2, score: 185,
      note: '运气第一尚未稳定复现，以下是已核实的第二名。' },
    { axis: '历史人物智力', name: '艾萨克·牛顿', key: '80110003081:360', rank: 31, score: 174,
      note: '在收录的历史人物中智力第一。' }
  ];
  const speech = [
    { axis: '口才', name: '雅瓦', key: '10036285359:16' },
    { axis: '说服力', name: '赤林·塔罗克', key: '11656813956:2' },
    { axis: '协商', name: '马妍', key: '19596340603:360' },
    { axis: '感染力', name: '腓力·尼科马库斯', key: '52282146780:2' },
    { axis: '幽默感', name: '娜芙蕾·芦苇塘', key: '17216653495:360' },
    { axis: '讲故事', name: '长石·兰达', key: '24532913670:360' },
    { axis: '口音模仿', name: '努尔·宾特·哈基姆', key: '62633989088:6' }
  ];
  const otherTalents = [
    { axis: '想象力', name: '萨贡·砖窑户', key: '17626039446:25' },
    { axis: '绘画', name: '浅雨·巴罗克', key: '18146016423:34' },
    { axis: '雕刻', name: '静鹭·爱雅', key: '11599708392:4' },
    { axis: '心算', name: '德瓦·奈尔', key: '55609236759:18' },
    { axis: '预判', name: '晚砂·阿达', key: '7473090991:54' },
    { axis: '耐心', name: '佩德罗·埃斯特班·蒙特罗', key: '97338436846:270' },
    { axis: '名字记忆', name: '旧火·伊森', key: '7802100490:322' },
    { axis: '胆量', name: '杜仪', key: '48638981498:44' },
    { axis: '好奇心', name: '胡丹柔', key: '87138412030:360' },
    { axis: '夜视', name: '朱素芝', key: '48343522991:0' }
  ];
  const selector = document.getElementById('rankAxis');
  const result = document.getElementById('rankResult');
  const byAxis = new Map();
  for (const [label, entries] of [['属性', cards], ['表达与沟通', speech], ['其他天赋', otherTalents]]) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const card of entries) {
      byAxis.set(card.axis, card);
      const option = new Option(card.axis, card.axis);
      option.dataset.key = card.key;
      group.append(option);
    }
    selector.append(group);
  }

  function showRanking() {
    result.replaceChildren();
    const card = byAxis.get(selector.value);
    if (!card) return;
    const row = document.createElement('article');
    const heading = document.createElement('strong');
    heading.textContent = card.name;
    const details = document.createElement('p');
    const months = Number(card.key.split(':')[1]);
    const score = cards.includes(card) ? ' · ' + (card.score ?? 189) + ' 分' : '';
    details.textContent = '全人类第 ' + (card.rank ?? 1) + ' 名' + score + ' · ' + ageText(months);
    if (card.note) {
      const note = document.createElement('p');
      note.textContent = card.note;
      row.append(note);
    }
    const key = document.createElement('input');
    key.readOnly = true;
    key.value = card.key;
    key.setAttribute('aria-label', '排行角色卡号');
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = '复制卡号';
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(card.key);
        copy.textContent = '已复制卡号';
      } catch {
        key.focus();
        key.select();
        copy.textContent = '卡号已选中，可手动复制';
      }
    };
    row.append(heading, details, key, copy);
    result.append(row);
  }
  selector.addEventListener('change', showRanking);
  showRanking();
})();
