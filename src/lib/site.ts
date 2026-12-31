/** サイト全体で使う定数(表記統一のため一元管理) */
export const SITE = {
  companyName: 'maido&crafts strategy株式会社',
  companyNameEn: 'maido & crafts strategy',
  // サービスの名前(2026年12月9日 決定・同日変更)。HP・広告LP・名刺とも、読点を入れたこの形にそろえる(句点は付けない)。
  // トップの題字と動画の最後の画面だけは、言い切りの文として句点を付けた「中身の、パーソナルジム。」にしている。
  serviceName: '中身の、パーソナルジム',
  // 名前に必ず添える説明の句(名前だけでは、運動の施設と読まれるため)
  serviceLine: '仕事の考え方と伝え方を、1対1で鍛える',
  tagline: '人の成長が、価値を倍増させる。',
  mission:
    '成長の土台となるポータブルスキルを構築し、個人と組織の持続的な発展を促進することで、社会に貢献できる人材を輩出する',
  foundingDate: '2024-12',
  representative: '玉岡 諒太',
  address: '東京都台東区浅草1丁目13番5号 井門浅草すしや通りビル',
  // 問い合わせ窓口は、フォームとLINE。2026年12月12日(ユーザー決定): お問い合わせのページに、メールの連絡先も載せる
  // (法人向けLPに載せたものと同じ)。フォームの送信先は環境変数 CONTACT_TO で設定する
  supportEmail: 'support@ywc-maido.com',
  contactPath: '/contact/',
  /** 代表が書いている note。コラムはここと同じ内容を載せている */
  noteUrl: 'https://note.com/takoyakiman0106',
  /** LINE公式アカウントに「個別相談」と送る導線(最重要CV) */
  lineUrl:
    'https://line.me/R/oaMessage/@798sqegp/?%E5%80%8B%E5%88%A5%E7%9B%B8%E8%AB%87',
} as const;

/**
 * 法人会員のLP(東商 BizDane の広告の受け皿。2026年12月10日 作成)。
 * シンレンタルサーバーに置いた静的HTMLで、このサイトのページではない(原本は docs/content/Houjin/。docs/content/lp-houjin.md)
 */
export const HOUJIN_LP_URL = 'https://ywc-maido-okini.com/houjin/';

/** LINE公式アカウントのID */
export const LINE_ID = '@798sqegp';

/**
 * LINE公式アカウントに、指定の文言を入力済みの状態でトークを開くURL。
 * LINE側のキーワード自動応答と文言を一致させること(コロンは全角)
 */
export function lineMessageUrl(text: string): string {
  return `https://line.me/R/oaMessage/${LINE_ID}/?${encodeURIComponent(text)}`;
}

/** フッターに置く法的表記へのリンク */
export const LEGAL_NAV = [
  { href: '/privacy/', label: 'プライバシーポリシー' },
  { href: '/tokushoho/', label: '特定商取引法に基づく表記' },
] as const;

/**
 * グローバルナビ(5項目以内 + CTA — 03_ux-guidelines §3)。
 * 2026年12月9日: 主な相手を「自分磨きをしている人」に変えたので、30秒診断(新任リーダー向け)を外し、
 * 「法人の方へ」を足した。30秒診断のページ(/shindan/)は、2026年12月31日から、いまの診断(DIAG_URL)へ送るだけのページ(診断を1つにそろえるため)。ナビとフッターからは外してある(2026年12月9日。代表の note の記事と、インタビューLPからは行ける)
 */
export const NAV = [
  { href: '/services/', label: 'サービス' },
  // 2026年12月31日: 「法人の方へ」を2番目に、その次に「会社案内」(docs/renewal/SITE_REDESIGN.md §10 の6)
  { href: '/services/#corporate', label: '法人の方へ' },
  // 2026年12月31日: 「代表プロフィール」は、メニューから外した(会社案内と同じ「誰がやっているか」なので、入口を1つに。会社案内とトップの「担当する人」から行ける。フッターには残す)
  { href: '/about/', label: '会社案内' },
  { href: '/news/', label: 'お知らせ・コラム' },
] as const;

/** 個別相談についての約束(2026年12月9日 追加)。申し込みを迫らない・その場で決めなくてよい・内容を外に出さない */
export const CONSULT_PROMISE =
  '個別相談で、申し込みを迫ることはありません。その場で決めなくて構いません。うかがった内容を、外に出すこともありません。';

/**
 * 個別相談の料金(サイト全体で唯一掲載してよい金額。brief §6b / CLAUDE.md)。
 * 2026年10月31日(土)までのお申し込みは500円(2026年10月15日 決定・再延長なし)。
 * 期限を過ぎると、ページはリクエスト時の日付で自動的に通常価格だけの表記に戻る(SSR)。
 * 11月1日以降、必要なら campaign 関連の3行を消すだけでよい。
 */
/**
 * HPから診断へ送る先(広告LPの絞った版。from=hp で、相手を絞る言い方だけを言い換えて見せる)。
 * 2026年12月24日: トップの扉(/#home-doors)を経由させず、直接送る(診断までの手数を減らすため)
 */
export const DIAG_URL = '/lp/yoyuu/?v=2&from=hp';

export const CONSULT = {
  minutes: 60,
  normal: '3,000円',
  campaign: '500円',
  campaignUntil: '2026-10-31',
  campaignUntilLabel: '2026年10月31日(土)',
} as const;

/** 特別価格の期間中か(日本時間の当日23:59:59まで) */
export function consultCampaignActive(now: Date = new Date()): boolean {
  return now.getTime() <= new Date(`${CONSULT.campaignUntil}T23:59:59+09:00`).getTime();
}

/** 「60分・500円(通常3,000円・2026年10月31日(土)まで)」/ 期限後は「60分・3,000円」 */
export function consultPriceLabel(): string {
  if (!consultCampaignActive()) return `${CONSULT.minutes}分・${CONSULT.normal}`;
  return `${CONSULT.minutes}分・${CONSULT.campaign}(通常${CONSULT.normal}・${CONSULT.campaignUntilLabel}まで)`;
}

/** 文中用: 「通常3,000円のところ、2026年10月31日(土)までのお申し込みは500円」/ 期限後は「3,000円」 */
export function consultPriceNote(): string {
  if (!consultCampaignActive()) return CONSULT.normal;
  return `通常${CONSULT.normal}のところ、${CONSULT.campaignUntilLabel}までのお申し込みは${CONSULT.campaign}`;
}

/** 日付を「2026年8月27日」形式にする(04_copywriting-guide §4) */
export function formatDate(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}
