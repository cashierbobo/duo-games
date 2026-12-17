/* 記憶翻牌：輪流翻兩張牌，配對成功就得分並再翻一次 */
(function(Duo){
  const{shell,whoFirst,turnTxt,winTxt,tally2,after,finish,sfx,shuffle}=Duo;

  // 10 種牌面圖案（viewBox 0 0 40 40）
  const SYM=[
    '<path d="M20 4l4.7 10 10.8 1.2-8 7.4 2.2 10.7L20 27.9 10.3 33.3l2.2-10.7-8-7.4L15.3 14z" fill="#f2a900"/>',                    // 星星
    '<path d="M20 34S6 25 6 15a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 10-14 19-14 19z" fill="#e5383b"/>',                                   // 愛心
    '<circle cx="18" cy="21" r="14" fill="#6c4fd8"/><circle cx="26" cy="14" r="12" fill="#fffaf0"/>',                                   // 月亮
    '<circle cx="20" cy="20" r="8" fill="#ff7a1a"/><path d="M20 3v6M20 31v6M3 20h6M31 20h6M8 8l4 4M28 28l4 4M8 32l4-4M28 12l4-4" stroke="#ff7a1a" stroke-width="3.5" stroke-linecap="round"/>',  // 太陽
    '<path d="M20 4C14 14 9 19 9 25a11 11 0 0 0 22 0c0-6-5-11-11-21z" fill="#1f6fe0"/>',                                               // 水滴
    '<path d="M8 32C8 16 18 7 34 6c0 16-9 26-24 26z" fill="#2e9e55"/><path d="M11 29L26 14" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>',  // 葉子
    '<path d="M23 3L8 23h10l-3 14 17-21H22z" fill="#1b1712"/>',                                                                         // 閃電
    '<path d="M20 3l15 17-15 17L5 20z" fill="#0aa5a5"/>',                                                                               // 菱形
    '<circle cx="20" cy="20" r="12" fill="none" stroke="#e0479e" stroke-width="7"/>',                                                   // 圓環
    '<path d="M20 5l16 29H4z" fill="#8a5a2b"/>'                                                                                         // 三角形
  ];

  Duo.addGame({
    id:'memory',
    group:'turn',
    name:'記憶翻牌',
    desc:'輪流翻兩張牌，配對成功就得分並再翻一次。',
    tag:'10 對牌',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect x="5" y="11" width="23" height="33" rx="4" fill="#fffaf0" stroke="#1b1712" stroke-width="2.5" transform="rotate(-8 16 27)"/><rect x="28" y="11" width="23" height="33" rx="4" fill="#fffaf0" stroke="#1b1712" stroke-width="2.5" transform="rotate(8 39 27)"/><path d="M16 21l2.4 5 5.5.6-4.1 3.8 1.1 5.4-4.9-2.8-4.9 2.8 1.1-5.4-4.1-3.8 5.5-.6z" fill="#f2a900"/><path d="M39 21l2.4 5 5.5.6-4.1 3.8 1.1 5.4-4.9-2.8-4.9 2.8 1.1-5.4-4.1-3.8 5.5-.6z" fill="#f2a900"/></svg>',

    make(el,g){
      const deck=shuffle([...Array(10).keys(),...Array(10).keys()]);   // 每種圖案兩張，打亂
      const sc=[0,0],got=Array(20).fill(-1);                           // got[i]：第 i 張被誰配對走了
      let turn=whoFirst('memory'),open=[],busy=false;

      const ui=shell(el,
        `<div class="mmw"><div class="mm">${deck.map((s,i)=>`<button class="mc" data-i="${i}" aria-label="第 ${i+1} 張牌"><span class="face"><svg viewBox="0 0 40 40" aria-hidden="true">${SYM[s]}</svg></span></button>`).join('')}</div></div>`,
        {note:'一次翻兩張，配對成功得一分，還能再翻一次'});
      const cards=[...el.querySelectorAll('.mc')];
      const paint=()=>ui.banner(turnTxt(turn,tally2(sc[0],sc[1])));

      el.querySelector('.mm').addEventListener('click',e=>{
        const c=e.target.closest('.mc');
        if(!c||busy||g.over)return;
        const i=+c.dataset.i;
        if(got[i]>=0||open.includes(i))return;
        c.classList.add('open');open.push(i);sfx.tap();
        if(open.length<2)return;

        const[a,b]=open;
        if(deck[a]===deck[b]){
          // 配對成功：得分，同一個人繼續翻
          got[a]=got[b]=turn;
          [a,b].forEach(k=>cards[k].classList.add('got',turn?'b':'r'));
          sc[turn]++;open=[];sfx.point();paint();
          if(sc[0]+sc[1]===10){
            const w=sc[0]===sc[1]?-1:sc[0]>sc[1]?0:1;
            ui.banner(w<0?'平手 5 : 5':winTxt(w,`獲勝 ${sc[w]} : ${sc[1-w]}`));
            finish(w,1.2);
          }
        }else{
          // 沒配到：讓大家看一秒再蓋回去，換人
          busy=true;
          after(1,()=>{
            cards[a].classList.remove('open');cards[b].classList.remove('open');
            open=[];busy=false;turn^=1;paint();
          });
        }
      });
      paint();
      return{};
    }
  });
})(window.Duo);
