/*
 * colors.js — 玩家顏色
 *
 * 選單裡可以替紅方、藍方各挑一個顏色（預設紅、藍）。
 * 這裡從挑的顏色自動算出亮一點、暗一點的版本，以及上面要用黑字還是白字，
 * 然後設成 CSS 變數，所有遊戲的樣式都用這些變數：
 *   --red   --red-lt   --red-dk   --red-dd   --red-ink     （紅方，也就是玩家 0）
 *   --blue  --blue-lt  --blue-dk  --blue-dd  --blue-ink    （藍方，也就是玩家 1）
 * 變數名稱保留 red / blue，意思是「紅方 / 藍方的顏色」，不一定真的是紅色和藍色。
 * 用 canvas 畫圖的遊戲（空氣曲棍球）拿不到 CSS 變數，改用 Duo.pcol(p)。
 */
(function(Duo){
  Duo.DEFAULT_COLORS=['#e5383b','#1f6fe0'];

  const hex2rgb=h=>{const n=parseInt(h.slice(1),16);return[n>>16&255,n>>8&255,n&255]};
  const rgb2hex=a=>'#'+a.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);   // a 往 b 靠近 t（0～1）
  // 相對亮度（0 黑 ～ 1 白），用來決定上面放黑字還是白字
  const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};

  function palette(hex){
    const c=hex2rgb(/^#[0-9a-f]{6}$/i.test(hex||'')?hex:'#888888');
    return{
      base:rgb2hex(c),
      lt:rgb2hex(mix(c,[255,255,255],.45)),   // 亮色：棋子反光、深色底上的字
      dk:rgb2hex(mix(c,[0,0,0],.3)),          // 暗色：棋子陰影
      dd:rgb2hex(mix(c,[0,0,0],.5)),          // 更暗：失分時的底色
      ink:lum(c)>.4?'#1b1712':'#ffffff',      // 顏色很亮就用黑字
      soft:`rgba(${c.join(',')},.09)`         // 很淡：曲棍球場的半場底色
    };
  }

  Duo.pcol=p=>palette((Duo.state.colors||[])[p]||Duo.DEFAULT_COLORS[p]);

  Duo.applyColors=function(){
    const s=document.documentElement.style;
    [['red',0],['blue',1]].forEach(([n,p])=>{
      const c=Duo.pcol(p);
      s.setProperty('--'+n,c.base);
      s.setProperty('--'+n+'-lt',c.lt);
      s.setProperty('--'+n+'-dk',c.dk);
      s.setProperty('--'+n+'-dd',c.dd);
      s.setProperty('--'+n+'-ink',c.ink);
    });
  };

  // 兩邊顏色太像（分不清楚）時回傳 true
  Duo.colorsClose=()=>{
    const a=hex2rgb(Duo.pcol(0).base),b=hex2rgb(Duo.pcol(1).base);
    return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<70;
  };
})(window.Duo=window.Duo||{});
