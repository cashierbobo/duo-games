/* 終極密碼：1～100 藏著一個數字，輪流猜、範圍越縮越小，猜中的人就輸 */
(function(Duo){
  const{split,halves,writer,PAUSE,whoFirst,finish,sfx,vib,ri,raw}=Duo;
  const KEYS=['1','2','3','4','5','6','7','8','9','0','刪','猜'];

  Duo.addGame({
    id:'guess',
    group:'turn',
    name:'終極密碼',
    desc:'1～100 藏著一個數字，輪流猜、範圍越縮越小，猜中的人就輸。',
    tag:'螢幕數字鍵盤',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="6" y="9" width="44" height="38" rx="8" fill="#1b1712"/><text x="28" y="38" text-anchor="middle" font-size="26" font-weight="900" fill="#ffd23f" font-family="system-ui,sans-serif">?</text><path d="M14 40h8M34 40h8" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',

    make(el,g){
      const sec=ri(1,100);   // 密碼
      // 可以猜的範圍是 lo+1 ～ hi-1
      let lo=0,hi=101,turn=whoFirst('guess'),typed='',last=`${raw(turn)} 先猜`;

      // 兩半各有一組數字鍵盤，只有輪到的人能按
      el.innerHTML=split(p=>`<div class="gr">1 ～ 100</div><div class="gs"></div><div class="gt"></div><div class="pad">${KEYS.map(k=>`<button data-k="${k}">${k}</button>`).join('')}</div><div class="kbd">也可以用鍵盤打數字，Enter 送出</div>`,PAUSE);
      const H=halves(el),gr=writer(H,'.gr'),gs=writer(H,'.gs'),gt=writer(H,'.gt');

      function paint(){
        [0,1].forEach(p=>{
          H[p].dataset.m=p===turn?'':'idle';
          gr(p,`${lo+1} ～ ${hi-1}`);
          gs(p,last+(hi-lo===2&&p===turn?'・只剩一個數字了…':''));
          gt(p,p===turn?(typed||'＿'):'等對方猜');
        });
      }

      function press(p,k){
        if(p!==turn||g.over)return;
        if(k==='刪'){typed=typed.slice(0,-1);sfx.tap()}
        else if(k==='猜'){
          if(!typed)return;
          const v=+typed;typed='';
          if(v<=lo||v>=hi){
            // 超出範圍：搖一下提醒
            sfx.bad();
            const t=H[p].querySelector('.gt');
            t.classList.remove('shake');void t.offsetWidth;t.classList.add('shake');
            gt(p,'＿');gs(p,`要猜 ${lo+1} ～ ${hi-1} 之間的數字`);
            return;
          }
          if(v===sec){
            // 踩到密碼：猜的人輸
            [0,1].forEach(q=>{
              H[q].dataset.m=q===p?'bad':'';
              gr(q,`密碼是 ${sec}`);
              gs(q,q===p?'你踩到密碼了！':`${raw(p)} 踩到密碼`);
              gt(q,'');
            });
            sfx.bad();vib(200);finish(1-p,1.4);
            return;
          }
          if(v<sec)lo=v;else hi=v;
          last=`${raw(p)} 猜 ${v}，太${v<sec?'小':'大'}了`;
          turn=1-p;sfx.tap();
        }
        else{
          if(typed.length>=3)return;
          typed=(typed+k).replace(/^0+/,'');   // 不能 0 開頭
          sfx.tap();
        }
        paint();
      }

      H.forEach((h,p)=>h.querySelectorAll('.pad button').forEach(b=>b.addEventListener('pointerdown',e=>{
        e.preventDefault();
        press(p,b.dataset.k);
      })));
      paint();

      // 鍵盤只有一個，就給輪到的人用
      return{
        key(c){
          const d=/^(?:Digit|Numpad)(\d)$/.exec(c);
          if(d){press(turn,d[1]);return true}
          if(c==='Backspace'){press(turn,'刪');return true}
          if(c==='Enter'||c==='NumpadEnter'){press(turn,'猜');return true}
        }
      };
    }
  });
})(window.Duo);
