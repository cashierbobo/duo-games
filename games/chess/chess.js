/*
 * 西洋棋（完整規則）
 * - 紅方的棋子在下方、藍方的在上方，每局輪流先走（先走的就是一般說的「白方」）。
 * - 有入堡（王車易位）、吃過路兵、兵走到底升變（可以選皇后、城堡、主教、騎士）。
 * - 將死對方就贏；輪到的一方沒有合法的步、但國王沒被將軍 → 逼和。
 * - 也會和棋：同一局面出現三次、50 回合沒有吃子也沒動兵、雙方子力都不夠將死。
 * - 可以悔棋、提和（雙方同意）、認輸（按兩下）。
 *
 * 棋盤是 64 格的陣列，第 0 格在左上角，第 63 格在右下角（i = 列*8 + 行）。
 * 每格存一個數字：0 是空格，1～6 是紅方的兵、騎士、主教、城堡、皇后、國王，
 * 加 8（9～14）就是藍方的。所以「顏色 = 數字 >> 3」、「種類 = 數字 & 7」。
 */
(function(Duo){
  const{shell,whoFirst,winTxt,isUndo,finish,sfx,nm}=Duo;
  const P=1,N=2,B=3,R=4,Q=5,K=6;
  const col=v=>v>>3,typ=v=>v&7;
  const KN=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];     // 騎士的跳法
  const KG=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];      // 國王（皇后）的八個方向
  const ORTH=[[-1,0],[1,0],[0,-1],[0,1]],DIAG=[[-1,-1],[-1,1],[1,-1],[1,1]];

  /* ---------- 規則 ---------- */
  // 開局：藍方在上（第 0、1 列），紅方在下（第 6、7 列），皇后都在 d 行（第 3 行）
  function startBoard(){
    const b=Array(64).fill(0),back=[R,N,B,Q,K,B,N,R];
    for(let f=0;f<8;f++){b[f]=8+back[f];b[8+f]=8+P;b[48+f]=P;b[56+f]=back[f]}
    return b;
  }
  const kingSq=(b,c)=>b.indexOf(c*8+K);

  // 第 sq 格有沒有被顏色 by 的棋子攻擊
  function attacked(b,sq,by){
    const r=sq>>3,f=sq&7;
    const at=(rr,ff)=>rr>=0&&rr<8&&ff>=0&&ff<8?b[rr*8+ff]:-1;
    const pr=by?r-1:r+1;                                          // 紅兵往上走，所以從下面一列斜著攻擊
    if(at(pr,f-1)===by*8+P||at(pr,f+1)===by*8+P)return true;
    for(const[dr,df]of KN)if(at(r+dr,f+df)===by*8+N)return true;
    for(const[dr,df]of KG)if(at(r+dr,f+df)===by*8+K)return true;
    const slide=(dirs,t1)=>dirs.some(([dr,df])=>{
      let rr=r+dr,ff=f+df;
      while(rr>=0&&rr<8&&ff>=0&&ff<8){
        const v=b[rr*8+ff];
        if(v)return col(v)===by&&(typ(v)===t1||typ(v)===Q);
        rr+=dr;ff+=df;
      }
      return false;
    });
    return slide(ORTH,R)||slide(DIAG,B);
  }
  const inCheck=(s,c)=>attacked(s.b,kingSq(s.b,c),1-c);

  /*
   * 產生顏色 c 所有「照棋子走法可以走」的步（還沒檢查走完國王會不會被將軍）
   * capsOnly：只要吃子（電腦的延伸搜尋用）
   * 一步 = {f 從哪, t 到哪, pr 升變成什麼, ep 吃過路兵, dbl 兵走兩格, cs 入堡 1 短 2 長}
   */
  function gen(s,c,capsOnly){
    const b=s.b,out=[];
    const pawnTo=(a,z,last)=>{if(last)for(const p of[Q,R,B,N])out.push({f:a,t:z,pr:p});else out.push({f:a,t:z})};
    for(let i=0;i<64;i++){
      const v=b[i];
      if(!v||col(v)!==c)continue;
      const t=typ(v),r=i>>3,f=i&7;
      if(t===P){
        const d=c?1:-1,startRow=c?1:6,lastRow=c?7:0,r1=r+d;
        if(r1<0||r1>7)continue;
        const j=r1*8+f;
        if(!capsOnly&&!b[j]){
          pawnTo(i,j,r1===lastRow);
          if(r===startRow&&!b[(r+2*d)*8+f])out.push({f:i,t:(r+2*d)*8+f,dbl:1});
        }
        for(const df of[-1,1]){
          const ff=f+df;
          if(ff<0||ff>7)continue;
          const k=r1*8+ff;
          if(b[k]&&col(b[k])!==c)pawnTo(i,k,r1===lastRow);
          else if(k===s.ep)out.push({f:i,t:k,ep:1});
        }
      }else if(t===N||t===K){
        for(const[dr,df]of t===N?KN:KG){
          const rr=r+dr,ff=f+df;
          if(rr<0||rr>7||ff<0||ff>7)continue;
          const j=rr*8+ff;
          if(!b[j]){if(!capsOnly)out.push({f:i,t:j})}
          else if(col(b[j])!==c)out.push({f:i,t:j});
        }
        // 入堡：國王和那一邊的城堡都沒動過、中間是空的、國王現在和經過的格子都沒被攻擊
        const home=(c?0:7)*8+4;
        if(t===K&&!capsOnly&&i===home&&!attacked(b,home,1-c)){
          const kb=c?4:1,qb=c?8:2;
          if(s.cr&kb&&!b[home+1]&&!b[home+2]&&b[home+3]===c*8+R&&!attacked(b,home+1,1-c)&&!attacked(b,home+2,1-c))out.push({f:i,t:home+2,cs:1});
          if(s.cr&qb&&!b[home-1]&&!b[home-2]&&!b[home-3]&&b[home-4]===c*8+R&&!attacked(b,home-1,1-c)&&!attacked(b,home-2,1-c))out.push({f:i,t:home-2,cs:2});
        }
      }else{
        for(const[dr,df]of t===B?DIAG:t===R?ORTH:KG){
          let rr=r+dr,ff=f+df;
          while(rr>=0&&rr<8&&ff>=0&&ff<8){
            const j=rr*8+ff;
            if(!b[j]){if(!capsOnly)out.push({f:i,t:j})}
            else{if(col(b[j])!==c)out.push({f:i,t:j});break}
            rr+=dr;ff+=df;
          }
        }
      }
    }
    return out;
  }

  /*
   * 走一步，回傳新的局面（不改原本的）
   * cr：還能不能入堡，用 4 個位元表示：1 紅短、2 紅長、4 藍短、8 藍長
   * ep：可以被吃過路兵的格子；half：連續幾步（半回合）沒有吃子也沒動兵
   */
  function make(s,m){
    const b=s.b.slice(),v=b[m.f],c=col(v),t=typ(v);
    let cap=b[m.t];
    b[m.t]=m.pr?c*8+m.pr:v;b[m.f]=0;
    if(m.ep){const k=m.t+(c?-8:8);cap=b[k];b[k]=0}
    if(m.cs){const row=(c?0:7)*8;if(m.cs===1){b[row+5]=b[row+7];b[row+7]=0}else{b[row+3]=b[row];b[row]=0}}
    let cr=s.cr;
    if(t===K)cr&=c?~12:~3;
    for(const sq of[m.f,m.t]){if(sq===63)cr&=~1;if(sq===56)cr&=~2;if(sq===7)cr&=~4;if(sq===0)cr&=~8}   // 城堡動了或被吃了
    return{b,turn:1-c,cr,ep:m.dbl?(m.f+m.t)/2:-1,half:t===P||cap?0:s.half+1,last:[m.f,m.t]};
  }

  // 合法的步：走完之後自己的國王不能被將軍
  const legal=(s,c)=>gen(s,c).filter(m=>{const n=make(s,m);return!attacked(n.b,kingSq(n.b,c),1-c)});
  // 局面的代號，用來判斷「同一局面出現三次」
  const keyOf=s=>s.b.join('')+s.turn+'.'+s.cr+'.'+s.ep;

  // 雙方都只剩國王，或只多一隻騎士／主教，或只剩同色格的主教 → 不可能將死
  function insufficient(b){
    const pcs=[];
    b.forEach((v,i)=>{if(v&&typ(v)!==K)pcs.push([typ(v),i])});
    if(pcs.some(([t])=>t===P||t===R||t===Q))return false;
    if(pcs.length<=1)return true;
    if(pcs.every(([t])=>t===B)){const sq=pcs.map(([,i])=>((i>>3)+(i&7))%2);return sq.every(x=>x===sq[0])}
    return false;
  }

  /* ---------- 電腦：α-β 搜尋 + 吃子延伸搜尋 ---------- */
  const VAL=[0,100,320,330,500,900,0];
  // 位置分數表（從紅方的角度，第 0 格是對面的左上角）：兵往前衝、騎士在中間、國王躲好……
  const PST={
    1:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
    2:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
    3:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
    4:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
    5:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
    6:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20],
    7:[-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50]   // 殘局的國王：往中間走
  };
  // 局面分數（站在 c 的角度，正的代表 c 比較好）
  function evaluate(b,c){
    let s=0,heavy=0;
    for(const v of b)if(v&&typ(v)!==P&&typ(v)!==K)heavy+=VAL[typ(v)];
    const end=heavy<=1300;   // 大子不多了就算殘局
    for(let i=0;i<64;i++){
      const v=b[i];
      if(!v)continue;
      const t=typ(v),pc=col(v),sq=pc?(7-(i>>3))*8+(i&7):i;
      const val=VAL[t]+PST[t===K&&end?7:t][sq];
      s+=pc===c?val:-val;
    }
    return s;
  }
  // 好的步先試，剪枝比較有效：升變、用小的吃大的
  const order=(mv,b)=>mv.sort((x,y)=>score(y,b)-score(x,b));
  const score=(m,b)=>(m.pr?VAL[m.pr]:0)+(b[m.t]?VAL[typ(b[m.t])]*10-VAL[typ(b[m.f])]:0)+(m.ep?900:0);

  let QD=0;   // 延伸搜尋最多再看幾步吃子
  function quiesce(s,alpha,beta,qd){
    const c=s.turn,stand=evaluate(s.b,c);
    if(qd<=0||stand>=beta)return stand;
    if(stand>alpha)alpha=stand;
    const caps=gen(s,c,true).filter(m=>{const n=make(s,m);return!attacked(n.b,kingSq(n.b,c),1-c)});
    for(const m of order(caps,s.b)){
      const v=-quiesce(make(s,m),-beta,-alpha,qd-1);
      if(v>=beta)return v;
      if(v>alpha)alpha=v;
    }
    return alpha;
  }
  function negamax(s,d,alpha,beta,ply){
    const c=s.turn,mv=legal(s,c);
    if(!mv.length)return inCheck(s,c)?-(100000-ply):0;   // 被將死：越早被將死越糟
    if(s.half>=100)return 0;
    if(d<=0)return quiesce(s,alpha,beta,QD);
    let best=-Infinity;
    for(const m of order(mv,s.b)){
      const v=-negamax(make(s,m),d-1,-beta,-alpha,ply+1);
      if(v>best)best=v;
      if(v>alpha)alpha=v;
      if(alpha>=beta)break;
    }
    return best;
  }
  // 從所有合法的步裡，往後看 depth 步，挑分數最高的
  // 不是輸的時候，避免走回已經出現過的局面（不然很容易三次重複變和棋）
  function bestMove(s,mv,depth,noisy){
    const seen=m=>{if(!s.keys)return 0;const k=keyOf(make(s,m));return s.keys.filter(x=>x===k).length};
    let best=-Infinity,pick=mv[0],alpha=-Infinity;
    for(const m of mv){
      let v=-negamax(make(s,m),depth-1,-Infinity,-alpha,1);
      if(noisy)v+=Math.random()*80;           // 簡單：判斷有誤差
      const n=seen(m);
      if(n&&v>-100)v-=n>=2?500:20;
      if(v>best){best=v;pick=m}
      if(!noisy&&v>alpha)alpha=v;
    }
    return pick;
  }
  /*
   * 難度：簡單看 1 步而且常亂走、普通看 2 步、困難看 3 步，最後都會把「吃來吃去」算完。
   * 困難在局面簡單（算得很快）時再多看 1 步，手機也不會卡。
   */
  function aiMove(s){
    const lv=Duo.level(),mv=legal(s,s.turn);
    if(lv===0&&Math.random()<.3)return Duo.pick(mv);
    QD=[0,3,4][lv];
    order(Duo.shuffle(mv),s.b);   // 先洗牌：一樣好的步隨機挑
    const t0=Date.now();
    let pick=bestMove(s,mv,[1,2,3][lv],lv===0);
    if(lv===2&&Date.now()-t0<15)pick=bestMove(s,mv,4,false);
    return pick;
  }

  // 給其他程式（或測試）用的規則函式
  Duo.chess={startBoard,gen,make,legal,attacked,inCheck,evaluate,insufficient};

  /* ---------- 棋子圖案（viewBox 0 0 45 45，顏色跟著玩家選的顏色） ---------- */
  const SHAPE={
    1:'<circle cx="22.5" cy="14" r="5.5"/><path d="M17.5 21.5h10l2.5 10.5h-15z"/><path d="M12 32h21a2 2 0 0 1 2 2v4H10v-4a2 2 0 0 1 2-2z"/>',
    2:'<path d="M13 34c0-4.5 2-8 6-11-2.5.5-5 0-7-2-.8-1.2-.6-2.6.3-3.6l6.2-6.4c.8-2.4 2.3-4.3 4.5-5.3l1.6-2.7 1.7 3.2C32 7.7 35 13.5 35 21c0 5-1 9-2.5 13z"/><path d="M10 34h25v4H10z"/>',
    3:'<circle cx="22.5" cy="8" r="2.8"/><path d="M22.5 11.5c-5.5 4-7.5 8.5-7.5 12.5 0 3 1.5 5 3 6.5h9c1.5-1.5 3-3.5 3-6.5 0-4-2-8.5-7.5-12.5z"/><path d="M14 31h17l2 3H12z"/><path d="M10 34h25v4H10z"/>',
    4:'<path d="M12 9h4.5v3.5H20V9h5v3.5h3.5V9H33v8l-3 2.5V30l3 2H12l3-2V19.5L12 17z"/><path d="M10 32h25v6H10z"/>',
    5:'<path d="M11 31L8.5 13l6.5 8 1.5-11.5 4 9.5 2-11.5 2 11.5 4-9.5 1.5 11.5 6.5-8L34 31z"/><circle cx="8.5" cy="12" r="2.2"/><circle cx="16.5" cy="8.5" r="2.2"/><circle cx="22.5" cy="6.5" r="2.2"/><circle cx="28.5" cy="8.5" r="2.2"/><circle cx="36.5" cy="12" r="2.2"/><path d="M11 31h23l1 3H10z"/><path d="M9 34h27v4H9z"/>',
    6:'<path d="M21 3.5h3v4h4v3h-4v4h-3v-4h-4v-3h4z"/><path d="M12.5 31c-4-6.5-.5-13.5 6-13.5 2 0 3.3 1 4 2.3.7-1.3 2-2.3 4-2.3 6.5 0 10 7 6 13.5z"/><path d="M12 31h21l1 3H11z"/><path d="M9 34h27v4H9z"/>'
  };
  const pieceSVG=(t,c)=>`<span class="cp ${c?'b':'r'} o${c}"><svg viewBox="0 0 45 45" aria-hidden="true"><g class="f">${SHAPE[t]}</g>${t===N?'<circle class="ey" cx="18.5" cy="15" r="1.5"/>':''}</svg></span>`;

  Duo.addGame({
    id:'chess',
    group:'turn',
    vsComputer:true,
    name:'西洋棋',
    desc:'完整規則：入堡、吃過路兵、升變，將死對方的國王就贏。',
    tag:'可以悔棋・提和・認輸',
    icon:'<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="#e5383b" stroke="#1b1712" stroke-width="1.8" stroke-linejoin="round">'+SHAPE[2]+'</g><circle cx="18.5" cy="15" r="1.6" fill="#1b1712"/></svg>',

    make(el,g){
      const first=whoFirst('chess');
      let st={b:startBoard(),turn:first,cr:15,ep:-1,half:0,last:null,keys:[]};
      st.keys=[keyOf(st)];
      let sel=-1,pending=null;   // sel：選中的棋；pending：等玩家選升變成什麼
      const hist=[],ai=Duo.aiTimer();

      const squares=Array.from({length:64},(_,i)=>`<div class="cs" data-i="${i}"></div>`).join('');
      const ui=shell(el,
        `<div class="chw"><div class="chb">${squares}</div></div><div class="promo" hidden><div class="pbox"></div></div>`,
        {undo:true,help:'點棋子，再點要去的格子・U 悔棋'});
      const cells=[...el.querySelectorAll('.cs')],promo=el.querySelector('.promo'),pbox=el.querySelector('.pbox');

      const duel=Duo.duelButtons(el,ui,g,{
        resign:true,
        aiAccepts:p=>evaluate(st.b,p)<=50,                 // 電腦沒有領先半個兵以上就同意
        onDraw:()=>{ai.cancel();closePromo();render();ui.banner('雙方同意和棋');finish(-1,1.2)},
        onResign:p=>{ai.cancel();closePromo();render();ui.banner(winTxt(1-p,`獲勝，${nm(p)} 認輸`));finish(1-p,1.2)}
      });

      function render(){
        const mv=sel>=0?legal(st,st.turn).filter(m=>m.f===sel):[];
        const chk=inCheck(st,st.turn)?kingSq(st.b,st.turn):-1;
        cells.forEach((c,i)=>{
          const v=st.b[i],to=mv.find(m=>m.t===i);
          const cls=['cs',((i>>3)+(i&7))%2?'dk':'lt'];
          if(st.last&&(i===st.last[0]||i===st.last[1]))cls.push('last');
          if(i===sel)cls.push('sel');
          if(to)cls.push(v||to.ep?'cap':'mv');
          if(i===chk)cls.push('chk');
          c.className=cls.join(' ');
          c.innerHTML=v?pieceSVG(typ(v),col(v)):'';
        });
        ui.turn(st.turn,{act:'輪到你走棋',small:(q,me)=>chk<0?'':me&&q===st.turn?'你被將軍了！':'將軍！'});
        ui.undo.disabled=!hist.length||Duo.bothAI();
      }

      function maybeAI(){
        if(g.over||!Duo.isAI(st.turn))return;
        ai.schedule(()=>{
          const m=aiMove(st);
          sel=m.f;render();                 // 先「選起來」給大家看一下，再走
          ai.schedule(()=>play(m),.35);
        });
      }

      function play(m){
        hist.push(JSON.stringify(st));
        const capture=st.b[m.t]||m.ep,keys=st.keys;
        st=make(st,m);st.keys=keys.concat([keyOf(st)]);
        sel=-1;capture?sfx.hit():sfx.tap();
        const o=st.turn,last=st.keys[st.keys.length-1];
        if(!legal(st,o).length){
          render();
          if(inCheck(st,o)){ui.banner(winTxt(1-o,'將死對方！'));finish(1-o,1.6)}
          else{ui.banner('逼和：對方沒有合法的步可以走');finish(-1,1.4)}
          return;
        }
        if(st.half>=100){render();ui.banner('50 回合沒有吃子也沒動兵，和棋');finish(-1,1.4);return}
        if(insufficient(st.b)){render();ui.banner('雙方都沒辦法將死對方，和棋');finish(-1,1.4);return}
        if(st.keys.filter(k=>k===last).length>=3){render();ui.banner('同一個局面出現三次，和棋');finish(-1,1.4);return}
        render();maybeAI();
      }

      // 兵走到底：讓玩家選升變成什麼（藍方在上面，手機直拿時選單會轉向他）
      function askPromo(ms){
        pending=ms;
        const c=st.turn;
        pbox.innerHTML=`<b>升變成：</b>`+[Q,R,B,N].map(t=>`<button type="button" data-t="${t}" aria-label="${['','','騎士','主教','城堡','皇后'][t]}">${pieceSVG(t,c)}</button>`).join('');
        promo.classList.toggle('o1',c===1);
        promo.hidden=false;
      }
      function closePromo(){pending=null;promo.hidden=true}
      promo.addEventListener('click',e=>{
        const b=e.target.closest('[data-t]');
        if(!pending)return;
        if(!b){closePromo();sel=-1;render();return}   // 點旁邊：取消
        const m=pending.find(x=>x.pr===+b.dataset.t);
        closePromo();play(m);
      });

      el.querySelector('.chb').addEventListener('click',e=>{
        const c=e.target.closest('.cs');
        if(!c||g.over||pending||Duo.isAI(st.turn))return;
        const i=+c.dataset.i,v=st.b[i];
        if(sel>=0){
          const ms=legal(st,st.turn).filter(m=>m.f===sel&&m.t===i);
          if(ms.length){if(ms[0].pr)askPromo(ms);else play(ms[0]);return}
        }
        if(v&&col(v)===st.turn){sel=sel===i?-1:i;sfx.tap();render();return}
        if(sel>=0){sel=-1;render()}
      });

      // 悔棋：跟電腦下的時候，會一路退回到輪到你的時候
      function undo(){
        if(!hist.length||g.over||Duo.bothAI())return;
        ai.cancel();duel.reset();closePromo();
        st=JSON.parse(hist.pop());
        while(hist.length&&Duo.isAI(st.turn))st=JSON.parse(hist.pop());
        sel=-1;render();maybeAI();
      }
      ui.undo.addEventListener('click',undo);
      render();maybeAI();

      return{
        frame(){duel.frame()},
        key(c,e){if(isUndo(c,e)){undo();return true}}
      };
    }
  });
})(window.Duo);
