# カートリッジ

「メイドインアビス」公式サイトのアビスガイドページ（https://www.takeshobo.co.jp/sp/made-in-abyss/abyss_guide/ )に対する非公式ファン制作 Chrome 拡張。

上スクロール（帰路）で発動する「上昇負荷」の呪いを、裏で同じページを読み込んでいるもう一つの自分自身（複製）へ肩代わりさせる。表のページは呪いを一切受けず、裏の複製だけがグリッチ・警告 HUD で壊れていく。

現状は常に裏が肩代わりする（カートリッジの消費・残数管理は未実装）。

## 免責

本拡張は非公式のファン制作物である。竹書房および「メイドインアビス」の作品・権利者とは一切関係がない。

## Chrome への読み込み手順

1. `chrome://extensions` を開く
2. 右上の「デベロッパーモード」を ON にする
3. 「パッケージ化されていない拡張機能を読み込む」を押す
4. このディレクトリ（`abyss-cartridge`）を選択する
5. https://www.takeshobo.co.jp/sp/made-in-abyss/abyss_guide/ を開く

拡張のコード（`main-world.js`・`service-worker.js`・`isolated-bridge.js`）を変更した場合は、`chrome://extensions` のこの拡張のカードにあるリロードボタンを押してからページを再読み込みする。

## 操作

- マウスホイール / トラックパッド / キーボード（Space・Shift+Space・矢印上下・PageUp・PageDown・Home・End）/ タッチドラッグでスクロール操作を行う（ページ本来のネイティブスクロールは無効化されており、拡張がこれらの入力を横取りして駆動する）
- 深度ドット・層ナビゲーションボタン・トップへ戻るリンク（`#` リンク）も同じ経路でジャンプする
- 拡張のツールバーアイコンをクリック：裏の複製ページを画面右下に縮小して表示するトグル。呪いが裏だけで発動している様子を、表の全画面表示を隠さずに目視できる。もう一度クリックすると消える
- 表示中の小窓右上の「×」をクリックしても消せる
- ツールバーアイコンが効かない環境では、コンソールで `__abyssCartridge.toggleBack()` を呼んでも同じトグルができる

## 既知の制約・未検証のリスク

- カートリッジの消費・残数管理・世代劣化は未実装（今回のスコープ外）。常に裏が肩代わりする
- `minimum_chrome_version: "111"` を manifest に設定しているため、対応していない Chrome では拡張自体がインストールできない
- 裏iframeへの深度同期は iframe の `load` イベントが発火するまで有効にならない。ページ読み込み直後（画像38枚・Google Fonts の読み込み待ち）に上スクロールしても、その間は表裏ともに呪いが発動しない無反応区間がある。読み込みが終われば以降は正常に動く
- 深度ドット・層ナビゲーション・トップリンクのクリックで浅い層へジャンプした場合も「上昇」とみなし、裏に肩代わりさせる。速度・量に関係なく二値で発動するという元の方針をナビ入力にもそのまま適用した判断であり、ナビ由来のジャンプを呪いの対象に含めるべきかどうかは未確定要素として残る
- トラックパッド等で高頻度に wheel イベントが発生する入力では、`scroll` イベントを毎回同期的に dispatch しており、ブラウザ本来のイベント合体（coalescing）が効かない。1フレームに複数回のレイアウト再計算が発生しうるが、今回のパスでは最適化していない
- タッチドラッグには慣性（モーメンタムスクロール）が無い。指を離した瞬間にスクロールが止まる
- 上昇ログの `curseLevel` / `curseActive` は裏の `.ascent-hud` 要素の `dataset.lv` / `active` クラスから読んでいる。これは `triggerCurse` 内で `curseLevel` / `curseActive` の変数代入と同期して設定される値であり、CSS トランジション中の `opacity` 等とは異なり遅延なく正確な値が読める
- 裏iframeの `documentElement` には `scrollBehavior:auto` に加えて `overflowAnchor:none` を設定している。画像38枚の読み込みでビューポートより上のレイアウトが伸びると、スクロールアンカリングによってブラウザが `scrollY` を自動補正し、`scrollTo` で渡した値からずれるため。この抑止によりズレは大きく減るが、原理的にゼロを保証するものではない。ズレが気になる場合はコンソールで `__abyssCartridge.scrollDrift()` を呼べば、その時点の `front.scrollY` / `back.scrollY` / 差分をいつでも観測できる

## 開発者向け: 動作確認手順

### 0. コンソールAPI（`window.__abyssCartridge`）

拡張のツールバーアイコンが効かない環境でも、DevTools のコンソールから直接呼び出せる。

- `toggleBack()`：裏の表示/非表示をトグルし、切り替え後の状態（`true`/`false`）を返す
- `showBack()` / `hideBack()`：裏を明示的に表示/非表示にする
- `backRect()`：裏iframeの `getBoundingClientRect()` と、`transform`/`opacity`/`zIndex` をまとめて返す（小窓が見当たらないときの位置・状態確認用）
- `readFrontState()` / `readBackState()`：表/裏それぞれの `curseLevel`・`curseActive`・`scrollY` を返す
- `logAscentComparison()`：表裏を並べた比較ログを即座に1回出す
- `scrollDrift()`：現在の `front.scrollY` / `back.scrollY` とその差（`back - front`）を返す。裏が未ロードなら `drift` は `null`。上昇操作をしなくてもいつでもズレを確認できる

### 1. 拡張が有効になっていることの確認

ページを開いた直後、DevTools のコンソールで以下を実行する。

- `typeof window.__abyssCartridge` が `"object"` であること
- `__abyssCartridge.backRect()` を呼ぶと `rect` / `transform` / `opacity` / `zIndex` を含むオブジェクトが返ること
- これらが確認できない場合は拡張が注入されていない（match パターン不一致・拡張が無効・`world: "MAIN"` 非対応の Chrome など）。エラーが無いことだけでは正常動作の証明にならない

### 2. 基本動作（下降）

マウスホイールを下方向に回す。

- DEPTH 表示・ABYSS MAP パララックス・ヘッダーの scrolled クラス・ヒーローパララックスが通常どおり進む
- コンソールに `の再定義が反映されていない` 等のエラーが出ていないこと

### 3. 呪いの肩代わり確認（本題）

1. ある程度下降してから拡張のツールバーアイコンをクリックする。画面右下に赤枠と「BACK」ラベルの付いた小窓が現れ、そこに裏の複製ページが表示される（全画面の表側は隠れず、そのまま無傷で見える）。反応しない場合はコンソールで `__abyssCartridge.toggleBack()` を実行する。それでも小窓が見当たらない場合は `__abyssCartridge.backRect()` で裏iframeの `getBoundingClientRect()` と `transform`/`opacity`/`zIndex` を確認する
2. マウスホイールを上方向に何度か回す（帰路）
3. DevTools のコンソールで `__abyssCartridge.logAscentComparison()` を呼ぶと、その時点の表/裏の状態を並べて以下の形式で1行出す（自動では出ない。呼ぶたびに現在の状態を出す診断コマンド）

   ```
   [abyss-cartridge] ascent | front(無傷): curseLevel=0 curseActive=false scrollY=1234 || back(肩代わり): curseLevel=3 curseActive=true scrollY=1234 || drift=0
   ```

4. **確認すべきこと**：
   - `front` 側の `curseLevel` は常に `0`・`curseActive` は常に `false` のまま、何回上スクロールしても変化しないこと
   - `back` 側は最初の上昇で `curseActive=true` になり、`curseLevel` がそのときの層番号になること
   - 末尾の `drift`（`back.scrollY - front.scrollY`）が大きい場合はコンソールで `__abyssCartridge.scrollDrift()` を呼んで随時確認する（詳細は既知の制約を参照）
5. 右下の小窓（裏）に、上昇負荷 HUD の警告表示やグリッチノイズが出ていることを目視で確認する。表側の全画面には HUD もグリッチも一切出ない
6. 小窓右上の「×」をクリックすると小窓が閉じることを確認する。もう一度ツールバーアイコンをクリックすれば開き直せる

### 4. 呪いレベルが上がることの確認

`curseLevel` は「これまでに上昇を開始した最も深い層番号」を記録し、回復しない（元サイトの仕様）。そのため同じ層で何度上スクロールしても `curseLevel` は変化しない。段階的に上がっていく様子を見るには、以下の手順を踏む必要がある。

1. 第1層まで下降 → 上スクロール（`curseLevel` が 1 になる）
2. 第2層まで下降 → 上スクロール（`curseLevel` が 2 になる）
3. これを繰り返し、最大 7 まで到達することを確認する

最初から第7層まで下降してから上スクロールした場合は、1回の上昇で `curseLevel` がいきなり 7 になる（正常な挙動）。

## ライセンス

MIT License。詳細は [LICENSE](./LICENSE) を参照。
