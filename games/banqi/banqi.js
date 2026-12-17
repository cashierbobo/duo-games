/*
 * 暗棋（台灣常見規則）
 * - 32 顆棋子蓋著打亂放在 4×8 棋盤。第一個翻棋的人，翻到什麼顏色就執那個顏色。
 * - 每回合可以：翻一顆蓋著的棋、把自己的棋往上下左右走一格、或吃掉相鄰的對方棋子。
 * - 大小：帥／將 > 仕／士 > 相／象 > 俥／車 > 傌／馬 > 炮／包 > 兵／卒，大的（或一樣大）可以吃小的；
 *   例外：兵能吃帥，帥不能吃兵。
 * - 炮不能直接吃相鄰的棋，要沿直線隔著剛好一顆棋（翻開或蓋著都算）才能吃，距離不限。
 * - 吃光對方的棋、或對方沒棋可走就贏；連續 50 步沒有翻棋或吃子算和棋。
 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,isUndo,finish,sfx,nm,shuffle}=Duo;
  const NAME={K:['帥','將'],A:['仕','士'],E:['相','象'],R:['俥','車'],H:['傌','馬'],C:['炮','包'],P:['兵','卒']};   // [紅, 黑]
  const RANK={K:7,A:6,E:5,R:4,H:3,C:2,P:1};
  const COUNT=[['K',1],['A',2],['E',2],['R',2],['H',2],['C',2],['P',5]];

  // 格子編號 i = l*4 + s：l 是長邊方向 0～7，s 是短邊方向 0～3
  const Lx=i=>Math.floor(i/4),Sx=i=>i%4;
  const neighbors=i=>{const o=[];if(Lx(i)>0)o.push(i-4);if(Lx(i)<7)o.push(i+4);if(Sx(i)>0)o.push(i-1);if(Sx(i)<3)o.push(i+1);return o};
  const canEat=(a,d)=>a.k==='P'&&d.k==='K'?true:a.k==='K'&&d.k==='P'?false:RANK[a.k]>=RANK[d.k];

  Duo.addGame({
    id:'banqi',
    group:'turn',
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
      const hist=[];

      // 手機直拿時棋盤是直的 4×8，橫拿時是橫的 8×4（CSS 用 --l、--s 排位置）
      const ui=shell(el,
        `<div class="bqw"><div class="bq">${Array.from({length:32},(_,i)=>`<div data-i="${i}" style="--l:${Lx(i)+1};--s:${Sx(i)+1}"></div>`).join('')}</div></div>`,
        {undo:true,note:'帥＞仕＞相＞俥＞傌＞炮＞兵・兵能吃帥、帥不能吃兵・炮要隔一顆棋才能吃',help:'點蓋著的棋翻開；點自己的棋，再點目標移動或吃子・U 悔棋'});
      const cells=[...el.querySelectorAll('.bq>div')];

      const owner=x=>st.col[0]===x.c?0:st.col[1]===x.c?1:-1;
      const left=c=>st.b.filter(x=>x&&x.c===c).length;

      // 第 i 格的棋可以走到／吃到哪些格子
      function targets(i){
        const a=st.b[i],out=[];
        for(const j of neighbors(i)){
          const d=st.b[j];
          if(!d)out.push(j);                                                  // 走到空格
          else if(a.k!=='C'&&d.up&&d.c!==a.c&&canEat(a,d))out.push(j);       // 吃相鄰的棋
        }
        if(a.k==='C'){                                                        // 炮：隔一顆吃
          for(const[dl,ds]of[[1,0],[-1,0],[0,1],[0,-1]]){
            let l=Lx(i)+dl,s=Sx(i)+ds,screen=false;
            while(l>=0&&l<8&&s>=0&&s<4){
              const d=st.b[l*4+s];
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
        const p=st.turn,cc=st.col[p];
        ui.banner(turnTxt(p,cc<0?'・翻一顆決定顏色':`・執${cc?'黑':'紅'}（剩 ${left(cc)} 顆）`)+(st.note?`<small>${st.note}</small>`:''));
        ui.undo.disabled=!hist.length;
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
        if(st.idle>=50){render();ui.banner('連續 50 步沒有吃子或翻棋，和棋');finish(-1,1.2);return}
        st.turn=o;render();
      }

      el.querySelector('.bq').addEventListener('click',e=>{
        const c=e.target.closest('[data-i]');
        if(!c||g.over)return;
        const i=+c.dataset.i,x=st.b[i];
        if(sel>=0&&targets(sel).includes(i)){act({flip:-1,from:sel,to:i});return}   // 走或吃
        if(x&&!x.up){act({flip:i});return}                                          // 翻棋
        if(x&&x.up&&owner(x)===st.turn){sel=sel===i?-1:i;sfx.tap();render();return} // 選自己的棋
        if(sel>=0){sel=-1;render()}                                                 // 點別處取消選取
      });

      function undo(){
        if(!hist.length||g.over)return;
        st=JSON.parse(hist.pop());sel=-1;render();
      }
      ui.undo.addEventListener('click',undo);
      render();

      return{key(c,e){if(isUndo(c,e)){undo();return true}}};
    }
  });
})(window.Duo);
