# CLAUDE.md — コーポレートサイト制作プロジェクト

このファイルは Claude Code がこのプロジェクトで作業する際の最上位の指示書です。
コードを書く前に、必ず `docs/` 配下の関連ドキュメントを読んでください。

## プロジェクト概要

- 目的: maido&crafts strategy株式会社 のコーポレートサイト(HP)を新規制作する
- 詳細な要件: `docs/00_project-brief.md` を参照(**最初に必ず読むこと**)
- ゴール: 個別相談(LINE経由)と法人問い合わせにつながる、温かく誠実なサイト
- 既存資産: `docs/assets/reference/` の3ページ(診断LP・会社案内・プロフィール)が文体・デザインの一次資料

## ドキュメント構成(役割別ガイドライン)

| ファイル | 役割 | いつ読むか |
|---|---|---|
| `docs/00_project-brief.md` | 要件定義・前提情報 | 作業開始時に必ず |
| `docs/01_brand-guidelines.md` | ブランド定義 | デザイン・コピー作業時 |
| `docs/02_design-system.md` | Webデザイナー観点のデザインシステム | UI実装時に必ず |
| `docs/03_ux-guidelines.md` | UXデザイナー観点の設計原則 | ページ構成・導線設計時 |
| `docs/04_copywriting-guide.md` | コピーライター観点の文章規範 | テキストを書くとき必ず |
| `docs/05_tech-spec.md` | エンジニア観点の技術仕様 | 実装・環境構築時に必ず |
| `docs/06_seo-performance.md` | SEO・パフォーマンス基準 | 実装時・リリース前 |
| `docs/07_deploy-render.md` | Render へのデプロイ手順 | 公開作業時・デプロイ不具合時 |
| `docs/content/*.md` | 各ページの構成・原稿 | 該当ページ実装時 |

## 作業の基本ルール

1. **ドキュメント優先**: このリポジトリのドキュメントと矛盾する実装をしない。矛盾に気づいたら実装前に指摘する
2. **プレースホルダの扱い**: `{{ }}` で囲まれた箇所は未確定情報。勝手に創作せず、ユーザーに確認するか `TODO:` コメントを残す
3. **1コミット1目的**: 小さく作り、動作確認してから次へ進む
4. **レスポンシブ必須**: すべてのUIはモバイル(375px)〜デスクトップ(1440px)で確認する
5. **アクセシビリティ必須**: `docs/03_ux-guidelines.md` のa11y基準を満たさないコードは完成と見なさない
6. **日本語の品質**: 表示テキストは `docs/04_copywriting-guide.md` の表記ルールに従う

## 技術スタック(詳細は docs/05_tech-spec.md)

- フレームワーク: Astro(SSR・`@astrojs/node` アダプタ)。問い合わせフォームのメール送信にサーバーが要るため静的書き出しではなく SSR
- スタイリング: Tailwind CSS(v4・デザイントークンは `src/styles/global.css` の `@theme` に一元定義)
- メール送信: Resend(`src/lib/mail.ts` / `src/pages/api/contact.ts`)
- デプロイ: Render(Web Service・Starter)。設定は `render.yaml`、手順は `docs/07_deploy-render.md`

## HPのリニューアル(2026年12月8日 決定・進行中)

- 見た目を、広告LPと同じ世界観(生成り・墨色・オレンジ)に統一する。色は全ページ切り替え済み(2026年12月9日)。章の組み方も、ヘッダーのあるページすべてで作り直し済み(2026年12月9日)。下の階層のページの冒頭は `PageHead.astro`
- 決まりは `docs/02_design-system.md` §2c。トップの章は `HomeSection`(左に見出し、右に中身)
- (2026年12月9日 変更)主な相手は「筋トレ・美容など、自分磨きをしている人」。名乗りは「中身の、パーソナルジム。」。トップの入口は扉2つ(筋トレ版・美容版の診断)。法人・新任リーダーはセカンダリ(brief §2 の追記、`docs/content/home.md` §0)
- サービスの印(ロゴ)は「中の芯」(2026年12月9日 決定。`BrandMark.astro`。決まりは `docs/02_design-system.md` §2c「印」)。会社の印(maido のシンボル)とは使い分ける
- 代表の肩書は「中身のほうの、パーソナルトレーナー」(`RepTitle.astro`)。プログラム名の「社外参謀」は変えない

## よく使うコマンド

```bash
npm run dev      # 開発サーバー起動
npm run build    # 本番ビルド
npm run lint     # Lint
npm run tidy:output             # output/ で2日以上さわっていないものを output/OLD/ へ移す(移さないものは output/.keep に書く)
npm run tidy:output -- --dry-run # 何が移るかを見るだけ
node scripts/fonts/subset-display.mjs  # 見出しの題字の書体を抜き出し直す(題字の文を変えたとき)
node scripts/fonts/subset-hand.mjs     # 手書きの書体を抜き出し直す
node scripts/note/import-note.mjs      # 代表の note の新しい記事を、コラムに取り込む(docs/content/news.md)
node scripts/ad-video/build.mjs hp     # HPの説明動画(サービスと会社・約50秒)を書き出し直す(絵と文は scripts/ad-video/hpExplain.ts)
```

## カスタムスラッシュコマンド

- `/review-design` — デザインシステム準拠のセルフレビュー
- `/review-copy` — コピーガイドライン準拠のテキストレビュー
- `/new-page` — 新規ページをガイドライン準拠で作成

## 禁止事項

- ガイドラインにない色・フォント・角丸などを勝手に追加しない
- ダミー画像以外の第三者の画像・文章を使用しない(著作権)
- 存在しない実績・数値をコピーとして創作しない(使える数字は brief の §6 のみ。注記必須)
- 売り込み調・煽り調のコピーを書かない(ブランドの根幹に反する)
- **プログラム料金をサイトに掲載しない**(brief §6b)。料金は「お問い合わせください」に統一(例外: 個別相談の60分・3,000円のみ。2026年10月31日(土)までのお申し込みは500円で、HPは `src/lib/site.ts` の `CONSULT` で一元管理・自動で戻る。静的LP・PDF・インタビューLPは11月1日に手動で戻す。もう1つの例外: 広告LP `/lp/yoyuu/` だけは、1対1のコース3つの料金を掲載する。2026年12月6日 決定。料金は `src/lib/lp/yoyuuPlans.ts` で一元管理し、コーポレートサイト側には載せない。美容版の広告LP `/lp/suhada/`(2026年12月7日 作成)も同じ料金を載せる。筋トレ版 `/lp/yoyuu/` と別ファイルなので、片方を直したら、もう片方にも要るかを確かめる。原稿は `docs/content/lp-suhada.md`。2026年12月9日 変更: 同じコース3つの料金は、HPのサービスのページと、トップ・サービスの「料金は、いくらですか」の答えにも載せる。金額は必ず `yoyuuPlans.ts` から読み込む。**法人向けの料金は、これまでどおり載せない**)
