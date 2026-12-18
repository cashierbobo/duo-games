/* 數學快答：算式是對還是錯？搶答正確得分，答錯就鎖住一題 */
(function(Duo){
  const{split,halves,onHalf,writer,ready,PAUSE,after,finish,sfx,vib,ri,rnd}=Duo;
  const rt=Duo.rt;

  // 產生題目：lv 越高，運算越多種、數字越大；一半機率故意給錯的答案
  function gen(lv){
    const ops=lv<1?['+','−']:lv<2?['+','−','×']:['+','−','×','÷'];
    const op=ops[ri(0,ops.length-1)],big=lv>=3;
    let a,b,c;
    if(op==='+'){a=ri(2,big?79:30);b=ri(2,big?79:30);c=a+b}
    else if(op==='−'){a=ri(big?30:8,big?99:40);b=ri(2,a-1);c=a-b}
    else if(op==='×'){a=ri(2,9);b=ri(2,big?12:9);c=a*b}
    else{b=ri(2,9);c=ri(2,9);a=b*c}
    const ok=Math.random()<.5;
    let s=c;
    if(!ok){
      // 錯的答案要「看起來很像對的」
      const o=op==='×'?[a,-a,b,-b,1,-1]:op==='÷'?[1,-1,2]:[1,-1,2,-2,10,-10];
      do{s=c+o[ri(0,o.length-1)]}while(s===c||s<0);
    }
    return{t:`${a} ${op} ${b} = ${s}`,real:`${a} ${op} ${b} = ${c}`,ok};
  }

  Duo.addGame({
    id:'math',
    group:'fast',
    vsComputer:true,
    name:'數學快答',
    desc:'算式是對還是錯？搶答正確得分，答錯就鎖住一題。',
    tag:'先得 7 分・A S / K L',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="4" y="10" width="48" height="36" rx="6" fill="#1b1712"/><text x="28" y="34" text-anchor="middle" font-size="17" font-weight="900" fill="#fff" font-family="system-ui,sans-serif">7×8</text><path d="M14 41h28" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/></svg>',

    make(el,g){
      const goal=7,QT=8,sc=[0,0];   // QT：每題幾秒
      let ph='ready',Q=null,lock=[0,0],n=0,qid=0,qs=0;

      el.innerHTML=split(p=>`<div class="score">0</div><div class="eq">點一下準備</div><div class="sub">看算式，搶答「對」或「錯」</div><div class="ans"><button class="yes" data-v="1">對<i class="kbd">${p?'K':'A'}</i></button><button class="no" data-v="0">錯<i class="kbd">${p?'L':'S'}</i></button></div>`,`<i class="bar"></i>${PAUSE}`,'timer');
      const sp=el.querySelector('.split');
      sp.classList.add('waiting');
      const H=halves(el),bar=el.querySelector('.bar'),eq=writer(H,'.eq'),sub=writer(H,'.sub');
      Duo.markCPU(H);
      const set=(p,m,s)=>{eq(p,m);if(s!=null)sub(p,s)};
      const rdy=ready(H,set,()=>{ph='gap';sp.classList.remove('waiting');after(.5,next)});

      function next(){
        n++;
        const id=++qid;
        Q=gen(Math.floor((n-1)/3));
        lock=[0,0];ph='q';qs=rt.clock;
        H.forEach((h,p)=>{h.dataset.m='';set(p,Q.t,`第 ${n} 題`)});
        after(QT,()=>{if(id===qid&&ph==='q'){ph='gap';H.forEach((h,p)=>set(p,Q.real,'時間到！'));after(1.6,next)}});
        // 電腦：想一段時間後作答，有一定機率答錯（難度越高越快、越準）
        [0,1].forEach(p=>{
          if(!Duo.isAI(p))return;
          const lv=Duo.level(),t=[[3,5.5],[2,4],[1.2,2.6]][lv],acc=[.7,.85,.95][lv];
          after(rnd(t[0],t[1]),()=>{
            if(id!==qid||ph!=='q'||lock[p])return;
            const v=Math.random()<acc?Q.ok:!Q.ok;
            Duo.flash(H[p].querySelector(v?'.yes':'.no'));
            answer(p,v,true);
          });
        });
      }

      // byAI：電腦答的；電腦那一半，人按的不算
      function answer(p,v,byAI){
        if(Duo.isAI(p)&&!byAI)return;
        if(ph==='ready'){rdy(p);return}
        if(ph!=='q'||lock[p])return;
        if(v===Q.ok){        // 答對
          ph='gap';qid++;sc[p]++;
          H[p].querySelector('.score').textContent=sc[p];
          sfx.point();H[p].dataset.m='good';
          set(p,Q.real,'答對 +1');set(1-p,Q.real,'被搶先了');
          if(sc[p]>=goal)finish(p);else after(1.5,next);
        }else{               // 答錯：這題鎖住，兩邊都錯就換題
          lock[p]=1;sfx.bad();vib(80);
          H[p].dataset.m='bad';sub(p,'答錯了，這題鎖住');
          if(lock[1-p]){ph='gap';qid++;H.forEach((h,q)=>set(q,Q.real,'兩邊都答錯'));after(1.8,next)}
        }
      }

      H.forEach((h,p)=>h.querySelectorAll('.ans button').forEach(b=>b.addEventListener('pointerdown',e=>{
        e.preventDefault();e.stopPropagation();
        answer(p,b.dataset.v==='1');
      })));
      onHalf(H,p=>{if(ph==='ready'&&!Duo.isAI(p))rdy(p)});

      const K={KeyA:[0,true],KeyS:[0,false],KeyK:[1,true],KeyL:[1,false]};
      return{
        frame(){bar.style.setProperty('--t',ph==='q'?Math.max(0,1-(rt.clock-qs)/QT):0)},
        key(c,e){
          if(e.repeat)return false;
          const k=K[c];
          if(k){answer(k[0],k[1]);return true}
        }
      };
    }
  });
})(window.Duo);
