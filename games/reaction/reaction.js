/* 反應對決：畫面變黃的瞬間搶先點，偷跑就送對方一分 */
(function(Duo){
  const{split,halves,onHalf,writer,ready,PAUSE,after,finish,sfx,vib,rnd}=Duo;

  Duo.addGame({
    id:'reaction',
    group:'fast',
    name:'反應對決',
    desc:'畫面變黃的瞬間搶先點，偷跑就送對方一分。',
    tag:'先得 5 分・按 A / L',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="23" y="4" width="10" height="7" rx="2" fill="#1b1712"/><circle cx="28" cy="32" r="19" fill="#fff" stroke="#1b1712" stroke-width="4"/><path d="M28 32V19" stroke="#1b1712" stroke-width="4" stroke-linecap="round"/><path d="M28 32l9 6" stroke="#e5383b" stroke-width="4" stroke-linecap="round"/><circle cx="28" cy="32" r="3.5" fill="#1b1712"/></svg>',

    make(el,g){
      const goal=5,sc=[0,0],best=[0,0];
      // ph 階段：ready 等雙方準備 / wait 等變色 / go 可以點 / gap 回合之間
      let ph='ready',t0=0,rid=0;

      el.innerHTML=split(p=>`<div class="score">0</div><div class="msg">點一下準備</div><div class="sub">先得 ${goal} 分獲勝</div><div class="kbd">按 ${p?'L':'A'} 鍵</div>`,PAUSE);
      const H=halves(el),msg=writer(H,'.msg'),sub=writer(H,'.sub');
      const set=(p,m,s)=>{msg(p,m);if(s!=null)sub(p,s)};
      const both=(m,s)=>{set(0,m,s);set(1,m,s)};
      const mode=(p,m)=>{H[p].dataset.m=m};
      const rdy=ready(H,set,()=>{ph='gap';after(.6,round)});

      function round(){
        ph='wait';mode(0,'wait');mode(1,'wait');
        both('等它變色…','偷跑會送對方一分');
        const id=++rid;
        after(rnd(1.3,4.2),()=>{
          if(id!==rid||ph!=='wait')return;
          ph='go';mode(0,'go');mode(1,'go');
          both('點！','');
          t0=performance.now();sfx.go();
          // 3 秒都沒人按就重來
          after(3,()=>{if(id===rid&&ph==='go'){ph='gap';mode(0,'');mode(1,'');both('沒人按？','重來這一回合');after(1.4,round)}});
        });
      }

      function point(p){
        sc[p]++;
        H[p].querySelector('.score').textContent=sc[p];
        if(sc[p]>=goal)finish(p);else after(1.7,round);
      }

      function hit(p){
        if(ph==='ready'){rdy(p);return}
        const o=1-p;
        if(ph==='wait'){        // 偷跑
          ph='gap';rid++;sfx.bad();vib(140);
          mode(p,'bad');mode(o,'good');
          set(p,'太早了！','對方 +1');set(o,'+1','對方偷跑了');
          point(o);
        }else if(ph==='go'){    // 搶到
          ph='gap';rid++;
          const ms=Math.round(performance.now()-t0);
          if(!best[p]||ms<best[p])best[p]=ms;
          sfx.point();mode(p,'good');mode(o,'');
          set(p,'+1',`${ms} 毫秒・最快 ${best[p]}`);set(o,'慢了一步',`對方 ${ms} 毫秒`);
          point(p);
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
