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
     *   opt.extra 接在後面的字，例如比數；也可以是函式 (q, me) => 給玩家 q 看的字
     *   opt.small 第二行小字；也可以是函式 (q, me) => 給玩家 q 看的字（回傳空字串就不顯示）
     *   me 是 true 代表這條提示只給玩家 q 一個人看（可以寫「你」），false 代表兩個人一起看
     */
    function turn(p,opt={}){
      last=[p,opt];
      const pick=(v,q,me)=>typeof v==='function'?v(q,me):(v||'');
      const dot=`<i class="dot ${p?'b':'r'}"></i>`;
      const tail=(q,me)=>{const sm=pick(opt.small,q,me);return pick(opt.extra,q,me)+(sm?`<small>${sm}</small>`:'')};
      if(Duo.flipMQ.matches){
        const view=q=>dot+(q===p
          ?(Duo.isAI(q)?'電腦思考中…':(opt.act||'輪到你了'))
          :(Duo.isAI(p)?'請等待電腦…':'請等待對方…'))+tail(q,true);
        t.innerHTML=view(1);b.innerHTML=view(0);   // 上方給藍方、下方給紅方
      }else{
        const h=Duo.turnTxt(p)+tail(p,false);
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

  /*
   * Duo.duelButtons(el, ui, g, opt)：提和（還有認輸）按鈕，暗棋和西洋棋共用
   * - 藍方的按鈕在棋盤上方那排（手機直拿時轉 180 度給對面）、紅方的在下方那排；悔棋鈕也搬到下方那排
   * - 一方按「提和」，另一方的按鈕變成「同意和棋」並倒數，時間內按下去就和棋；提和的人再按一次可以收回
   * - 「認輸」要按兩下（第一下變成「確定認輸？」）才算，免得手滑
   *   opt.canOffer()    現在能不能提和（預設隨時可以）     opt.lockedText  不能提和時按鈕上的字
   *   opt.offerSec      提和後對方有幾秒可以同意（預設 8）  opt.resign      要不要有「認輸」鈕
   *   opt.aiAccepts(p)  對手是電腦時，電腦 p 要不要同意和棋
   *   opt.onDraw()      雙方同意和棋時呼叫                   opt.onResign(p) 玩家 p 認輸時呼叫
   * 回傳 {frame, reset}：frame() 每格畫面呼叫一次（更新倒數）；reset() 悔棋時呼叫（取消提和）
   */
  Duo.duelButtons=function(el,ui,g,opt={}){
    const rt=Duo.rt,OFFER=opt.offerSec||8,can=opt.canOffer||(()=>true);
    const btn=(cls,p)=>`<button class="${cls}" data-p="${p}" type="button"${Duo.isAI(p)?' disabled':''}></button>`;
    const row=p=>`<div class="drawrow ${p?'top':'bot'}">${btn('drawbtn',p)}${opt.resign?btn('resbtn',p):''}</div>`;
    el.querySelector('.turn.top').insertAdjacentHTML('beforebegin',row(1));
    el.querySelector('.turn.bot').insertAdjacentHTML('afterend',row(0));
    if(ui.undo)el.querySelector('.drawrow.bot').appendChild(ui.undo);
    if(Duo.bothAI())el.querySelector('.tbase').classList.add('bothai');   // 電腦互打不需要這些按鈕
    const dB=[0,1].map(p=>el.querySelector(`.drawbtn[data-p="${p}"]`));
    const rB=[0,1].map(p=>el.querySelector(`.resbtn[data-p="${p}"]`));
    let offer=null,refuse=0;       // offer：{p 誰提的, until 到期時間}；refuse：「電腦不同意」顯示到什麼時候
    const sure=[0,0];              // 認輸按了第一下之後，到什麼時候前再按一下才算
    const ai=Duo.aiTimer();        // 電腦回應提和用的排程（跟下棋的分開，才不會互相取消）

    // 有變才改，不用每格畫面都重畫
    const set=(b,h,cls,off)=>{if(!b)return;if(b.dataset.h!==h){b.innerHTML=h;b.dataset.h=h}if(b.className!==cls)b.className=cls;if(b.disabled!==off)b.disabled=off};
    function paint(){
      const sec=offer?Math.max(1,Math.ceil(offer.until-rt.clock)):0,ok=can();
      [0,1].forEach(p=>{
        let t='提和',cls='drawbtn';
        if(offer&&offer.p===p){t=`等對方同意 ${sec}`;cls+=' wait'}
        else if(offer){t=`同意和棋 ${sec}`;cls+=' ask'}
        else if(refuse>rt.clock&&!Duo.isAI(p)){t='電腦不同意和棋';cls+=' wait'}
        else if(!ok)t=opt.lockedText||'還不能提和';
        set(dB[p],`<i class="dot ${p?'b':'r'}"></i>${t}`,cls,Duo.isAI(p)||(!ok&&!offer));
        const s=sure[p]>rt.clock;
        set(rB[p],s?'確定認輸？':'認輸',s?'resbtn ask':'resbtn',Duo.isAI(p));
      });
    }

    // byAI：電腦按的
    function draw(p,byAI){
      if(g.over||Duo.bothAI()||(Duo.isAI(p)&&!byAI))return;
      if(!offer&&!can())return;
      if(offer&&offer.p!==p){offer=null;Duo.sfx.point();if(opt.onDraw)opt.onDraw();return}   // 對方已經提和 → 同意
      if(offer){offer=null;paint();return}                                                   // 自己再按一次 → 收回
      offer={p,until:rt.clock+OFFER};Duo.sfx.tap();paint();
      if(Duo.isAI(1-p))ai.schedule(()=>{
        if(!offer||offer.p!==p||g.over)return;
        if(opt.aiAccepts&&opt.aiAccepts(1-p)){Duo.flash(dB[1-p]);draw(1-p,true)}
        else{offer=null;refuse=rt.clock+2;paint()}
      },1.2);
    }
    function resign(p){
      if(g.over||Duo.isAI(p))return;
      if(sure[p]>rt.clock){sure[p]=0;if(opt.onResign)opt.onResign(p);return}
      sure[p]=rt.clock+3;Duo.sfx.tap();paint();
    }
    dB.forEach((b,p)=>b.addEventListener('click',()=>draw(p)));
    rB.forEach((b,p)=>b&&b.addEventListener('click',()=>resign(p)));
    paint();
    return{
      frame(){if(offer&&rt.clock>=offer.until)offer=null;paint()},
      reset(){offer=null;ai.cancel();paint()}
    };
  };
})(window.Duo=window.Duo||{});
