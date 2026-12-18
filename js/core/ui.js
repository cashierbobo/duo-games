/* ui.js — 遊戲共用的介面零件：分割畫面、暫停鍵、雙方準備流程 */
(function(Duo){
  Duo.PAUSE='<button class="pause" data-a="pause" aria-label="暫停"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg></button>';

  /*
   * 產生分割畫面的 HTML。
   * half(p) 回傳玩家 p 那一半的內容（p=0 紅方，p=1 藍方）
   * mid 是中間那條的內容，cls 是中間那條額外的 class
   */
  Duo.split=function(half,mid='',cls=''){
    const halfHTML=p=>`<div class="half ${p?'b':'r'}" data-p="${p}"><div class="inner">${half(p)}</div></div>`;
    return `<div class="split">${halfHTML(1)}${halfHTML(0)}<div class="mid ${cls}">${mid}</div></div>`;
  };

  // 回傳 [紅方那一半, 藍方那一半] 的元素
  Duo.halves=function(el){
    const h=[...el.querySelectorAll('.half')];
    return[h.find(x=>x.dataset.p==='0'),h.find(x=>x.dataset.p==='1')];
  };

  // 點某一半（不是點到按鈕）時呼叫 fn(p)
  Duo.onHalf=function(H,fn){
    H.forEach((h,p)=>h.addEventListener('pointerdown',e=>{
      if(e.target.closest('button'))return;
      e.preventDefault();
      fn(p);
    }));
  };

  // 產生「改某一半裡某個元素文字」的函式：writer(H,'.msg')(0,'你好')
  Duo.writer=(H,sel)=>(p,v)=>{H[p].querySelector(sel).textContent=v};

  /*
   * 雙方都點一下才開始。回傳一個函式，玩家 p 點的時候呼叫它；
   * 兩邊都準備好就呼叫 go()。set(p,大字,小字) 用來改那一半的文字。
   */
  Duo.ready=function(H,set,go){
    const r=[false,false];
    const fn=p=>{
      if(r[p])return;
      r[p]=true;
      Duo.sfx.tap();
      set(p,'準備好了','等對方…');
      H[p].dataset.m='ok';
      if(r[0]&&r[1])go();
    };
    // 電腦那一方自動準備好
    [0,1].forEach(p=>{if(Duo.isAI(p))Duo.after(.4,()=>fn(p))});
    return fn;
  };

  // 標記電腦那一半（加上 class="cpu"，CSS 會讓人點不到它的按鈕）
  Duo.markCPU=H=>H.forEach((h,p)=>h.classList.toggle('cpu',Duo.isAI(p)));

  // 電腦按下某個按鈕時，讓那顆按鈕閃一下，大家看得到它按了什麼
  Duo.flash=b=>{if(!b)return;b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash')};
})(window.Duo=window.Duo||{});
