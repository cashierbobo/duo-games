/*
 * 暗棋（台灣常見規則）
 * - 32 顆棋子蓋著打亂放在 4×8 棋盤。第一個翻棋的人，翻到什麼顏色就執那個顏色。
 * - 每回合可以：翻一顆蓋著的棋、把自己的棋往上下左右走一格、或吃掉相鄰的對方棋子。
 * - 大小：帥／將 > 仕／士 > 相／象 > 俥／車 > 傌／馬 > 炮／包 > 兵／卒，大的（或一樣大）可以吃小的；
 *   例外：兵能吃帥，帥不能吃兵。
 * - 炮不能直接吃相鄰的棋，要沿直線隔著剛好一顆棋（翻開或蓋著都算）才能吃，距離不限。
 * - 吃光對方的棋、或對方沒棋可走就贏；連續 20 步（兩人合計）沒有翻棋或吃子算和棋。
 * - 任一方的棋子少於 8 顆後才能提和：一方按「提和」後，另一方在 8 秒內也按「同意和棋」，就是雙方同意和棋。
 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,isUndo,finish,sfx,nm,shuffle}=Duo;
  const rt=Duo.rt;
  const NAME={K:['帥','將'],A:['仕','士'],E:['相','象'],R:['俥','車'],H:['傌','馬'],C:['炮','包'],P:['兵','卒']};   // [紅, 黑]
  const RANK={K:7,A:6,E:5,R:4,H:3,C:2,P:1};
  const COUNT=[['K',1],['A',2],['E',2],['R',2],['H',2],['C',2],['P',5]];
  const DRAW=20;   // 連續幾步沒有翻棋或吃子就和棋（兩個人的步數合計，想改長短改這裡）
  const OFFER=8;   // 一方提和後，另一方要在幾秒內同意
  const DRAW_AT=8; // 任一方剩下的棋子（含還蓋著的）少於幾顆，才能提和

  // 格子編號 i = l*4 + s：l 是長邊方向 0～7，s 是短邊方向 0～3
  const Lx=i=>Math.floor(i/4),Sx=i=>i%4;
  const neighbors=i=>{const o=[];if(Lx(i)>0)o.push(i-4);if(Lx(i)<7)o.push(i+4);if(Sx(i)>0)o.push(i-1);if(Sx(i)<3)o.push(i+1);return o};
  const canEat=(a,d)=>a.k==='P'&&d.k==='K'?true:a.k==='K'&&d.k==='P'?false:RANK[a.k]>=RANK[d.k];

  // 盤面 b 上，第 i 格的棋可以走到／吃到哪些格子
  function targetsOn(b,i){
    const a=b[i],out=[];
    for(const j of neighbors(i)){
      const d=b[j];
      if(!d)out.push(j);                                                  // 走到空格
      else if(a.k!=='C'&&d.up&&d.c!==a.c&&canEat(a,d))out.push(j);       // 吃相鄰的棋
    }
    if(a.k==='C'){                                                        // 炮：隔一顆吃
      for(const[dl,ds]of[[1,0],[-1,0],[0,1],[0,-1]]){
        let l=Lx(i)+dl,s=Sx(i)+ds,screen=false;
        while(l>=0&&l<8&&s>=0&&s<4){
          const d=b[l*4+s];
          if(d){
            if(!screen)screen=true;
            else{if(d.up&&d.c!==a.c)out.push(l*4+s);break}
          }
          l+=dl;s+=ds;
        }
      }
    }
    return out;
  }

  /* ---------- 電腦：每個動作打分數，挑最高分 ---------- */
  const VAL={K:50,A:25,E:12,R:8,H:5,C:15,P:3};   // 棋子價值（炮在暗棋裡很強）
  // 盤面 b 上，顏色 c 的棋子有多少價值正被對方威脅（下一步可能被吃）
  function threatened(b,c){
    const hit=new Set();
    b.forEach((x,i)=>{if(x&&x.up&&x.c===1-c)for(const j of targetsOn(b,i))if(b[j]&&b[j].c===c)hit.add(j)});
    let s=0;hit.forEach(j=>s+=VAL[b[j].k]);
    return s;
  }
  // 追擊：顏色 c 的每顆棋，離「它吃得掉的最近敵人」多遠（越近分數越高）
  function chase(b,c){
    let s=0;
    b.forEach((x,i)=>{
      if(!x||!x.up||x.c!==c||x.k==='C')return;
      let best=99;
      b.forEach((y,j)=>{if(y&&y.up&&y.c!==c&&canEat(x,y))best=Math.min(best,Math.abs(Lx(i)-Lx(j))+Math.abs(Sx(i)-Sx(j)))});
      if(best<99)s-=best;
    });
    return s;
  }
  /*
   * 分數 = 吃到的棋子價值 − 走完後自己被威脅的價值 + 走完後能威脅對方的價值（小一點）+ 追擊
   * 所以電腦會：吃對方的棋、把被威脅的棋逃開、不送死、去追可以吃的棋。
   * 翻棋的結果不知道，給一個固定的小分數。剛走過來又走回去的扣分，避免來回空轉。
   */
  const lastMove=[null,null];

  /*
   * 殘局（棋子全部翻開後）：往後多看幾步（負極大值搜尋 + α-β 剪枝），
   * 才會「包圍」對方的棋，不然一顆棋逃來逃去就會拖成和棋。
   */
  const movesOf=(b,c)=>{const out=[];b.forEach((x,i)=>{if(x&&x.up&&x.c===c)for(const j of targetsOn(b,i))out.push([i,j])});return out};
  const material=(b,c)=>{let s=0;for(const x of b)if(x)s+=x.c===c?VAL[x.k]:-VAL[x.k];return s};
  // c 準備要走：棋子價值差 + 這一步能吃到的 + 追擊
  const leaf=(b,c)=>material(b,c)+threatened(b,1-c)*.5+(chase(b,c)-chase(b,1-c))*.3;
  function search(b,d,c,alpha,beta){
    if(!b.some(x=>x&&x.c===c))return-1000-d;        // c 的棋被吃光了
    const mv=movesOf(b,c);
    if(!mv.length)return-1000-d;                     // c 沒棋可走
    if(d===0)return leaf(b,c);
    mv.sort((u,w)=>(b[w[1]]?VAL[b[w[1]].k]:0)-(b[u[1]]?VAL[b[u[1]].k]:0));   // 先試吃子
    let best=-Infinity;
    for(const[i,j]of mv){
      const nb=b.slice();nb[j]=nb[i];nb[i]=null;
      const v=-search(nb,d-1,1-c,-beta,-alpha);
      if(v>best)best=v;
      if(v>alpha)alpha=v;
      if(alpha>=beta)break;
    }
    return best;
  }
  function endgame(b,c,p,lv){
    let best=-Infinity,pick=null;
    for(const[i,j]of movesOf(b,c)){
      const nb=b.slice();nb[j]=nb[i];nb[i]=null;
      const back=lastMove[p]&&lastMove[p][0]===j&&lastMove[p][1]===i?.8:0;
      const v=-search(nb,lv+1,1-c,-Infinity,Infinity)-back+Math.random()*.3;
      if(v>best){best=v;pick={flip:-1,from:i,to:j}}
    }
    return pick;
  }

  function aiAction(st,p){
    const lv=Duo.level(),c=st.col[p],b=st.b;
    const downs=b.map((x,i)=>x&&!x.up?i:-1).filter(i=>i>=0);
    if(c<0)return{flip:Duo.pick(downs)};             // 還沒決定顏色：只能翻
    if(!downs.length&&lv>0){                          // 普通、困難：殘局多看幾步
      const a=endgame(b,c,p,lv);
      lastMove[p]=[a.from,a.to];
      return a;
    }
    const acts=[],base=threatened(b,c),ch=chase(b,c)*.3;
    downs.forEach(i=>acts.push({a:{flip:i},s:1.2-base*.9+ch}));
    b.forEach((x,i)=>{
      if(!x||!x.up||x.c!==c)return;
      for(const j of targetsOn(b,i)){
        const nb=b.slice(),d=nb[j];
        nb[j]=x;nb[i]=null;
        const back=lastMove[p]&&lastMove[p][0]===j&&lastMove[p][1]===i?.8:0;
        acts.push({a:{flip:-1,from:i,to:j},s:(d?VAL[d.k]*1.1:0)-threatened(nb,c)*.9+threatened(nb,1-c)*.25+chase(nb,c)*.3-back});
      }
    });
    let a;
    if(lv===0&&Math.random()<.4)a=Duo.pick(acts).a;
    else{
      const noise=[3,1.5,.4][lv];
      acts.forEach(o=>o.s+=Math.random()*noise);
      acts.sort((x,y)=>y.s-x.s);
      a=acts[0].a;
    }
    lastMove[p]=a.flip>=0?null:[a.from,a.to];
    return a;
  }

  Duo.addGame({
    id:'banqi',
    group:'turn',
    vsComputer:true,
    name:'暗棋',
    desc:'翻棋、移動、吃子，大吃小、兵能吃帥，吃光對方就贏。',
    tag:'台灣常見規則・可以悔棋',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="31" r="21" fill="#7a5326"/><circle cx="28" cy="27" r="21" fill="#f1cf91" stroke="#1b1712" stroke-width="2.5"/><circle cx="28" cy="27" r="15" fill="none" stroke="#c8102e" stroke-width="2"/><text x="28" y="35" text-anchor="middle" font-size="21" font-weight="900" fill="#c8102e" font-family="Noto Serif TC,Songti TC,PMingLiU,serif">帥</text></svg>',

    make(el,g){
      const pieces=[];
      for(const c of[0,1])for(const[k,q]of COUNT)for(let j=0;j<q;j++)pieces.push({c,k,up:false});   // c：0 紅棋、1 黑棋
      /*
       * b：32 格，每格是 null 或 {c 顏色, k 種類, up 是否翻開}
       * col[p]：玩家 p 執哪個顏色（-1 還沒決定）
       * idle：連續幾步沒有翻棋或吃子
       */
      let st={b:shuffle(pieces),turn:whoFirst('banqi'),col:[-1,-1],idle:0,last:-1,note:''};
      let sel=-1;   // 目前選中的棋（不存進悔棋紀錄）
      const hist=[],ai=Duo.aiTimer();

      // 手機直拿時棋盤是直的 4×8，橫拿時是橫的 8×4（CSS 用 --l、--s 排位置）
      const ui=shell(el,
        `<div class="bqw"><div class="bq">${Array.from({length:32},(_,i)=>`<div data-i="${i}" style="--l:${Lx(i)+1};--s:${Sx(i)+1}"></div>`).join('')}</div></div>`,
        {undo:true,note:'帥＞仕＞相＞俥＞傌＞炮＞兵・兵能吃帥、帥不能吃兵・炮要隔一顆棋才能吃',help:'點蓋著的棋翻開；點自己的棋，再點目標移動或吃子・U 悔棋'});
      const cells=[...el.querySelectorAll('.bq>div')];

      const owner=x=>st.col[0]===x.c?0:st.col[1]===x.c?1:-1;
      const left=c=>st.b.filter(x=>x&&x.c===c).length;
      const targets=i=>targetsOn(st.b,i);
      // 玩家 p 還有沒有可以做的事
      const canAct=p=>st.b.some(x=>x&&!x.up)||st.b.some((x,i)=>x&&x.up&&owner(x)===p&&targets(i).length);

      function render(){
        const tg=sel>=0?targets(sel):[];
        cells.forEach((c,i)=>{
          const x=st.b[i];
          c.className=[i===sel?'sel':'',tg.includes(i)?(x?'tg cap':'tg'):'',i===st.last?'last':''].join(' ');
          // 屬於上方玩家（o1）的棋子，手機直拿時字會轉 180 度
          c.innerHTML=x?(x.up?`<b class="pc ${x.c?'blk':'red'} o${owner(x)}"><span>${NAME[x.k][x.c]}</span></b>`:'<b class="pc down"></b>'):'';
        });
        const p=st.turn;
        // 小字：剛吃子／翻到顏色的提示；沒有的話，顯示離和棋還剩幾步
        const small=st.note||(st.idle>0?`再 ${DRAW-st.idle} 步沒有翻棋或吃子就和棋`:'');
        // 每個人看到的是「自己」執什麼顏色、剩幾顆
        const mine=q=>st.col[q]<0?(q===p?'・翻一顆決定顏色':''):`・執${st.col[q]?'黑':'紅'}（剩 ${left(st.col[q])} 顆）`;
        ui.turn(p,{act:'輪到你了',extra:mine,small});
        ui.undo.disabled=!hist.length||Duo.bothAI();
      }

      function maybeAI(){
        if(g.over||!Duo.isAI(st.turn))return;
        ai.schedule(()=>{
          const a=aiAction(st,st.turn);
          if(a.flip>=0){act(a);return}
          // 先「選起來」給大家看一下，再走
          sel=a.from;render();
          ai.schedule(()=>act(a),.35);
        });
      }

      // a = {flip:格子} 或 {flip:-1, from, to}
      function act(a){
        hist.push(JSON.stringify(st));
        const p=st.turn,o=1-p;
        st.note='';
        if(a.flip>=0){
          const x=st.b[a.flip];
          x.up=true;st.last=a.flip;st.idle=0;sfx.tap();
          if(st.col[p]<0){st.col[p]=x.c;st.col[o]=1-x.c;st.note=`${nm(p)} 翻到${x.c?'黑':'紅'}棋，就執${x.c?'黑':'紅'}`}
        }else{
          const x=st.b[a.from],d=st.b[a.to];
          st.b[a.to]=x;st.b[a.from]=null;st.last=a.to;
          if(d){st.idle=0;st.note=`${NAME[x.k][x.c]} 吃掉 ${NAME[d.k][d.c]}`;sfx.hit()}
          else{st.idle++;sfx.tap()}
        }
        sel=-1;
        if(st.col[o]>=0&&!left(st.col[o])){render();ui.banner(winTxt(p,'吃光對方的棋！'));finish(p,1.4);return}
        if(!canAct(o)){render();ui.banner(winTxt(p,'獲勝，對方沒棋可走'));finish(p,1.4);return}
        if(st.idle>=DRAW){render();ui.banner(`連續 ${DRAW} 步沒有吃子或翻棋，和棋`);finish(-1,1.2);return}
        st.turn=o;render();maybeAI();
      }

      el.querySelector('.bq').addEventListener('click',e=>{
        const c=e.target.closest('[data-i]');
        if(!c||g.over||Duo.isAI(st.turn))return;
        const i=+c.dataset.i,x=st.b[i];
        if(sel>=0&&targets(sel).includes(i)){act({flip:-1,from:sel,to:i});return}   // 走或吃
        if(x&&!x.up){act({flip:i});return}                                          // 翻棋
        if(x&&x.up&&owner(x)===st.turn){sel=sel===i?-1:i;sfx.tap();render();return} // 選自己的棋
        if(sel>=0){sel=-1;render()}                                                 // 點別處取消選取
      });

      /* ---------- 提和 ----------
       * 紅方的「提和」在下方、藍方的在上方（手機直拿時轉 180 度給對面的人）。
       * 一方按了之後，另一方的按鈕變成「同意和棋」並倒數 OFFER 秒，時間內按下去就和棋。
       * 提和的人再按一次可以收回。跟電腦下時，電腦沒有領先就會同意。
       */
      let offer=null,refuse=0;       // offer：{p 誰提的, until 到期時間}；refuse：「電腦不同意」顯示到什麼時候
      const ai2=Duo.aiTimer();       // 電腦回應提和用的排程（跟下棋的分開，才不會互相取消）
      const btnHTML=p=>`<button class="drawbtn" data-p="${p}" type="button"${Duo.isAI(p)?' disabled':''}></button>`;
      el.querySelector('.turn.top').insertAdjacentHTML('beforebegin',`<div class="drawrow top">${btnHTML(1)}</div>`);
      el.querySelector('.turn.bot').insertAdjacentHTML('afterend',`<div class="drawrow bot">${btnHTML(0)}</div>`);
      el.querySelector('.drawrow.bot').appendChild(ui.undo);   // 悔棋鈕也放進下方這一排
      if(Duo.bothAI())el.querySelector('.tbase').classList.add('bothai');   // 電腦互打不需要提和
      const dbtn=[0,1].map(p=>el.querySelector(`.drawbtn[data-p="${p}"]`));

      // 現在可以提和嗎：紅棋或黑棋其中一種剩不到 DRAW_AT 顆
      const canOffer=()=>Math.min(left(0),left(1))<DRAW_AT;

      function paintDraw(){
        const sec=offer?Math.max(1,Math.ceil(offer.until-rt.clock)):0,can=canOffer();
        dbtn.forEach((b,p)=>{
          let t='提和',cls='drawbtn';
          if(offer&&offer.p===p){t=`等對方同意 ${sec}`;cls+=' wait'}
          else if(offer){t=`同意和棋 ${sec}`;cls+=' ask'}
          else if(refuse>rt.clock&&!Duo.isAI(p)){t='電腦不同意和棋';cls+=' wait'}
          else if(!can)t=`少於 ${DRAW_AT} 顆可提和`;
          const h=`<i class="dot ${p?'b':'r'}"></i>${t}`;
          if(b.dataset.h!==h){b.innerHTML=h;b.dataset.h=h}    // 有變才改，不用每格畫面都重畫
          if(b.className!==cls)b.className=cls;
          const off=Duo.isAI(p)||(!can&&!offer);              // 電腦的按鈕、還不能提和時都按不了
          if(b.disabled!==off)b.disabled=off;
        });
      }

      // byAI：電腦按的
      function pressDraw(p,byAI){
        if(g.over||Duo.bothAI()||(Duo.isAI(p)&&!byAI))return;
        if(!offer&&!canOffer())return;                     // 雙方棋子都還很多，不能提和
        if(offer&&offer.p!==p){                          // 對方已經提和 → 同意
          offer=null;sfx.point();render();
          ui.banner('雙方同意和棋');
          finish(-1,1.2);
          return;
        }
        if(offer){offer=null;paintDraw();return}          // 自己再按一次 → 收回
        offer={p,until:rt.clock+OFFER};sfx.tap();paintDraw();
        if(Duo.isAI(1-p))ai2.schedule(()=>{
          if(!offer||offer.p!==p||g.over)return;
          const c=st.col[1-p];
          if(c<0||material(st.b,c)<=3){Duo.flash(dbtn[1-p]);pressDraw(1-p,true)}   // 電腦沒有領先 → 同意
          else{offer=null;refuse=rt.clock+2;paintDraw()}                            // 電腦領先 → 不同意
        },1.2);
      }
      dbtn.forEach((b,p)=>b.addEventListener('click',()=>pressDraw(p)));

      // 悔棋：跟電腦下的時候，會一路退回到輪到你的時候
      function undo(){
        if(!hist.length||g.over||Duo.bothAI())return;
        ai.cancel();ai2.cancel();offer=null;
        st=JSON.parse(hist.pop());
        while(hist.length&&Duo.isAI(st.turn))st=JSON.parse(hist.pop());
        sel=-1;render();maybeAI();
      }
      ui.undo.addEventListener('click',undo);
      render();paintDraw();maybeAI();

      return{
        // 每格畫面：提和超過時間就取消，並更新按鈕上的倒數
        frame(){if(offer&&rt.clock>=offer.until)offer=null;paintDraw()},
        key(c,e){if(isUndo(c,e)){undo();return true}}
      };
    }
  });
})(window.Duo);
