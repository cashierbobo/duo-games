/*
 * board.js — 輪流下的遊戲共用：版面、「輪到誰」提示、悔棋鈕、先手輪替
 *
 * 用法：
 *   const ui = Duo.shell(el, '<div class="sq">…棋盤…</div>', {undo:true, note:'規則說明', help:'鍵盤說明'});
 *   ui.turn(0, {act:'輪到你下棋', extra:'・3 : 2'});   // 輪到紅方（兩條提示各寫各的，見下面）
 *   ui.banner('雙方同意和棋');                          // 上下兩條都寫一樣的字（結束時用）
 *   ui.undo.addEventListener('click', …)               // 有 undo:true 才會有悔棋鈕
 *
 * 手機直拿、兩人面對面時，上方那條是藍方看的、下方那條是紅方看的：
 * 輪到的人看到「輪到你下棋」，另一個人看到「請等待對方…」。
 * 電腦上或手機橫拿時只有下方一條提示，兩個人一起看，就寫「輪到 紅方」。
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

  // 手機轉向時（直拿 ↔ 橫拿），重畫目前這局的「輪到誰」提示
  let refreshTurn=null;
  {const mq=Duo.flipMQ,f=()=>refreshTurn&&refreshTurn();mq.addEventListener?mq.addEventListener('change',f):mq.addListener(f)}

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
    let last=null;
    /*
     * turn(p, opt)：輪到玩家 p
     *   opt.act   輪到的人看到的字（預設「輪到你了」）
     *   opt.extra 接在後面的字，例如比數；也可以是函式 q => 給玩家 q 看的字
     *   opt.small 第二行小字；也可以是函式 q => 給玩家 q 看的字（回傳空字串就不顯示）
     */
    function turn(p,opt={}){
      last=[p,opt];
      const pick=(v,q)=>typeof v==='function'?v(q):(v||'');
      const dot=`<i class="dot ${p?'b':'r'}"></i>`;
      const tail=q=>{const sm=pick(opt.small,q);return pick(opt.extra,q)+(sm?`<small>${sm}</small>`:'')};
      if(Duo.flipMQ.matches){
        const view=q=>dot+(q===p
          ?(Duo.isAI(q)?'電腦思考中…':(opt.act||'輪到你了'))
          :(Duo.isAI(p)?'請等待電腦…':'請等待對方…'))+tail(q);
        t.innerHTML=view(1);b.innerHTML=view(0);   // 上方給藍方、下方給紅方
      }else{
        const h=Duo.turnTxt(p)+tail(p);
        t.innerHTML=h;b.innerHTML=h;
      }
    }
    refreshTurn=()=>{if(last&&el.contains(t))turn(...last)};
    return{
      turn,
      banner:h=>{last=null;t.innerHTML=h;b.innerHTML=h},
      undo:el.querySelector('.undo')
    };
  };
})(window.Duo=window.Duo||{});
