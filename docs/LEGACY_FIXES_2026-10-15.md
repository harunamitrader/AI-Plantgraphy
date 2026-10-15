# 旧版Plantgraphyの修正と検証

2026年10月15日 / 作業ブランチ `codex/plantgraphy-legacy-fixes-20261015`

前回の監査11項目に対応した。変更前の監査記録をコミット `5b779fc` に保存し、既存DB・画像を複製した8015番の環境で検証した。依存パッケージ、既存DBのスキーマ、画像の配置、起動ショートカットは変更していない。

## 反映状態

コードの修正と複製環境での検証は完了。8000番の従来サーバーは再起動していない。停止・再起動のコマンドが自動承認レビューで拒否され、返された理由は `blocked by policy` のみだった。代替手段による強制停止は行っていない。

PC側の完全反映には、いつもの `C:\Users\sgmxk\Desktop\AI Plantgraphy を起動.lnk` を起動し、画面を再読み込みする必要がある。既存の起動スクリプトは稼働中サーバーを停止するため、解析中ではないときに行う。

GitHub Pages向けの修正もローカルに保存した。リモートへのpush・公開サイトへのデプロイは実施していない。Android実機の撮影・カメラ権限・ホーム画面からの起動は未検証。

## 修正内容

| 監査ID | 対応 |
| --- | --- |
| 01 | PC追加画面の初期化を共通スクリプト読み込み後に移し、設定済みの接続先を使用できるようにした。 |
| 02 | 名前・学名が同じで確定操作もしていない場合は、メモと場所だけを保存。状態、信頼度、候補、解析JSON、エラーを保持する。「この植物名で確定する」を追加し、同じ名前での明示的な確定も可能にした。名前変更による従来の手動修正は維持した。 |
| 03 | Service Workerをアプリのルートから登録する構成に修正。PC側は閲覧した画面・画像を保存し、APIや更新要求をキャッシュしない。オフライン表示には古いデータであることを表示する。キャッシュ書き込み失敗が通常のオンライン表示を妨げないようにした。 |
| 04 | キューで `analysis_failed`、`needs_review`、成功を区別。失敗理由と詳細へのリンクを表示し、状態取得のHTTPエラーも失敗として扱う。名前やメモはHTMLとして解釈せず、文字として表示する。 |
| 05 | 未確定の観察しかない図鑑カードに「名前は要確認」を表示。既存の自動保存・図鑑への紐付けを保持した。 |
| 06 | 別名、紐付いた観察や候補の名前を図鑑の検索に追加。例の「サルビア」から「メドーセージ」が見つかることを確認した。 |
| 07 | 写真・選択状態・メモ・場所を既存の端末内DBへ自動保存し、同じタブの再読み込み後に復元。明示保存との重複を防ぎ、受領確認後に作業下書きを消す。送信失敗時は保持する。別接続先向けの下書きは自動復元せず未送信一覧に残す。 |
| 08 | 図鑑生成失敗だけが残る場合も検索を初期化。サーバーの生成状態 `failed` に表示を合わせ、失敗理由を示す。 |
| 09 | ホームの観察数をDBの総数から取得し、最近の20件とは分けた。 |
| 10 | 図鑑の検索と写真を先に配置し、名前からの生成機能は後方の折りたたみへ移した。実行中ジョブの復帰時には自動的に開く。 |
| 11 | テスト実行時、画像保存・削除・ログ・診断が参照する保存先を一時領域へそろえた。画像保存先が一時領域内であることも検証する。 |

再起動前の検証では、既存のプロフィール補完処理が、内容を変更しない図鑑10件の更新日時を書き換えることも検出した。値に変更のない補完をスキップするように修正し、実DBの新しいコピーに初期化を2回実行しても、全テーブルの全行が変わらないことを確認した。

## 検証結果

### 単体・APIテスト

旧版の既存54件と新規8件、合計62件がすべて成功した。

追加した検証は次のとおり。

- 解析済み・要確認・解析失敗のそれぞれで、メモの保存によって判定や候補が変わらない。
- 判定がまだない失敗記録でも、メモだけの保存で図鑑を作成しない。
- 同じ植物名を明示的に確定でき、元のAI信頼度を解析JSONへ残す。
- 別名・観察名が検索対象になり、未確定の図鑑を識別できる。
- 25件の観察がある場合、ホームで20件に切り詰められない。
- 図鑑生成失敗だけの確認待ちで、失敗理由と検索処理が出力される。
- Service Workerをルートから正しく配信できる。
- 初期化を繰り返しても、内容が変わらない図鑑の更新日時を書き換えない。

検証コマンド:

```powershell
& 'C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\.venv\Scripts\python.exe' -m unittest discover -s 'C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\server\tests' -p 'test_*.py'
```

### ブラウザの操作テスト

独立したブラウザ環境で34項目の操作チェックを実行し、すべて成功した。未処理のJavaScriptエラーは0件だった。

- PCの接続設定初期化、写真なしの送信拒否、4枚から後の3枚を選択。
- 選択を変更した写真4枚・メモ・場所の再読み込み後の復元。
- 通信失敗時の下書き保持と入力操作の復帰。
- 自動保存と明示保存の重複防止、別接続先への送信拒否。
- 未送信一覧からの送信失敗時に、写真を保持。
- PC画面と静的スマホ画面で、メモ保存後も要確認・信頼度46.8%・解析JSONを維持。
- 写真の拡大とEscapeによる終了、検索・0件表示・複数語検索。
- ホームの総件数、折りたたんだ生成機能の利用。
- スマホ用キューの成功・要確認・解析失敗・HTTPエラー表示。
- 受領済み下書きの除去と、次の撮影・送信を続けられること。
- PCのオフライン再読み込みで写真とメモを復元し、図鑑も閲覧。
- 静的スマホ画面のオフライン図鑑と最終更新の案内。
- パスワードを付けない更新要求の401拒否。

これとは別に、図鑑生成失敗だけが残る確認待ちをPC・静的スマホの両方で操作し、失敗理由の表示と0件への絞り込みを確認した。別接続先への変更後に作業中の写真を誤って復元しないこと、保存容量不足を模擬した際に写真が画面に残ること、キャッシュ保存の失敗でもオンラインの図鑑表示が続くことも確認した。

検証結果: [C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\data\qa-fixes-20261015\browser-results.json](C:/Users/sgmxk/Desktop/AI/repos/github/harunamitrader/AI-Plantgraphy/data/qa-fixes-20261015/browser-results.json)

図鑑のスマホ幅では、検索欄の位置が約827pxから約458px、最初の写真が約878pxから約509pxへ移った。

画面証拠: [C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\data\qa-fixes-20261015\library-fixed-mobile.png](C:/Users/sgmxk/Desktop/AI/repos/github/harunamitrader/AI-Plantgraphy/data/qa-fixes-20261015/library-fixed-mobile.png)、[C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\data\qa-fixes-20261015\queue-states-fixed.png](C:/Users/sgmxk/Desktop/AI/repos/github/harunamitrader/AI-Plantgraphy/data/qa-fixes-20261015/queue-states-fixed.png)。

### 実際のAI解析

複製環境でPC追加画面から直接送信し、HTTP 200と観察IDの受領を確認。Antigravity CLI経由の `Gemini 3.8 Flash (Medium)` による解析が27.150秒で完了した。結果は「ラベンダー」、信頼度46.8%、要確認。PC・静的スマホでメモを変更しても、この状態と信頼度が維持された。

これは送信から解析結果保存までの経路を確認する試験であり、植物同定の精度全般を保証するものではない。

## 実データと復帰用の保存物

最終照合で、実データの図鑑104件・観察127件・候補278件を維持し、DBの全3テーブルの全行のハッシュが開始時と一致した。既存画像領域の1,216ファイルもすべて複製と一致した。実AI解析・メモ編集などのテスト記録は複製側にのみ作成した。

- 変更前のGitチェックポイント: `5b779fc`。
- 実DBの追加バックアップ: `C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\data\qa-fixes-20261015\before-restart.sqlite`。
- データの照合結果: `C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\data\qa-fixes-20261015\production-after.json`。
- 再起動前の初期化検証: `C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\data\qa-fixes-20261015\restart-preflight.json`。
- テスト環境・画面証拠・操作スクリプト: `C:\Users\sgmxk\Desktop\AI\repos\github\harunamitrader\AI-Plantgraphy\data\qa-fixes-20261015`。

検証した範囲では、既存の登録・閲覧・手動修正・バックアップ・認証の回帰は検出していない。未検証の実機機能や公開サイトへの反映と、コードの検証完了は区別する。
