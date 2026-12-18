/* 黑白棋：夾住對方的棋子就能翻成自己的顏色，最後顏色多的人贏 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,tally2,isUndo,finish,sfx,nm}=Duo;
  const N=8,DIRS=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];

  // 在第 i 格下 p 的話，會翻掉哪些格子（空陣列 = 不能下）
  function flips(b,i,p){
    if(b[i]>=0)return[];
    const r=Math.floor(i/N),c=i%N,out=[];
    for(const[dr,dc]of DIRS){
      const L=[];
      let y=r+dr,x=c+dc;
      while(y>=0&&y<N&&x>=0&&x<N&&b[y*N+x]===1-p){L.push(y*N+x);y+=dr;x+=dc}
      if(L.length&&y>=0&&y<N&&x>=0&&x<N&&b[y*N+x]===p)out.push(...L);
    }
    return out;
  }
  // p 所有可以下的格子
  const moves=(b,p)=>b.reduce((a,v,i)=>(flips(b,i,p).length&&a.push(i),a),[]);

  /* ---------- 電腦：負極大值搜尋 + α-β 剪枝 ---------- */
  // 位置分數：角落最好；角落旁邊的格子很危險（容易讓對方拿到角）
  const W=[
    100,-20,10, 5, 5,10,-20,100,
    -20,-50,-2,-2,-2,-2,-50,-20,
     10, -2, 5, 1, 1, 5, -2, 10,
      5, -2, 1, 0, 0, 1, -2,  5,
      5, -2, 1, 0, 0, 1, -2,  5,
     10, -2, 5, 1, 1, 5, -2, 10,
    -20,-50,-2,-2,-2,-2,-50,-20,
    100,-20,10, 5, 5,10,-20,100];
  function evaluate(b,p){
    let s=0;
    for(let i=0;i<64;i++)if(b[i]===p)s+=W[i];else if(b[i]===1-p)s-=W[i];
    return s+(moves(b,p).length-moves(b,1-p).length)*5;   // 能下的地方越多越好
  }
  function negamax(b,d,alpha,beta,p){
    const mv=moves(b,p);
    if(!mv.length){
      if(!moves(b,1-p).length){   // 兩邊都不能下：比棋子數
        let n=0;for(const v of b)n+=v===p?1:v===1-p?-1:0;
        return n*1000;
      }
      return -negamax(b,d,-beta,-alpha,1-p);   // 自己沒得下，換對方
    }
    if(d===0)return evaluate(b,p);
    let best=-Infinity;
    for(const i of mv.sort((a,c)=>W[c]-W[a])){
      const nb=b.slice();nb[i]=p;flips(b,i,p).forEach(j=>nb[j]=p);
      const v=-negamax(nb,d-1,-beta,-alpha,1-p);
      if(v>best)best=v;
      if(v>alpha)alpha=v;
      if(alpha>=beta)break;
    }
    return best;
  }
  function aiCell(b,p){
    const lv=Duo.level(),mv=moves(b,p);
    if(lv===0&&Math.random()<.35)return Duo.pick(mv);
    const depth=[1,3,4][lv];
    let best=-Infinity,pick=mv[0];
    for(const i of mv){
      const nb=b.slice();nb[i]=p;flips(b,i,p).forEach(j=>nb[j]=p);
      const v=-negamax(nb,depth-1,-Infinity,Infinity,1-p)+Math.random()*(lv===0?30:1);
      if(v>best){best=v;pick=i}
    }
    return pick;
  }

  Duo.addGame({
    id:'othello',
    group:'turn',
    vsComputer:true,
    name:'黑白棋',
    desc:'夾住對方的棋子就能翻成自己的顏色，最後顏色多的人贏。',
    tag:'8×8 棋盤・可以悔棋',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="5" y="5" width="46" height="46" rx="6" fill="#1f7a4d" stroke="#1b1712" stroke-width="2.5"/><path d="M28 6v44M6 28h44" stroke="#0d3320" stroke-width="2"/><circle cx="16.5" cy="16.5" r="8" fill="#e5383b"/><circle cx="39.5" cy="39.5" r="8" fill="#e5383b"/><circle cx="39.5" cy="16.5" r="8" fill="#1f6fe0"/><circle cx="16.5" cy="39.5" r="8" fill="#1f6fe0"/></svg>',

    make(el,g){
      const f=whoFirst('othello');
      let st={b:Array(64).fill(-1),turn:f,last:-1,note:''};
      let fl=[];        // 這一步剛翻過的格子（播翻面動畫）
      const hist=[],ai=Duo.aiTimer();
      // 開局：中間四顆，先手的棋子放在右上、左下
      st.b[27]=st.b[36]=1-f;st.b[28]=st.b[35]=f;

      const ui=shell(el,
        `<div class="sq"><div class="oth">${Array.from({length:64},(_,i)=>`<div class="oc" data-i="${i}"><i></i></div>`).join('')}</div></div>`,
        {undo:true,note:'下在有小圓點的格子，被夾住的棋子會翻成你的顏色',help:'U 悔棋'});
      const cells=[...el.querySelectorAll('.oc')];
      const cnt=p=>st.b.filter(v=>v===p).length;

      function render(){
        // 輪到電腦時不顯示可下位置的小圓點
        const mv=g.over||Duo.isAI(st.turn)?[]:moves(st.b,st.turn);
        cells.forEach((c,i)=>{
          const v=st.b[i];
          c.firstChild.className=v<0?(mv.includes(i)?'hint '+(st.turn?'b':'r'):''):(v?'b':'r')+(fl.includes(i)?' fl':'');
          c.classList.toggle('last',i===st.last);
        });
        ui.banner(turnTxt(st.turn,tally2(cnt(0),cnt(1)))+(st.note?`<small>${st.note}</small>`:''));
        ui.undo.disabled=!hist.length||Duo.bothAI();
      }

      function maybeAI(){
        if(!g.over&&Duo.isAI(st.turn))ai.schedule(()=>play(aiCell(st.b,st.turn),true));
      }

      // 在第 i 格下棋；byAI：電腦下的
      function play(i,byAI){
        if(g.over||(Duo.isAI(st.turn)&&!byAI))return;
        const F=flips(st.b,i,st.turn);
        if(!F.length)return;
        hist.push(JSON.stringify(st));
        const p=st.turn,o=1-p;
        st.b[i]=p;F.forEach(j=>st.b[j]=p);
        st.last=i;fl=F;st.note='';sfx.tap();
        if(moves(st.b,o).length)st.turn=o;                              // 換對方
        else if(moves(st.b,p).length)st.note=`${nm(o)} 沒地方下，跳過一次`; // 對方沒得下，自己再下
        else{                                                             // 兩邊都沒得下，數棋子
          const a=cnt(0),b=cnt(1);
          render();
          ui.banner(a===b?`平手 ${a} : ${b}`:winTxt(a>b?0:1,`獲勝 ${Math.max(a,b)} : ${Math.min(a,b)}`));
          finish(a===b?-1:a>b?0:1,1.6);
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
        fl=[];render();maybeAI();
      }

      el.querySelector('.oth').addEventListener('click',e=>{
        const c=e.target.closest('.oc');
        if(c)play(+c.dataset.i);
      });
      ui.undo.addEventListener('click',undo);
      render();maybeAI();

      return{key(c,e){if(isUndo(c,e)){undo();return true}}};
    }
  });
})(window.Duo);
