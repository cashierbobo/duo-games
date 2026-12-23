# 雙人對戰小遊戲

兩個人在同一支手機或同一台電腦上對戰的網頁小遊戲合集。
**直接用瀏覽器打開 `index.html` 就能玩**，不需要架伺服器，也不用安裝任何東西。

## 檔案結構

```
雙人對戰小遊戲/
├─ index.html            頁面骨架：選單畫面、遊戲畫面，以及載入所有 CSS / JS
├─ README.md
├─ css/
│  ├─ base.css           主題色、字型、深色模式、全站共用設定
│  ├─ menu.css           選單畫面
│  ├─ play.css           遊戲共用：分割畫面、暫停鍵、結算畫面、暫停視窗
│  └─ board.css          輪流下的遊戲共用：版面、輪到誰、悔棋鈕
├─ js/
│  ├─ core/              核心（所有遊戲共用）
│  │  ├─ state.js        玩家名字、總比分、音效設定，存到瀏覽器
│  │  ├─ util.js         小工具：選元素、跳脫 HTML、隨機數、洗牌、螢幕方向
│  │  ├─ colors.js       玩家顏色：從選的顏色算出亮色、暗色、黑字或白字，設成 CSS 變數
│  │  ├─ sound.js        音效與手機震動
│  │  ├─ loop.js         遊戲迴圈、會跟著暫停的計時器 Duo.after()
│  │  ├─ ui.js           分割畫面、暫停鍵、雙方準備流程
│  │  ├─ flow.js         遊戲註冊、開始、暫停、結算、回選單、鍵盤分派
│  │  ├─ ai.js           電腦對手共用：誰是電腦、難度、「想一下再下」的排程器
│  │  └─ board.js        輪流下的遊戲共用：版面、輪到誰、悔棋、先手輪替
│  ├─ menu.js            選單：依照註冊的遊戲自動產生卡片、名字與比分
│  └─ main.js            程式進入點
└─ games/                每個遊戲一個資料夾，彼此互不相依
   │  ── 比手速（group: 'fast'，用分割畫面）──
   ├─ reaction/          反應對決
   ├─ tug/               拔河狂點
   ├─ math/              數學快答
   ├─ hockey/            空氣曲棍球
   │  ── 動腦・輪流下（group: 'turn'，大多用 board.js）──
   ├─ four/              四子棋
   ├─ gomoku/            五子棋（可以悔棋）
   ├─ othello/           黑白棋（可以悔棋）
   ├─ dots/              點格棋（可以悔棋）
   ├─ banqi/             暗棋（可以悔棋，規則寫在 banqi.js 開頭）
   ├─ memory/            記憶翻牌
   └─ guess/             終極密碼（用分割畫面，各自一組數字鍵盤）
```

每個遊戲資料夾裡有一個 `.js`，需要自己的樣式時再多一個 `.css`。

## 檔案之間怎麼溝通

所有 JS 檔案共用一個全域物件 `window.Duo`。每個檔案都長這樣：

```js
(function(Duo){
  // 這裡宣告的變數只有這個檔案看得到
  Duo.某個功能 = ...;   // 掛到 Duo 上，其他檔案才用得到
})(window.Duo = window.Duo || {});
```

所以 `index.html` 裡 `<script>` 的**順序很重要**：核心 → 遊戲 → 選單 → main.js，
後面的檔案會用到前面檔案掛到 `Duo` 上的東西。

> 為什麼不用 `import` / `export`（ES Modules）？
> 因為瀏覽器不允許「直接雙擊打開的 HTML」（`file://`）載入 ES Modules，
> 那樣就一定要架本機伺服器才能玩。用 `window.Duo` 的寫法，雙擊 `index.html` 就能直接玩，在學校電腦上最方便。

## 一個遊戲模組長什麼樣子

每個遊戲用 `Duo.addGame()` 把自己註冊進來，選單會自動多一張卡片：

```js
Duo.addGame({
  id:   'xxx',                 // 英文代號，不能重複
  group:'turn',                // 放在選單哪一區：'fast' 比手速、'turn' 動腦・輪流下
  vsComputer:true,             // 能跟電腦玩（沒寫的話，有一方是電腦時這個遊戲不能選）
  name: '遊戲名稱',
  desc: '一句話說明玩法',
  tag:  '先得 5 分・按 A / L',  // 卡片下方的小字
  icon: '<svg viewBox="0 0 56 56">…</svg>',

  // 開始遊戲時呼叫：el 是遊戲畫面的容器，g 是這一局的物件
  make(el, g){
    el.innerHTML = '…';         // 把遊戲畫面畫進來

    // 分出勝負時：Duo.finish(贏家)   0 紅方、1 藍方、-1 平手
    // 需要「幾秒後做某事」時：Duo.after(秒數, 函式)（暫停時不會倒數）

    return {                    // 下面四個都可以省略
      frame(dt){},              // 每格畫面呼叫一次，dt 是秒數
      key(code, e){},           // 有人按鍵；用到這個鍵就回傳 true
      keyup(code){},            // 放開按鍵
      stop(){}                  // 離開遊戲時收拾（例如取消監聽）
    };
  }
});
```

## 新增一個遊戲的步驟

1. 在 `games/` 裡開一個新資料夾，例如 `games/tictactoe/`（井字棋）。
2. 新增 `tictactoe.js`，照上面的樣子寫 `Duo.addGame({...})`。
   需要的共用功能直接從 `Duo` 拿，例如：
   ```js
   const { split, halves, onHalf, writer, ready, PAUSE, after, finish, sfx, vib, nm } = Duo;
   ```
3. 需要自己的樣式就新增 `tictactoe.css`。
4. 在 `index.html` 加兩行：
   ```html
   <link rel="stylesheet" href="games/tictactoe/tictactoe.css">   <!-- 放在 <head> 裡 -->
   <script src="games/tictactoe/tictactoe.js"></script>           <!-- 放在其他遊戲後面、menu.js 前面 -->
   ```

完成，選單就會出現新遊戲。核心和其他遊戲的檔案都不用改。

## 常用的共用功能

**所有遊戲**

| 功能 | 用途 |
| --- | --- |
| `Duo.after(秒, fn)` | 會跟著暫停的計時器 |
| `Duo.finish(p, 延遲秒數)` | 結束這局，累計比分並顯示結算畫面 |
| `Duo.sfx.tap()` 等 | 音效：`tap` `beep` `go` `point` `bad` `hit` `win` |
| `Duo.nm(p)` / `Duo.raw(p)` | 玩家名字：`nm` 已跳脫可以直接放進 HTML；`raw` 是原文，給 `textContent` 用 |
| `Duo.ri(a, b)` / `Duo.shuffle(陣列)` | a～b 的隨機整數／洗牌 |
| `Duo.rt.clock` | 遊戲時間（秒），暫停時不會前進 |

**比手速（分割畫面）**——在 `js/core/ui.js`

| 功能 | 用途 |
| --- | --- |
| `Duo.split(half, mid, cls)` | 產生上下（橫拿時左右）兩半的畫面，`half(p)` 回傳玩家 p 那一半的 HTML |
| `Duo.halves(el)` | 拿到 `[紅方那一半, 藍方那一半]` 兩個元素 |
| `Duo.onHalf(H, fn)` | 有人點某一半時呼叫 `fn(p)` |
| `Duo.ready(H, set, go)` | 「雙方都點一下才開始」的流程 |

**輪流下（棋盤）**——在 `js/core/board.js`

| 功能 | 用途 |
| --- | --- |
| `Duo.shell(el, 棋盤HTML, {undo, note, help})` | 產生版面：上下「輪到誰」、說明、暫停鍵、悔棋鈕；回傳 `{banner, undo}` |
| `ui.turn(p, {act, extra, small})` | 輪到玩家 p：手機面對面時，輪到的人看到 `act`（例如「輪到你下棋」），另一邊看到「請等待對方…」；電腦上只有一條提示，寫「輪到 某某」。`extra`、`small` 可以是函式 `q => 給玩家 q 看的字` |
| `ui.banner(html)` | 上下兩條提示寫一樣的字（分出勝負時用） |
| `Duo.turnTxt(p)` / `Duo.winTxt(p, 文字)` | 「輪到 某某」／「某某 獲勝」的提示 HTML |
| `Duo.tally2(a, b)` | 紅藍兩色的比數，例如 `・ 3 : 2` |
| `Duo.whoFirst(id)` | 這一局誰先（每局自動輪流） |
| `Duo.isUndo(code, e)` | 這個按鍵是不是悔棋（U 或 Ctrl+Z） |
| `Duo.svgPt(svg, e)` | 把手指位置換成 SVG 裡的座標 |

悔棋的做法：每一步之前把整盤狀態 `JSON.stringify(st)` 推進一個陣列（就是堆疊），
悔棋時 `pop()` 出來還原。五子棋、黑白棋、點格棋、暗棋都是這樣寫的。

## 電腦對手

選單裡紅方、藍方各有「玩家／電腦」切換鈕，兩邊都選電腦就是電腦互打；有電腦時會出現「簡單／普通／困難」難度。
設定存在 `Duo.state.ai`（例如 `[false, true]` 代表藍方是電腦）和 `Duo.state.level`（0、1、2）。

反應對決、拔河狂點沒有 `vsComputer`，所以有一方是電腦時不能選。

**輪流下的遊戲怎麼接電腦**（每個遊戲都是同一個套路）：

```js
const ai = Duo.aiTimer();

function maybeAI(){                       // 每次換人之後呼叫
  if(!g.over && Duo.isAI(turn)) ai.schedule(() => play(電腦選的那一步, true));
}

function play(move, byAI){
  if(Duo.isAI(turn) && !byAI) return;     // 輪到電腦時，人點的不算
  …下棋…
  turn ^= 1; render(); maybeAI();
}
```

悔棋時先 `ai.cancel()` 取消電腦還沒下的那一步，再一路 `pop()` 回到輪到真人的時候。

**各遊戲的電腦怎麼想**

| 遊戲 | 方法 | 難度差在哪 |
| --- | --- | --- |
| 四子棋 | 負極大值搜尋（negamax）＋ α-β 剪枝，評分看所有「連續四格」 | 往後看 2／4／6 步 |
| 黑白棋 | 同上，評分用位置權重（角落最好）＋可下的步數 | 往後看 1／3／4 步 |
| 五子棋 | 每個空點打分數：自己下這裡多好（進攻）＋對手下這裡多好（防守） | 簡單會看走眼 |
| 點格棋 | 能圍就圍 → 不畫格子的第三條邊 → 真的要送分就送最少的 | 簡單會亂畫 |
| 暗棋 | 每個動作打分數：吃到多少 − 自己被威脅多少 ＋ 追擊；全部翻開後改用搜尋往後看 | 殘局往後看 3／4 步 |
| 記憶翻牌 | 翻開的牌有機率記住，記得一對就翻那一對 | 記住的機率 35%／70%／95% |
| 終極密碼 | 在範圍內挑數字，一個一個按給你看 | 簡單亂猜，其他猜中間附近 |
| 數學快答 | 隔一段時間作答，有機率答錯 | 作答時間與正確率 |
| 空氣曲棍球 | 球在對方半場就守門（預測球路），球在自己半場就繞到球後方往球門推 | 反應時間、球拍速度、守門準確度 |

四子棋和黑白棋的搜尋就是在「遊戲樹」上做深度優先搜尋：每個節點是一個盤面，每條邊是一步棋，
α-β 剪枝會跳過一定不會被選到的分支，所以可以看得比較深。

## 玩家顏色

選單裡名字下面的色塊可以替紅方、藍方各挑一個顏色（預設紅、藍），「恢復紅藍色」可以改回來。
選好的顏色存在 `Duo.state.colors`，`js/core/colors.js` 會算出幾個版本並設成 CSS 變數：

| 變數 | 用途 |
| --- | --- |
| `--red` / `--blue` | 玩家的顏色本身（名字是「紅方／藍方」的意思，不一定是紅色、藍色） |
| `--red-lt` / `--blue-lt` | 亮一點：棋子反光、深色底上的字 |
| `--red-dk` / `--blue-dk` | 暗一點：棋子陰影 |
| `--red-dd` / `--blue-dd` | 更暗：失分時的底色 |
| `--red-ink` / `--blue-ink` | 放在這個顏色上的字：顏色很亮就是黑字，不然是白字 |

寫新遊戲時，玩家的顏色一律用這些變數，換顏色就會自動跟著變。
用 canvas 畫圖的（例如空氣曲棍球）拿不到 CSS 變數，改用 `Duo.pcol(p)`，它會回傳 `{base, lt, dk, dd, ink, soft}`。
棋盤類遊戲的畫面上邊是藍方的顏色、下邊是紅方的顏色（寫在 `css/board.css` 的 `.tbase`）。
