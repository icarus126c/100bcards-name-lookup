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
  const selector = document.getElementById('rankAxis');
  const result = document.getElementById('rankResult');
  for (const card of cards) selector.add(new Option(card.axis, card.axis));

  function showRanking() {
    result.replaceChildren();
    const card = cards.find(entry => entry.axis === selector.value);
    if (!card) return;
    const row = document.createElement('article');
    const heading = document.createElement('strong');
    heading.textContent = card.name;
    const details = document.createElement('p');
    const months = Number(card.key.split(':')[1]);
    details.textContent = '全人类第 ' + (card.rank ?? 1) + ' 名 · ' + (card.score ?? 189) + ' 分 · ' + ageText(months);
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
