/*
 * board.js — 輪流下的遊戲共用：版面、「輪到誰」提示、悔棋鈕、先手輪替
 *
 * 用法：
 *   const ui = Duo.shell(el, '<div class="sq">…棋盤…</div>', {undo:true, note:'規則說明', help:'鍵盤說明'});
 *   ui.banner(Duo.turnTxt(0));          // 上下兩條提示都改成「輪到 紅方」
 *   ui.undo.addEventListener('click', …) // 有 undo:true 才會有悔棋鈕
 */
(function(Duo){
  // 每個遊戲各自記錄下一局誰先（每局輪流）
  const firsts={};
  Duo.whoFirst=id=>{const f=firsts[id]|0;firsts[id]=f^1;return f};

  // 提示文字（HTML）
  Duo.turnTxt=(p,extra='')=>`<i class="dot ${p?'b':'r'}"></i>輪到 ${Duo.nm(p)}${extra}`;
  Duo.winTxt=(p,text)=>`<i class="dot ${p?'b':'r'}"></i>${Duo.nm(p)} ${text}`;
  Duo.tally2=(a,b)=>` ・ <b class="cr">${a}</b> : <b class="cb">${b}</b>`;   // 紅藍兩色的比數

  // U 鍵或 Ctrl+Z／⌘Z 悔棋
  Duo.isUndo=(code,e)=>code==='KeyU'||(code==='KeyZ'&&(e.ctrlKey||e.metaKey));

  // 把滑鼠／手指的螢幕位置換成 SVG 裡的座標
  Duo.svgPt=(svg,e)=>{
    const m=svg.getScreenCTM();
    if(!m)return null;
    const q=svg.createSVGPoint();
    q.x=e.clientX;q.y=e.clientY;
    return q.matrixTransform(m.inverse());
  };

  // 產生版面：上方提示（手機直拿時轉 180 度給對面看）、棋盤、下方提示、說明、暫停鍵、悔棋鈕
  Duo.shell=function(el,body,o={}){
    el.innerHTML=
      `<div class="tbase">`+
        `<div class="turn top"></div>${body}<div class="turn bot"></div>`+
        (o.note?`<p class="tb-note">${o.note}</p>`:'')+
        (o.help?`<p class="kbd tb-help">${o.help}</p>`:'')+
      `</div>`+
      Duo.PAUSE.replace('class="pause"','class="pause corner"')+
      (o.undo?'<button class="undo" type="button">悔棋</button>':'');
    const t=el.querySelector('.turn.top'),b=el.querySelector('.turn.bot');
    return{
      banner:h=>{t.innerHTML=h;b.innerHTML=h},
      undo:el.querySelector('.undo')
    };
  };
})(window.Duo=window.Duo||{});
