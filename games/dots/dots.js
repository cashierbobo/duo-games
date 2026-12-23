/* 點格棋：輪流畫一條線，圍成一格就得分還能再畫，格子多的人贏 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,tally2,isUndo,svgPt,finish,sfx}=Duo;
  const n=6,B=n-1;   // 6×6 個點，5×5 個格子
  /*
   * h：橫線，第 r 排第 c 條 → 索引 r*B+c（r 0～5，c 0～4）
   * v：直線，第 r 排第 c 條 → 索引 r*n+c（r 0～4，c 0～5）
   * box：格子，第 r 排第 c 格 → 索引 r*B+c
   * 值：-1 還沒畫／沒人圍，0 紅方，1 藍方
   */

  // 一條線的兩端座標 [x1,y1,x2,y2]
  const seg=(t,i)=>t==='h'?[i%B,Math.floor(i/B),i%B+1,Math.floor(i/B)]:[i%n,Math.floor(i/n),i%n,Math.floor(i/n)+1];
  // 一條線旁邊的格子（橫線：上下兩格；直線：左右兩格）
  const adj=(t,i)=>{
    if(t==='h'){const r=Math.floor(i/B),c=i%B;return[r>0?(r-1)*B+c:-1,r<B?r*B+c:-1].filter(k=>k>=0)}
    const r=Math.floor(i/n),c=i%n;return[c>0?r*B+c-1:-1,c<B?r*B+c:-1].filter(k=>k>=0);
  };
  // 盤面 s 裡，第 k 格已經畫了幾條邊
  const sides=(s,k)=>{const r=Math.floor(k/B),c=k%B;return(s.h[r*B+c]>=0)+(s.h[(r+1)*B+c]>=0)+(s.v[r*n+c]>=0)+(s.v[r*n+c+1]>=0)};
  // 還沒畫的線
  const freeLines=s=>[...s.h.map((o,i)=>o<0?['h',i]:0),...s.v.map((o,i)=>o<0?['v',i]:0)].filter(Boolean);

  /* ---------- 電腦 ---------- */
  // 畫了 L 之後，對手可以連續拿走幾格
  function giveaway(s,L){
    const t={h:s.h.slice(),v:s.v.slice(),box:s.box.slice()};
    t[L[0]][L[1]]=9;
    let got=0;
    for(;;){
      const cap=freeLines(t).find(M=>adj(...M).some(k=>t.box[k]<0&&sides(t,k)===3));
      if(!cap)break;
      t[cap[0]][cap[1]]=9;
      for(const k of adj(...cap))if(t.box[k]<0&&sides(t,k)===4){t.box[k]=9;got++}
    }
    return got;
  }
  /*
   * 策略：1. 能圍到格子就圍  2. 不畫格子的第三條邊（不送分）
   *       3. 真的只能送分時，挑送最少格子的那條
   */
  function aiLine(s){
    const lv=Duo.level(),free=freeLines(s);
    if(lv===0&&Math.random()<.3)return Duo.pick(free);
    const caps=free.filter(L=>adj(...L).some(k=>s.box[k]<0&&sides(s,k)===3));
    if(caps.length)return Duo.pick(caps);
    const safe=free.filter(L=>adj(...L).every(k=>s.box[k]>=0||sides(s,k)<2));
    if(safe.length)return Duo.pick(safe);
    const g=free.map(L=>({L,c:giveaway(s,L)}));
    const min=Math.min(...g.map(o=>o.c));
    return Duo.pick(g.filter(o=>o.c<=min+(lv===1?1:0))).L;
  }

  Duo.addGame({
    id:'dots',
    group:'turn',
    vsComputer:true,
    name:'點格棋',
    desc:'輪流畫一條線，圍成一格就得分還能再畫，格子多的人贏。',
    tag:'5×5 格・可以悔棋',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="5" y="5" width="46" height="46" rx="6" fill="#fffaf0" stroke="#1b1712" stroke-width="2.5"/><rect x="14" y="14" width="14" height="14" fill="#e5383b"/><path d="M14 14h14v14H14zM28 14h14M42 14v14" stroke="#1b1712" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M14 42h14" stroke="#1f6fe0" stroke-width="2.5" stroke-linecap="round"/><g fill="#1b1712"><circle cx="14" cy="14" r="2.6"/><circle cx="28" cy="14" r="2.6"/><circle cx="42" cy="14" r="2.6"/><circle cx="14" cy="28" r="2.6"/><circle cx="28" cy="28" r="2.6"/><circle cx="42" cy="28" r="2.6"/><circle cx="14" cy="42" r="2.6"/><circle cx="28" cy="42" r="2.6"/><circle cx="42" cy="42" r="2.6"/></g></svg>',

    make(el,g){
      let st={h:Array(n*B).fill(-1),v:Array(B*n).fill(-1),box:Array(B*B).fill(-1),turn:whoFirst('dots'),sc:[0,0],last:null};
      const hist=[],ai=Duo.aiTimer();

      let dd='';
      for(let r=0;r<n;r++)for(let c=0;c<n;c++)dd+=`<circle cx="${c}" cy="${r}" r=".085"/>`;
      const ui=shell(el,
        `<div class="sq"><svg class="dt" viewBox="-.5 -.5 ${B+1} ${B+1}" aria-label="點格棋盤"><rect class="paper" x="-.5" y="-.5" width="${B+1}" height="${B+1}" rx=".25"/><g class="bx"></g><g class="ls"></g><line class="hov" x1="-9" y1="-9" x2="-9" y2="-9"/><g class="dd">${dd}</g></svg></div>`,
        {undo:true,note:'圍成一格就得分，而且可以再畫一條',help:'滑鼠點兩點之間的線・U 悔棋'});
      const svg=el.querySelector('svg'),bx=el.querySelector('.bx'),ls=el.querySelector('.ls'),hov=el.querySelector('.hov');

      function setHov(L){
        const[a,b,c,d]=L?seg(L[0],L[1]):[-9,-9,-9,-9];
        hov.setAttribute('x1',a);hov.setAttribute('y1',b);hov.setAttribute('x2',c);hov.setAttribute('y2',d);
      }

      function render(){
        bx.innerHTML=st.box.map((o,k)=>o<0?'':`<rect x="${k%B+.1}" y="${Math.floor(k/B)+.1}" width=".8" height=".8" rx=".12" class="f${o}"/>`).join('');
        ls.innerHTML=['h','v'].map(t=>st[t].map((o,i)=>{
          const[a,b,c,d]=seg(t,i),isLast=st.last&&st.last[0]===t&&st.last[1]===i;
          return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${o<0?'e':o?'b':'r'}${isLast?' lt':''}"/>`;
        }).join('')).join('');
        setHov(null);
        ui.turn(st.turn,{act:'輪到你畫線',extra:tally2(st.sc[0],st.sc[1])});
        ui.undo.disabled=!hist.length||Duo.bothAI();
      }

      function maybeAI(){
        if(!g.over&&Duo.isAI(st.turn))ai.schedule(()=>take(aiLine(st),true));
      }

      // 找離手指最近、還沒畫的線（太遠就不算）
      function near(e){
        const p=svgPt(svg,e);
        if(!p)return null;
        let best=null,bd=.38;
        for(const t of['h','v'])st[t].forEach((o,i)=>{
          if(o>=0)return;
          const[a,b,c,d]=seg(t,i),mx=(a+c)/2,my=(b+d)/2;
          const dist=t==='h'?Math.hypot(Math.max(0,Math.abs(p.x-mx)-.4),p.y-my):Math.hypot(p.x-mx,Math.max(0,Math.abs(p.y-my)-.4));
          if(dist<bd){bd=dist;best=[t,i]}
        });
        return best;
      }

      // 畫一條線；byAI：電腦畫的
      function take(L,byAI){
        if(g.over||(Duo.isAI(st.turn)&&!byAI))return;
        hist.push(JSON.stringify(st));
        const[t,i]=L;
        st[t][i]=st.turn;st.last=L;
        let got=0;
        for(const k of adj(t,i))if(st.box[k]<0&&sides(st,k)===4){st.box[k]=st.turn;st.sc[st.turn]++;got++}
        if(got)sfx.point();          // 圍到格子：同一個人再畫
        else{sfx.tap();st.turn^=1}   // 沒圍到：換人
        if(st.sc[0]+st.sc[1]===B*B){
          render();
          const w=st.sc[0]>st.sc[1]?0:1;   // 25 格是奇數，不會平手
          ui.banner(winTxt(w,`獲勝 ${st.sc[w]} : ${st.sc[1-w]}`));
          finish(w,1.4);
          return;
        }
        render();maybeAI();
      }

      // 悔棋：跟電腦下的時候，會一路退回到輪到你的時候
      function undo(){
        if(!hist.length||g.over||Duo.bothAI())return;
        ai.cancel();
        st=JSON.parse(hist.pop());
        while(hist.length&&Duo.isAI(st.turn))st=JSON.parse(hist.pop());
        render();maybeAI();
      }

      svg.addEventListener('pointerdown',e=>{e.preventDefault();if(g.over||Duo.isAI(st.turn))return;const L=near(e);if(L)take(L)});
      svg.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!g.over&&!Duo.isAI(st.turn))setHov(near(e))});
      svg.addEventListener('pointerleave',()=>setHov(null));
      ui.undo.addEventListener('click',undo);
      render();maybeAI();

      return{key(c,e){if(isUndo(c,e)){undo();return true}}};
    }
  });
})(window.Duo);
