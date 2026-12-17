/* 拔河狂點：狂點自己的半邊，把對方的顏色擠出螢幕 */
(function(Duo){
  const{split,halves,onHalf,writer,ready,PAUSE,after,finish,sfx}=Duo;

  Duo.addGame({
    id:'tug',
    group:'fast',
    name:'拔河狂點',
    desc:'狂點自己的半邊，把對方的顏色擠出螢幕。',
    tag:'一局約 15 秒・狂按 A / L',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><path d="M9 29h38" stroke="#a9773a" stroke-width="6" stroke-linecap="round"/><path d="M9 29h38" stroke="#d6a865" stroke-width="2" stroke-dasharray="3 4"/><circle cx="10" cy="29" r="8" fill="#e5383b" stroke="#1b1712" stroke-width="3"/><circle cx="46" cy="29" r="8" fill="#1f6fe0" stroke="#1b1712" stroke-width="3"/><circle cx="28" cy="29" r="5" fill="#fff" stroke="#1b1712" stroke-width="3"/></svg>',

    make(el,g){
      // x：繩子位置，-1（藍方贏）～ 1（紅方贏）
      let x=0,ph='ready';
      const taps=[0,0],step=.05;

      el.innerHTML=split(p=>`<div class="msg">點一下準備</div><div class="sub">狂點自己這一半，把對方擠出去</div><div class="count">0</div><div class="kbd">狂按 ${p?'L':'A'} 鍵</div>`,`<span class="knot"></span>${PAUSE}`,'rope');
      const H=halves(el),msg=writer(H,'.msg'),sub=writer(H,'.sub');
      const set=(p,m,s)=>{msg(p,m);if(s!=null)sub(p,s)};
      const both=(m,s)=>{set(0,m,s);set(1,m,s)};

      // 兩半的大小跟著繩子位置變
      const lay=()=>{H[0].style.flexGrow=Math.max(.1,1+x);H[1].style.flexGrow=Math.max(.1,1-x)};
      const rdy=ready(H,set,()=>{ph='count';count(3)});

      function count(n){
        both(n?String(n):'拉！',n?'準備…':'');
        if(n){sfx.beep();after(.7,()=>count(n-1))}
        else{ph='on';sfx.go();H.forEach(h=>h.dataset.m='')}
      }

      function hit(p){
        if(ph==='ready'){rdy(p);return}
        if(ph!=='on')return;
        taps[p]++;
        H[p].querySelector('.count').textContent=taps[p];
        x+=p?-step:step;
        lay();sfx.tap();
        if(x>=1||x<=-1){
          ph='done';
          const w=x>0?0:1;
          set(w,'贏了！','');set(1-w,'被拉走了','');
          finish(w);
        }
      }

      onHalf(H,hit);
      return{
        key(c,e){
          if(e.repeat)return false;
          if(c==='KeyA'){hit(0);return true}
          if(c==='KeyL'){hit(1);return true}
        }
      };
    }
  });
})(window.Duo);
