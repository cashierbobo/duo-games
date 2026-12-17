/* 四子棋：輪流投下棋子，橫、直、斜先連成四顆的人獲勝 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,finish,sfx}=Duo;
  const rt=Duo.rt;

  Duo.addGame({
    id:'four',
    group:'turn',
    name:'四子棋',
    desc:'輪流投下棋子，橫、直、斜先連成四顆的人獲勝。',
    tag:'輪流下・滑鼠或 1–7 鍵',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="5" y="5" width="46" height="46" rx="9" fill="#1b1712"/><circle cx="18" cy="18" r="8" fill="#5a524a"/><circle cx="38" cy="18" r="8" fill="#e5383b"/><circle cx="18" cy="38" r="8" fill="#1f6fe0"/><circle cx="38" cy="38" r="8" fill="#e5383b"/></svg>',

    make(el,g){
      const C=7,R=6;
      const grid=[...Array(R)].map(()=>Array(C).fill(-1));   // -1 空、0 紅、1 藍
      let turn=whoFirst('four'),busy=false,sel=3,moves=0;

      const holes=Array.from({length:R*C},(_,i)=>`<div class="cell" data-c="${i%C}"><span class="disc"></span></div>`).join('');
      const ui=shell(el,`<div class="c4wrap"><div class="c4pre">${'<span></span>'.repeat(C)}</div><div class="c4board">${holes}</div></div>`,{help:'滑鼠點選，或按 1–7 鍵、← → 加 Enter 下棋'});
      const banner=ui.banner;

      const cells=[...el.querySelectorAll('.cell')],cell=(r,c)=>cells[r*C+c];
      const pre=[...el.querySelectorAll('.c4pre span')];

      function paint(){
        banner(turnTxt(turn));
        pre.forEach((p,c)=>p.className=c===sel?(turn?'b':'r'):'');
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

      function drop(c){
        if(busy||g.over||c<0||c>=C)return;
        let r=-1;
        for(let y=R-1;y>=0;y--)if(grid[y][c]<0){r=y;break}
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
          turn^=1;paint();
        };

        if(Duo.still.matches||!d.animate){done();return}
        // 掉落動畫：從棋盤上方掉到第 r 列
        const st=cell(1,c).offsetTop-cell(0,c).offsetTop;
        d.animate([{transform:`translateY(${-(r+1)*st}px)`},{transform:'translateY(0)'}],{duration:160+r*55,easing:'cubic-bezier(.55,0,1,.45)'}).onfinish=done;
      }

      const board=el.querySelector('.c4board');
      board.addEventListener('click',e=>{const t=e.target.closest('.cell');if(t)drop(+t.dataset.c)});
      board.addEventListener('pointermove',e=>{const t=e.target.closest('.cell');if(t&&+t.dataset.c!==sel){sel=+t.dataset.c;paint()}});
      paint();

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
