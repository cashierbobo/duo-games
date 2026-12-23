/* menu.js — 選單：依照註冊的遊戲產生卡片、名字與總比分、音效／全螢幕／歸零按鈕 */
(function(Duo){
  const $=Duo.$,S=Duo.state,menu=$('#menu');

  // 每個遊戲模組的 name、desc、tag、icon 會變成一張卡片
  // 有一方是電腦時，不支援電腦的遊戲（沒有 vsComputer）會變灰、不能按
  const card=g=>{
    const off=Duo.anyAI()&&!g.vsComputer;
    return `<button class="card" data-g="${g.id}"${off?' disabled':''}><span class="ico">${g.icon}</span><span class="txt"><b>${g.name}</b><span>${g.desc}</span><em>${off?'要兩個真人才能玩':g.tag}</em></span></button>`;
  };

  // 依照遊戲的 group 放進 index.html 裡對應的區塊（<section class="games" data-group="…">）
  // 沒寫 group 或找不到對應區塊的遊戲，放在第一個區塊
  function render(){
    const secs=[...document.querySelectorAll('.games[data-group]')];
    const groups=secs.map(s=>s.dataset.group);
    const groupOf=g=>groups.includes(g.group)?g.group:groups[0];
    secs.forEach(s=>{
      s.innerHTML=Duo.gameList.filter(g=>groupOf(g)===s.dataset.group).map(card).join('');
    });
  }

  // 把目前的名字、比分、音效設定顯示出來
  function paint(){
    $('#t0').textContent=S.tally[0];
    $('#t1').textContent=S.tally[1];
    [0,1].forEach(i=>{const n=$('#n'+i);if(document.activeElement!==n)n.value=S.names[i]});
    $('#snd').textContent='音效：'+(S.sound?'開':'關');
    $('#snd').setAttribute('aria-pressed',String(S.sound));
    // 玩家／電腦切換、難度
    menu.querySelectorAll('[data-ai]').forEach(b=>b.setAttribute('aria-pressed',String(Duo.isAI(+b.dataset.ai)===(b.dataset.v==='1'))));
    menu.querySelectorAll('[data-lv]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.lv===Duo.level())));
    $('#lvl').hidden=!Duo.anyAI();
    paintColors();
  }

  // 顏色：色塊裡的選色器、兩邊太像的警告、「恢復紅藍色」只在改過顏色時出現
  function paintColors(){
    [0,1].forEach(i=>{const c=$('#c'+i),v=Duo.pcol(i).base;if(c.value!==v)c.value=v});
    $('#warn').hidden=!Duo.colorsClose();
    $('#rcol').hidden=Duo.pcol(0).base===Duo.DEFAULT_COLORS[0]&&Duo.pcol(1).base===Duo.DEFAULT_COLORS[1];
  }
  [0,1].forEach(i=>{
    const c=$('#c'+i);
    // 一邊拖選色器，畫面一邊跟著變
    c.addEventListener('input',()=>{S.colors=S.colors||Duo.DEFAULT_COLORS.slice();S.colors[i]=c.value;Duo.applyColors();Duo.save();paintColors()});
  });
  $('#rcol').addEventListener('click',()=>{S.colors=Duo.DEFAULT_COLORS.slice();Duo.applyColors();Duo.save();paintColors()});

  // 切換某一方是玩家還是電腦
  menu.addEventListener('click',e=>{
    const a=e.target.closest('[data-ai]');
    if(a){S.ai[+a.dataset.ai]=a.dataset.v==='1';Duo.save();paint();render();return}
    const l=e.target.closest('[data-lv]');
    if(l){S.level=+l.dataset.lv;Duo.save();paint()}
  });

  // 點卡片開始遊戲
  menu.addEventListener('click',e=>{
    const b=e.target.closest('[data-g]');
    if(b)Duo.start(b.dataset.g);
  });

  // 改名字
  [0,1].forEach(i=>{
    const n=$('#n'+i);
    n.addEventListener('input',()=>{S.names[i]=n.value.trim()||(i?'藍方':'紅方');Duo.save()});
    n.addEventListener('blur',()=>{n.value=S.names[i]});
    n.addEventListener('keydown',e=>{if(e.key==='Enter')n.blur()});
  });

  // 音效開關
  $('#snd').addEventListener('click',()=>{S.sound=!S.sound;Duo.save();paint();Duo.sfx.point()});

  // 全螢幕（iPhone 不支援就藏起來）
  const fsb=$('#fs'),root=document.documentElement;
  if(!root.requestFullscreen)fsb.hidden=true;
  fsb.addEventListener('click',async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await root.requestFullscreen();
    }catch(e){fsb.textContent='這裡不能全螢幕'}
  });

  // 比分歸零：按兩次才算，避免手滑
  const rb=$('#reset');let rs=0;
  rb.addEventListener('click',()=>{
    if(!rs){
      rb.textContent='再按一次確認';
      rs=setTimeout(()=>{rs=0;rb.textContent='比分歸零'},2500);
      return;
    }
    clearTimeout(rs);rs=0;
    S.tally=[0,0];Duo.save();paint();
    rb.textContent='比分歸零';
  });

  Duo.menu={render,paint};
})(window.Duo);
