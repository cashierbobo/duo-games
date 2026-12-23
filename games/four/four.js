/* 四子棋：輪流投下棋子，橫、直、斜先連成四顆的人獲勝 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,finish,sfx}=Duo;
  const rt=Duo.rt;
  const C=7,R=6,ORDER=[3,2,4,1,5,0,6];   // 電腦先看中間的行，剪枝比較有效

  /* ---------- 電腦：負極大值搜尋（negamax）+ α-β 剪枝 ---------- */
  const rowOf=(b,c)=>{for(let y=R-1;y>=0;y--)if(b[y][c]<0)return y;return-1};
  const valid=b=>ORDER.filter(c=>b[0][c]<0);

  // (r,c) 這顆棋有沒有連成四顆
  function wins(b,r,c){
    const p=b[r][c];
    for(const[dy,dx]of[[0,1],[1,0],[1,1],[1,-1]]){
      let n=1;
      for(const k of[1,-1]){let y=r+dy*k,x=c+dx*k;while(y>=0&&y<R&&x>=0&&x<C&&b[y][x]===p){n++;y+=dy*k;x+=dx*k}}
      if(n>=4)return true;
    }
    return false;
  }

  // 盤面評分（站在 p 的角度）：看所有「連續四格」的窗口
  function evaluate(b,p){
    let s=0;
    for(let y=0;y<R;y++)if(b[y][3]===p)s+=3;else if(b[y][3]===1-p)s-=3;   // 中間那行比較有價值
    for(let y=0;y<R;y++)for(let x=0;x<C;x++)for(const[dy,dx]of[[0,1],[1,0],[1,1],[1,-1]]){
      const ey=y+dy*3,ex=x+dx*3;
      if(ey<0||ey>=R||ex<0||ex>=C)continue;
      let me=0,op=0;
      for(let k=0;k<4;k++){const v=b[y+dy*k][x+dx*k];if(v===p)me++;else if(v===1-p)op++}
      if(op===0)s+=me===3?6:me===2?2:0;
      if(me===0)s-=op===3?8:op===2?2:0;
    }
    return s;
  }

  function negamax(b,depth,alpha,beta,p){
    const moves=valid(b);
    if(!moves.length)return 0;
    if(depth===0)return evaluate(b,p);
    let best=-Infinity;
    for(const c of moves){
      const r=rowOf(b,c);
      b[r][c]=p;
      const v=wins(b,r,c)?100000+depth:-negamax(b,depth-1,-beta,-alpha,1-p);
      b[r][c]=-1;
      if(v>best)best=v;
      if(v>alpha)alpha=v;
      if(alpha>=beta)break;
    }
    return best;
  }

  // 難度越高看得越深；簡單的偶爾亂下
  function aiColumn(grid,p){
    const lv=Duo.level(),moves=valid(grid);
    if(lv===0&&Math.random()<.3)return Duo.pick(moves);
    const depth=[2,4,6][lv],b=grid.map(r=>r.slice());
    let best=-Infinity,pickC=moves[0];
    for(const c of moves){
      const r=rowOf(b,c);
      b[r][c]=p;
      const v=wins(b,r,c)?1e9:-negamax(b,depth-1,-Infinity,Infinity,1-p)+Math.random()*(lv===0?6:.5);
      b[r][c]=-1;
      if(v>best){best=v;pickC=c}
    }
    return pickC;
  }

  Duo.addGame({
    id:'four',
    group:'turn',
    vsComputer:true,
    name:'四子棋',
    desc:'輪流投下棋子，橫、直、斜先連成四顆的人獲勝。',
    tag:'輪流下・滑鼠或 1–7 鍵',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="5" y="5" width="46" height="46" rx="9" fill="#1b1712"/><circle cx="18" cy="18" r="8" fill="#5a524a"/><circle cx="38" cy="18" r="8" fill="#e5383b"/><circle cx="18" cy="38" r="8" fill="#1f6fe0"/><circle cx="38" cy="38" r="8" fill="#e5383b"/></svg>',

    make(el,g){
      const grid=[...Array(R)].map(()=>Array(C).fill(-1));   // -1 空、0 紅、1 藍
      let turn=whoFirst('four'),busy=false,sel=3,moves=0;
      const ai=Duo.aiTimer();

      const holes=Array.from({length:R*C},(_,i)=>`<div class="cell" data-c="${i%C}"><span class="disc"></span></div>`).join('');
      const ui=shell(el,`<div class="c4wrap"><div class="c4pre">${'<span></span>'.repeat(C)}</div><div class="c4board">${holes}</div></div>`,{help:'滑鼠點選，或按 1–7 鍵、← → 加 Enter 下棋'});
      const banner=ui.banner;

      const cells=[...el.querySelectorAll('.cell')],cell=(r,c)=>cells[r*C+c];
      const pre=[...el.querySelectorAll('.c4pre span')];

      function paint(){
        ui.turn(turn,{act:'輪到你下棋'});
        pre.forEach((p,c)=>p.className=c===sel&&!Duo.isAI(turn)?(turn?'b':'r'):'');
      }

      // 輪到電腦就排程下一步
      function maybeAI(){
        if(!g.over&&Duo.isAI(turn))ai.schedule(()=>drop(aiColumn(grid,turn),true));
      }

      // 從 (r,c) 往四個方向數，連成四顆就回傳那幾格
      function line(r,c){
        const p=grid[r][c];
        for(const[dy,dx]of[[0,1],[1,0],[1,1],[1,-1]]){
          const L=[[r,c]];
          for(const k of[1,-1]){
            let y=r+dy*k,x=c+dx*k;
            while(y>=0&&y<R&&x>=0&&x<C&&grid[y][x]===p){L.push([y,x]);y+=dy*k;x+=dx*k}
          }
          if(L.length>=4)return L;
        }
        return null;
      }

      // byAI：電腦下的；輪到電腦時，人點的不算
      function drop(c,byAI){
        if(busy||g.over||c<0||c>=C)return;
        if(Duo.isAI(turn)&&!byAI)return;
        const r=rowOf(grid,c);
        if(r<0){sfx.bad();return}   // 這一行滿了
        grid[r][c]=turn;busy=true;moves++;
        const d=cell(r,c).querySelector('.disc');
        d.className='disc '+(turn?'b':'r');
        sfx.tap();

        const done=()=>{
          if(rt.cur!==g)return;   // 動畫期間已經離開遊戲
          busy=false;sfx.hit();
          const L=line(r,c);
          if(L){
            L.forEach(([y,x])=>cell(y,x).classList.add('win'));
            banner(winTxt(turn,'連成四顆！'));
            finish(turn,1.6);return;
          }
          if(moves===R*C){banner('棋盤滿了，平手');finish(-1,1.2);return}
          turn^=1;paint();maybeAI();
        };

        if(Duo.still.matches||!d.animate){done();return}
        // 掉落動畫：從棋盤上方掉到第 r 列
        const st=cell(1,c).offsetTop-cell(0,c).offsetTop;
        d.animate([{transform:`translateY(${-(r+1)*st}px)`},{transform:'translateY(0)'}],{duration:160+r*55,easing:'cubic-bezier(.55,0,1,.45)'}).onfinish=done;
      }

      const board=el.querySelector('.c4board');
      board.addEventListener('click',e=>{const t=e.target.closest('.cell');if(t)drop(+t.dataset.c)});
      board.addEventListener('pointermove',e=>{const t=e.target.closest('.cell');if(t&&+t.dataset.c!==sel){sel=+t.dataset.c;paint()}});
      paint();maybeAI();

      return{
        key(c){
          const n=/^(?:Digit|Numpad)([1-7])$/.exec(c);
          if(n){sel=n[1]-1;paint();drop(sel);return true}
          if(c==='ArrowLeft'||c==='ArrowRight'){sel=(sel+(c==='ArrowLeft'?C-1:1))%C;paint();return true}
          if(c==='Enter'||c==='Space'||c==='ArrowDown'){drop(sel);return true}
        }
      };
    }
  });
})(window.Duo);
