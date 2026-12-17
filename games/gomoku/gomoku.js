/* 五子棋：輪流下棋，橫、直、斜先連成五顆就贏 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,isUndo,svgPt,finish,sfx}=Duo;

  // 紅、藍棋子的立體漸層
  const STONES='<defs><radialGradient id="sr" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ff9a9c"/><stop offset=".5" stop-color="#e5383b"/><stop offset="1" stop-color="#9e2326"/></radialGradient><radialGradient id="sb" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#8dbaff"/><stop offset=".5" stop-color="#1f6fe0"/><stop offset="1" stop-color="#123f86"/></radialGradient></defs>';

  Duo.addGame({
    id:'gomoku',
    group:'turn',
    name:'五子棋',
    desc:'輪流下棋，橫、直、斜先連成五顆就贏。',
    tag:'15 路棋盤・可以悔棋',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="5" y="5" width="46" height="46" rx="6" fill="#e3b36a" stroke="#1b1712" stroke-width="2.5"/><path d="M6 19h44M6 33h44M19 6v44M33 6v44" stroke="#6b4a1f" stroke-width="1.6"/><circle cx="19" cy="19" r="6" fill="#e5383b"/><circle cx="33" cy="33" r="6" fill="#e5383b"/><circle cx="33" cy="19" r="6" fill="#1f6fe0"/></svg>',

    make(el,g){
      const N=15,STAR=[3,7,11];
      // st 是整盤棋的狀態，悔棋時整個換回上一步的 st
      let st={b:Array(N*N).fill(-1),turn:whoFirst('gomoku'),last:-1};
      let ghost=-1,touch=false;   // ghost：手機上「先放好、還沒確定」的那一點
      const hist=[];

      // 棋盤：交叉點座標是 0～14 的整數
      let lines='';
      for(let i=0;i<N;i++)lines+=`<path d="M0 ${i}H${N-1}M${i} 0V${N-1}"/>`;
      const stars=STAR.map(a=>STAR.map(b=>`<circle cx="${a}" cy="${b}" r=".14"/>`).join('')).join('');
      const ui=shell(el,
        `<div class="sq"><svg class="go" viewBox="-.9 -.9 ${N+.8} ${N+.8}" aria-label="五子棋盤">${STONES}<rect class="wood" x="-.9" y="-.9" width="${N+.8}" height="${N+.8}" rx=".5"/><g class="gl">${lines}${stars}</g><g class="st"></g><circle class="gh" r=".44" cx="-9" cy="-9"/></svg></div>`,
        {undo:true,note:'手機上：點一下先放好，再點同一點確定',help:'滑鼠點一下就落子・U 悔棋'});
      const svg=el.querySelector('svg'),sg=el.querySelector('.st'),gh=el.querySelector('.gh');
      const xy=i=>[i%N,Math.floor(i/N)];

      function showGhost(){
        const[x,y]=ghost>=0?xy(ghost):[-9,-9];
        gh.setAttribute('cx',x);gh.setAttribute('cy',y);
        gh.setAttribute('fill',`url(#s${st.turn?'b':'r'})`);
      }

      function render(win){
        sg.innerHTML=st.b.map((v,i)=>{
          if(v<0)return'';
          const[x,y]=xy(i);
          return `<circle cx="${x}" cy="${y}" r=".45" fill="url(#s${v?'b':'r'})"${win&&win.includes(i)?' class="w"':''}/>`;
        }).join('')+(st.last>=0?`<circle cx="${xy(st.last)[0]}" cy="${xy(st.last)[1]}" r=".12" fill="#fff"/>`:'');
        showGhost();
        ui.banner(turnTxt(st.turn,ghost>=0&&touch?'<small>再點一次同一點確定</small>':''));
        ui.undo.disabled=!hist.length;
      }

      // 點到哪個交叉點（已經有棋子就回傳 -1）
      const at=e=>{
        const p=svgPt(svg,e);
        if(!p)return-1;
        const x=Math.round(p.x),y=Math.round(p.y);
        return x>=0&&x<N&&y>=0&&y<N&&st.b[y*N+x]<0?y*N+x:-1;
      };

      // 從第 i 點往四個方向數，連成五顆以上就回傳那幾點
      function five(i){
        const p=st.b[i],[x0,y0]=xy(i);
        for(const[dx,dy]of[[1,0],[0,1],[1,1],[1,-1]]){
          const L=[i];
          for(const k of[1,-1]){
            let x=x0+dx*k,y=y0+dy*k;
            while(x>=0&&x<N&&y>=0&&y<N&&st.b[y*N+x]===p){L.push(y*N+x);x+=dx*k;y+=dy*k}
          }
          if(L.length>=5)return L;
        }
        return null;
      }

      function place(i){
        hist.push(JSON.stringify(st));
        st.b[i]=st.turn;st.last=i;ghost=-1;sfx.tap();
        const w=five(i);
        if(w){render(w);ui.banner(winTxt(st.turn,'連成五顆！'));finish(st.turn,1.6);return}
        if(!st.b.includes(-1)){render();ui.banner('棋盤下滿了，平手');finish(-1,1.2);return}
        st.turn^=1;render();
      }

      function undo(){
        if(!hist.length||g.over)return;
        st=JSON.parse(hist.pop());ghost=-1;render();
      }

      // 滑鼠：點一下就下；手指：第一下先放，同一點再點一下才確定（避免點歪）
      svg.addEventListener('pointerdown',e=>{
        e.preventDefault();
        if(g.over)return;
        const i=at(e);
        if(i<0)return;
        touch=e.pointerType!=='mouse';
        if(!touch||ghost===i)place(i);
        else{ghost=i;render()}
      });
      svg.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||g.over)return;ghost=at(e);showGhost()});
      svg.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){ghost=-1;showGhost()}});
      ui.undo.addEventListener('click',undo);
      render();

      return{key(c,e){if(isUndo(c,e)){undo();return true}}};
    }
  });
})(window.Duo);
