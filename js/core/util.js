/* util.js — 小工具：選元素、跳脫 HTML、隨機數、螢幕方向判斷 */
(function(Duo){
  Duo.$=s=>document.querySelector(s);

  // 把名字放進 HTML 前先跳脫，避免有人把名字取成 <script> 之類的東西
  Duo.esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // 玩家名字：p=0 紅方，p=1 藍方
  // 原始文字，給 textContent 用；電腦那一方會加上「（電腦）」
  Duo.raw=p=>(Duo.state.names[p]||(p?'藍方':'紅方'))+(Duo.isAI&&Duo.isAI(p)?'（電腦）':'');
  Duo.nm=p=>Duo.esc(Duo.raw(p));                       // 已跳脫，可以直接放進 HTML

  Duo.rnd=(a,b)=>a+Math.random()*(b-a);          // a～b 的小數
  Duo.ri=(a,b)=>Math.floor(Duo.rnd(a,b+1));       // a～b 的整數（含 b）

  // 洗牌（Fisher–Yates），會直接打亂並回傳同一個陣列
  Duo.shuffle=a=>{
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    return a;
  };

  // 手機直拿：上半邊要轉 180 度
  Duo.flipMQ=matchMedia('(orientation:portrait) and (pointer:coarse)');
  // 使用者在系統設定裡要求減少動畫
  Duo.still=matchMedia('(prefers-reduced-motion:reduce)');
})(window.Duo=window.Duo||{});
