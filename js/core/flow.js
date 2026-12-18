/*
 * flow.js — 遊戲流程：註冊遊戲、開始、暫停、結算、回選單、鍵盤分派
 *
 * 一個遊戲模組長這樣（見 README.md）：
 *   Duo.addGame({id, name, desc, tag, icon, make(el, g){ ...; return {frame, key, keyup, stop} }})
 */
(function(Duo){
  const rt=Duo.rt,$=Duo.$;
  const play=$('#play'),menu=$('#menu'),root=document.documentElement;

  /* ---------- 遊戲註冊 ---------- */
  Duo.games={};      // id → 遊戲定義
  Duo.gameList=[];   // 照註冊順序，選單用

  Duo.addGame=function(def){
    Duo.games[def.id]=def;
    Duo.gameList.push(def);
  };

  /* ---------- 開始／結束 ---------- */
  function end(){
    if(rt.cur&&rt.cur.stop)rt.cur.stop();
    rt.cur=null;rt.timers=[];rt.paused=false;
    play.innerHTML='';
  }

  Duo.start=function(id){
    const def=Duo.games[id];
    if(!def||(Duo.anyAI()&&!def.vsComputer))return;   // 這個遊戲不能跟電腦玩
    end();
    rt.curId=id;
    menu.hidden=true;play.hidden=false;
    root.classList.add('playing');
    rt.clock=0;rt.last=0;
    const g={id,over:false};
    rt.cur=g;                                  // 先設定，make() 裡就能用 Duo.after
    Object.assign(g,def.make(play,g));
  };

  Duo.toMenu=function(){
    end();
    play.hidden=true;menu.hidden=false;
    root.classList.remove('playing');
    Duo.menu.render();
    Duo.menu.paint();
  };

  /* ---------- 結算 ---------- */
  // p = 贏家（0 紅方、1 藍方、-1 平手），delay 秒後顯示結算畫面
  Duo.finish=function(p,delay=.7){
    const g=rt.cur;
    if(!g||g.over)return;
    g.over=true;
    if(p>=0){Duo.state.tally[p]++;Duo.save()}
    Duo.sfx.win();Duo.vib([60,40,90]);
    setTimeout(()=>{if(rt.cur===g)showResult(p)},delay*1000);
  };

  function showResult(p){
    const nm=Duo.nm,S=Duo.state;
    // 每一半看到的字：真人看到「你贏了／再接再厲」，電腦那一半顯示「電腦獲勝／電腦輸了」
    const line=q=>p<0?['平手！','不分勝負']
      :Duo.isAI(q)?(q===p?['電腦獲勝',nm(q)]:['電腦輸了',nm(p)+' 獲勝'])
      :q===p?['你贏了！',nm(q)+' 獲勝']:['再接再厲',nm(p)+' 獲勝'];
    const o=document.createElement('div');
    o.className='result lock';
    o.innerHTML=Duo.split(
      q=>{const[a,b]=line(q);return `<b class="big">${a}</b><span class="sub">${b}</span>`},
      `<button class="gb pri" data-a="again">再來一局</button><button class="gb" data-a="menu">回選單</button><small>總比分 ${nm(0)} ${S.tally[0]} : ${S.tally[1]} ${nm(1)}</small>`
    );
    play.appendChild(o);
    Duo.halves(o).forEach((h,q)=>h.classList.add(p<0?'draw':q===p?'won':'lost'));
    // 0.9 秒後按鈕才能按，避免狂點的人不小心按到
    setTimeout(()=>o.classList.remove('lock'),900);
  }

  /* ---------- 暫停 ---------- */
  function pause(){
    if(!rt.cur||rt.paused||rt.cur.over)return;
    rt.paused=true;
    const o=document.createElement('div');
    o.className='modal';
    o.innerHTML='<div class="box" role="dialog" aria-label="暫停"><h2>暫停</h2><button class="gb pri" data-a="resume">繼續</button><button class="gb" data-a="again">重新開始</button><button class="gb" data-a="menu">回選單</button></div>';
    play.appendChild(o);
    o.querySelector('button').focus();
  }
  function resume(){
    rt.paused=false;rt.last=0;
    const m=play.querySelector('.modal');
    if(m)m.remove();
  }
  Duo.pause=pause;Duo.resume=resume;

  /* ---------- 事件 ---------- */
  // 遊戲畫面裡所有 data-a 按鈕：暫停、繼續、再來一局、回選單
  play.addEventListener('click',e=>{
    const b=e.target.closest('[data-a]');
    if(!b)return;
    const a=b.dataset.a;
    if(a==='pause')pause();
    else if(a==='resume')resume();
    else if(a==='again')Duo.start(rt.curId);
    else if(a==='menu')Duo.toMenu();
  });
  play.addEventListener('contextmenu',e=>e.preventDefault());   // 長按不跳選單

  // 鍵盤：Esc 暫停，其他鍵交給目前遊戲的 key(code, e)，回傳 true 代表有用到
  addEventListener('keydown',e=>{
    if(play.hidden||!rt.cur)return;
    if(e.code==='Escape'){rt.paused?resume():pause();return}
    if(rt.cur.over){
      if((e.code==='Enter'||e.code==='Space')&&play.querySelector('.result:not(.lock)')){e.preventDefault();Duo.start(rt.curId)}
      return;
    }
    if(rt.paused)return;
    if(rt.cur.key&&rt.cur.key(e.code,e))e.preventDefault();
  });
  addEventListener('keyup',e=>{if(rt.cur&&rt.cur.keyup)rt.cur.keyup(e.code)});

  // 切到別的 App 或分頁時自動暫停
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
})(window.Duo=window.Duo||{});
