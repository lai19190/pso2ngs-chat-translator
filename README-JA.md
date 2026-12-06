# ファンタシースターオンライン2 ニュージェネシス チャット翻訳ツール

[中文](./README-ZH.md) | [English](./README.md)

日本のMMOゲーム **ファンタシースターオンライン2 ニュージェネシス（PSO2NGS）** の多言語チャット翻訳ツール。

## ユーザインタフェース

![ユーザインタフェース](/docs/images/user_interface.png)
![設定](/docs/images/settings.png)

## 機能

- **リアルタイム翻訳**：チャットメッセージを複数の言語間で即時に翻訳。
- **翻訳エンジン選択**：
  - Google翻訳
  - DeepL
  - OpenAI
  - Gemini AI
  - Grok
  - OpenAI互換API（例：Ollamaや互換性のあるホスト型エンドポイント）
- **ローマ字変換対応**：日本語をローマ字に変換可能（振り仮名・送り仮名）
- **シンボルアート表示**：キャッシュ済みのPSO2シンボルアートをチャットに表示。

## インストール

1. [Releases](https://github.com/lai19190/pso2ngs-chat-translator/releases) ページから最新版をダウンロード。
2. ダウンロードしたZIPファイルを解凍。
3. `pso2ngs-chat-translator.exe` を実行。

## 使い方

1. アプリケーションを起動。
2. 設定タブで設定を行う：
   - 使用したい翻訳エンジンを選択（例：OpenAI）
   - モデルやAPIキーを入力（必要に応じて）
     - OpenAI：[モデル](https://platform.openai.com/docs/models)、[APIキー](https://platform.openai.com/api-keys)
     - Gemini：[モデル](https://ai.google.dev/gemini-api/docs/models)、[APIキー](https://ai.google.dev/gemini-api/docs/api-key)
     - Grok：[モデル](https://docs.x.ai/docs/models)、[APIキー](https://console.x.ai/)
     - DeepL：[APIキー](https://www.deepl.com/pro-api)
   - 翻訳元・翻訳先の言語を指定。
   - 必要に応じて、ローマ字変換を有効化。
3. 翻訳されたメッセージはチャットウィンドウに表示。
4. 入力欄に翻訳したいテキストを入力すると、自動的に翻訳＆クリップボードにコピーされる。

## ライセンス

このプロジェクトは [GNU General Public License v3.0](./LICENSE) のもとで公開されています。

## 謝辞

- このプロジェクトは [Chat-Translation-Tool](https://github.com/BigCuteDonut/Chat-Translation-Tool/) にインスピレーションを得た
- シンボルアートテクスチャおよびシンボルIDマッピングは [OpenSAE](https://github.com/kodemum/OpenSAE) (`Copyright (c) 2024 kodemum`, GPL-3.0) をベースにしています。詳細は [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) をご覧ください。
