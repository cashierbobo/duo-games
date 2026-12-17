/*
 * loop.js — 遊戲迴圈與可以暫停的計時器
 *
 * 每一格畫面（約 1/60 秒）呼叫目前遊戲的 frame(dt)，dt 是距離上一格的秒數。
 * Duo.after(秒數, 函式) 像 setTimeout，但暫停時不會倒數，離開遊戲後也不會執行。
 */
(function(Duo){
  // rt = runtime，執行中的共用狀態
  const rt=Duo.rt={
    cur:null,      // 目前的遊戲物件（make() 的回傳值 + id、over）
    curId:'',      // 目前遊戲的 id，「再來一局」用
    paused:false,
    clock:0,       // 遊戲時間（秒），暫停時不會前進
    last:0,        // 上一格的時間戳
    timers:[]      // Duo.after 排的計時器
  };

  function tick(t){
    requestAnimationFrame(tick);
    const dt=rt.last?Math.min(.05,(t-rt.last)/1000):0;
    rt.last=t;
    if(!rt.cur||rt.paused)return;
    rt.clock+=dt;

    // 執行時間到了的計時器（照時間先後）
    if(rt.timers.some(x=>x.at<=rt.clock)){
      const due=rt.timers.filter(x=>x.at<=rt.clock).sort((a,b)=>a.at-b.at);
      rt.timers=rt.timers.filter(x=>x.at>rt.clock);
      due.forEach(x=>x.fn());
    }
    if(rt.cur&&rt.cur.frame)rt.cur.frame(dt);
  }
  requestAnimationFrame(tick);

  Duo.after=function(sec,fn){
    const g=rt.cur;
    rt.timers.push({at:rt.clock+sec,fn:()=>{if(rt.cur===g&&!g.over)fn()}});
  };
})(window.Duo=window.Duo||{});
