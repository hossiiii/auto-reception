# AI受付システム デバッグログ機能

AI受付システムの動作を詳細に追跡するためのログ機能を実装しました。

## ログの種類

### ログカテゴリ
- **conversation**: 会話フロー（音声認識、応答生成）
- **calendar**: カレンダー操作（検索、API呼び出し）
- **ai_decision**: AI判断（名前抽出、用件分類、マッチング）
- **webrtc**: WebRTC接続（音声通信）
- **system**: システム操作（初期化、API呼び出し）

### ログレベル
- **info**: 一般的な情報
- **warn**: 警告
- **error**: エラー
- **debug**: デバッグ情報

## ログ確認方法

### 1. 開発サーバーのコンソールで確認
```bash
# 開発サーバー起動
npm run dev

# 別のターミナルでテストログを実行（ログバナーが表示される）
curl http://localhost:3000/api/test-log

# または、ブラウザで直接アクセス
# http://localhost:3000/api/test-log

# 開発サーバーのコンソールにカラー付きログが表示されます
# ╭─────────────────────────────────────────────────────────────╮
# │                    🤖 AI受付システム                        │
# │                     デバッグログ有効                        │
# ├─────────────────────────────────────────────────────────────┤
# │ ログレベル: INFO
# │ カテゴリ  : ALL
# ├─────────────────────────────────────────────────────────────┤
# │ カテゴリ凡例:
# │  [CONVERSATION ] 会話フロー（音声認識・応答生成）
# │  [CALENDAR     ] カレンダー操作（検索・API呼び出し）
# │  [AI_DECISION  ] AI判断（名前抽出・用件分類）
# │  [WEBRTC       ] WebRTC接続（音声通信）
# │  [SYSTEM       ] システム操作（初期化・API）
# ╰─────────────────────────────────────────────────────────────╯
#
# 12:34:56.789 [CONVERSATION ] INFO  会話フロー開始
#                                    (入力:"田中と申します", 用件:meeting)
# 12:34:56.790 [AI_DECISION  ] INFO  来訪者名前抽出  
#                                    (入力:"田中と申します", 名前:田中)
# 12:34:56.791 [CALENDAR     ] INFO  カレンダー検索開始
#                                    (予約:見つかった, イベント数:1)

# AI受付システムを実際に使用した場合
# http://localhost:3000/ にアクセスして「受付開始」→音声入力
```

#### ログレベル・カテゴリの設定
`.env.local`で調整可能：
```bash
# ログレベル設定（debug, info, warn, error）
LOG_LEVEL=info

# カテゴリフィルター（空で全カテゴリ表示）
LOG_CATEGORIES=conversation,calendar,ai_decision

# 例：カレンダー関連のみ表示
LOG_CATEGORIES=calendar

# 例：エラーのみ表示
LOG_LEVEL=error
```

### 2. API経由での確認
```bash
# 全ログを取得
curl http://localhost:3000/api/debug/logs

# カテゴリ別ログを取得
curl "http://localhost:3000/api/debug/logs?category=conversation"
curl "http://localhost:3000/api/debug/logs?category=calendar"
curl "http://localhost:3000/api/debug/logs?category=ai_decision"

# エラーログのみを取得
curl "http://localhost:3000/api/debug/logs?level=error"

# 最新10件のログを取得
curl "http://localhost:3000/api/debug/logs?limit=10"

# 複数条件での絞り込み
curl "http://localhost:3000/api/debug/logs?category=calendar&level=error&limit=5"
```

### 3. ブラウザからの確認
開発者ツールのコンソールで以下を実行：
```javascript
// グローバルログオブジェクトへのアクセス
window.receptionLogger.getAllLogs()

// カテゴリ別ログ取得
window.receptionLogger.getLogs('conversation')
window.receptionLogger.getLogs('calendar')

// セッション統計の確認
window.receptionLogger.getSessionStats()
```

## ログ管理API

### ログ取得
```http
GET /api/debug/logs?category=<category>&level=<level>&limit=<number>
```

### ログクリア
```http
DELETE /api/debug/logs
```

### ログエクスポート
```http
POST /api/debug/logs
```
JSONファイルとしてダウンロード可能

## 主要ログポイント

### 1. 会話フロー
```
[CONVERSATION] 会話フロー開始
[AI_DECISION] 来訪者名前抽出
[AI_DECISION] 来訪者用件判定
[CONVERSATION] 会議予約の確認開始
[CONVERSATION] 最終応答生成完了
```

### 2. カレンダー検索
```
[CALENDAR] カレンダー検索開始
[CALENDAR] カレンダー検索パラメータ設定
[CALENDAR] カレンダーA検索開始
[CALENDAR] カレンダーA検索完了
[AI_DECISION] 来訪者名でイベントフィルタリング開始
[AI_DECISION] イベントマッチング
[CALENDAR] カレンダー検索結果
```

### 3. システム初期化
```
[SYSTEM] 受付システム初期化開始
[WEBRTC] WebRTCサポート確認完了
[SYSTEM] APIキー取得開始
[SYSTEM] APIキー取得完了
[WEBRTC] WebRTC接続作成開始
[WEBRTC] WebRTC接続作成完了
[SYSTEM] 受付システム初期化完了
```

## トラブルシューティング

### よくある問題とログでの確認方法

1. **音声認識が動作しない**
   ```bash
   curl "http://localhost:3000/api/debug/logs?category=webrtc"
   ```

2. **カレンダー検索が失敗する**
   ```bash
   curl "http://localhost:3000/api/debug/logs?category=calendar&level=error"
   ```

3. **名前抽出が正しく動作しない**
   ```bash
   curl "http://localhost:3000/api/debug/logs?category=ai_decision"
   ```

4. **API呼び出しエラー**
   ```bash
   curl "http://localhost:3000/api/debug/logs?category=system&level=error"
   ```

## ログ出力例

### 会話開始時
```json
{
  "id": "log_1234567890_abc123",
  "timestamp": "2025-08-01T10:00:00.000Z",
  "level": "info",
  "category": "conversation",
  "message": "会話フロー開始",
  "data": {
    "visitorInput": "田中と申します。14時から会議の予約をしています。",
    "step": "start"
  },
  "sessionId": "session_1234567890_xyz789"
}
```

### AI判断時
```json
{
  "id": "log_1234567891_def456",
  "timestamp": "2025-08-01T10:00:01.000Z",
  "level": "info",
  "category": "ai_decision",
  "message": "来訪者名前抽出",
  "data": {
    "input": "田中と申します。14時から会議の予約をしています。",
    "extractedName": "田中",
    "success": true
  }
}
```

### カレンダー検索時
```json
{
  "id": "log_1234567892_ghi789",
  "timestamp": "2025-08-01T10:00:02.000Z",
  "level": "info",
  "category": "calendar",
  "message": "カレンダー検索結果",
  "data": {
    "searchTerm": "田中",
    "reservationFound": true,
    "eventsCount": 1,
    "events": [
      {
        "summary": "田中様との会議",
        "start": "2025-08-01T14:00:00+09:00",
        "attendees": 3
      }
    ]
  }
}
```

## パフォーマンス監視

セッション統計で以下を確認可能：
- 総ログ数
- カテゴリ別ログ数
- エラー数
- セッション継続時間

```bash
curl "http://localhost:3000/api/debug/logs" | jq '.stats'
```

この機能により、AI受付システムの動作を詳細に追跡し、問題の特定と解決を迅速に行うことができます。