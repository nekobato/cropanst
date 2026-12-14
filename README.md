# Crop and Stream

Crop and Streamは、画面の一部を切り取って、その部分を共有するためのウィンドウを作るシンプルなデスクトップアプリケーションです。
画面全体から必要な部分だけを切り出し、配信やGoogle Meet、Zoomなどの会議ソフトに画面を共有できます。
通常の画面共有の選択肢である「画面全体」「ウィンドウ」「ブラウザタブ」とは異なる、画面の一部分を切り取って共有する機能を提供します。

## デモ

https://github.com/user-attachments/assets/77d34727-377d-4f64-8ade-0fff7ba935d2

## 使い方

1. 起動時に表示される枠をドラッグで移動し、四隅や辺のハンドルでサイズを調整します。
2. 別の場所を指定するにはパレットの「新規範囲」を選んでドラッグします。前回と同じモニター構成なら「前回の範囲」で復元できます。アイコンにカーソルを重ねると操作名が表示されます。
3. 「共有用ウィンドウを開く」で範囲を確定し、会議ソフトなどでそのウィンドウを共有対象に指定します。

範囲選択中に Esc を押すと待機状態に戻ります。メニューバー（Windowsでは通知領域）のアイコンから「範囲選択を開く」を選ぶと再開できます。

### 注意事項

共有用ウィンドウは最小化すると動作を停止します。
共有用ウィンドウの上にマウスポインタが乗った場合、マウスポインタ自身の表示も画面共有に含まれます。
そのため、共有用ウィンドウは邪魔にならない隅っこに配置しておくことをおすすめします。

## ダウンロード

- [Download macOS / Apple Silicon DMG](https://github.com/nekobato/cropanst/releases/download/v0.0.7/Crop-and-Stream-0.0.7-arm64.dmg)
- [Download macOS / Intel DMG](https://github.com/nekobato/cropanst/releases/download/v0.0.7/Crop-and-Stream-0.0.7.dmg)
- [Download Windows / x64 EXE](https://github.com/nekobato/cropanst/releases/download/v0.0.7/Crop-and-Stream-Setup-0.0.7.exe)

## 動作確認環境

macOS 14.6.1 (Sonoma)

## 類似ソフトウェア

- [OBS Studio](https://obsproject.com/)
  - 画面全体のキャプチャを選択した後、クロップすることで同様のことができます

## ライセンス

MIT
