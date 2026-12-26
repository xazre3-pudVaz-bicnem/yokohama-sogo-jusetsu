import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ContactForm } from "@/components/contact/ContactForm";
import { Icon } from "@/components/ui/Icon";
import { LineIcon } from "@/components/ui/LineIcon";
import { PageHero } from "@/components/ui/PageHero";
import { inquiryTopics, inquiryTopicKeys } from "@/data/services";
import { isAutoReplyOn, isContactFormEnabled, isContactFormShown } from "@/lib/contact";
import { nextSteps } from "@/lib/contact-fields";
import { img } from "@/lib/images";
import { keywordsFor } from "@/data/seo-keyword-map";
import { buildMetadata } from "@/lib/seo";
import { siteConfig, primaryPhone, mobilePhone, telHref, lineUrl, contactWays, receptionHours } from "@/lib/site";
import { Chunks } from "@/components/ui/Chunks";
import { Phrase } from "@/components/ui/Phrase";

/**
 * お問い合わせ・無料見積もり
 * 役割：電話・LINE・フォーム・Instagram の連絡方法を示し、迷わず連絡できるようにする。
 * - スマホ：電話と LINE の2つのボタン → フォーム → Instagram・送信のあとの流れ の順（2026-12-26 から。それまでは、連絡方法の一覧のあとに
 *   フォームがあり、フォームまで 1,500px ほど送る必要があった）。冒頭のイラストも、スマホでは出さない（PageHero の compact）。
 * - パソコン：左にフォーム、右に連絡方法の一覧（LINE は QR コードと ID を出す）。
 * フォームは、メール送信の設定（RESEND_API_KEY・CONTACT_TO_EMAIL）が済んでいるときだけ出す。
 * 設定前の本番では、フォームの代わりに電話と LINE の案内を出す（送れないフォームを公開しないため）。
 * そのあいだは、説明文・冒頭の文・description からも「フォーム」の案内を外す（isContactFormShown）。
 * 設定前でも、手元やプレビューでは確認用にフォームを表示する。
 */
/** 連絡方法の並び（例：お電話・LINE・フォーム）。フォームが使えないあいだは、フォームを入れない */
const WAYS_SHORT = contactWays({ instagram: false, form: isContactFormShown() }).join("・").replace("お問い合わせフォーム", "フォーム");

export const metadata: Metadata = buildMetadata({
  title: "お問い合わせ・無料見積もり",
  description: `横浜総合住設へのお問い合わせ・無料見積もりのご依頼はこちらから。給湯器・エアコン・トイレ・外壁塗装・リフォームなど、住まいの工事のご相談を、${WAYS_SHORT}でお受けしています。お見積もりは無料、現地調査にうかがいます。`,
  path: "/contact",
  keywords: keywordsFor("/contact"),
});

export default function ContactPage() {
  const phone = primaryPhone();
  const mobile = mobilePhone();
  const hours = receptionHours();
  const instagram = siteConfig.social.instagram;
  const line = lineUrl();
  const lineId = siteConfig.social.lineId;
  const qr = img("brand/line-qr");
  const enabled = isContactFormEnabled();
  const shown = isContactFormShown();
  const preview = !enabled && shown;

  return (
    <>
      <PageHero
        illust="illust/people-couple-talk"
        compact
        title="お問い合わせ・無料見積もり"
        lead={`ご相談とお見積もりは無料です。「交換したほうがよいのか知りたい」「おおよその費用を知りたい」という段階のご相談も、${contactWays({ instagram: false, form: shown }).join("・")}でお受けしています。`}
        crumbs={[{ name: "お問い合わせ", href: "/contact" }]}
      />

      <div className="section bg-white">
        <div className="container-x grid gap-x-12 gap-y-12 lg:grid-cols-12">
          {/* スマホ・タブレット：電話と LINE（フォームのすぐ上） */}
          {(phone || line) && (
            <div className="lg:hidden">
              <ul className={`grid gap-3 ${phone && line ? "grid-cols-2" : ""}`}>
                {phone && (
                  <li className="grid">
                    <a href={telHref(phone)} className="card card-line flex flex-col px-3.5 py-4 sm:px-5" data-cv="tel">
                      <span className="flex items-center gap-2 text-[0.9375rem] font-bold text-ink">
                        <Icon name="phone" className="size-5 shrink-0 text-brand-700" />
                        <span><Phrase>電話で相談する</Phrase></span>
                      </span>
                      <span className="num mt-2 whitespace-nowrap text-[clamp(1rem,4.6vw,1.375rem)] font-medium leading-tight text-navy-900">{phone}</span>
                      {hours && <span className="mt-1.5 text-xs leading-relaxed text-ink-mute"><Chunks parts={["受付", siteConfig.contact.hours, siteConfig.contact.hoursDays ? `（${siteConfig.contact.hoursDays}）` : ""].filter(Boolean)} /></span>}
                    </a>
                  </li>
                )}
                {line && (
                  <li className="grid">
                    <a href={line} target="_blank" rel="noopener noreferrer" className="card card-line flex flex-col px-3.5 py-4 sm:px-5" data-cv="line">
                      <span className="flex items-center gap-2 text-[0.9375rem] font-bold text-ink">
                        <LineIcon className="size-5" />
                        <span><Phrase>LINE で相談する</Phrase></span>
                      </span>
                      <span className="mt-2 text-xs leading-relaxed text-ink-mute"><Phrase>友だちに追加して、メッセージや写真を送るだけです。</Phrase></span>
                    </a>
                  </li>
                )}
              </ul>
              {phone && <p className="mt-3 text-xs leading-relaxed text-ink-mute">お電話が混み合っているときは、折り返しのご連絡までお時間をいただく場合があります。</p>}
            </div>
          )}

          {/* フォーム */}
          <div id="form" className="scroll-mt-28 lg:col-span-8">
            <h2 className="h-section">お問い合わせフォーム</h2>
            {/* フォームが使えないあいだは、「24時間お受けしています」と書かない（すぐ下の「準備中」と食い違う） */}
            {shown && (
              <p className="mt-3 text-[0.9375rem] leading-[1.95]">
                24時間お受けしています。必須の項目は、相談したい工事・お名前・電話番号の3つだけです。気になる所や機器の写真も、ここから送れます。くわしい内容は、ご連絡の際にあらためてうかがいます。
              </p>
            )}

            <div className="mt-8">
              {shown ? (
                <ContactForm
                  topics={inquiryTopics}
                  topicKeys={inquiryTopicKeys}
                  note={siteConfig.contact.formNote}
                  preview={preview}
                  lineUrl={line}
                  phone={phone ? { display: phone, href: telHref(phone), hours } : undefined}
                  autoReply={isAutoReplyOn()}
                />
              ) : (
                <div className="rounded-2xl bg-cream px-5 py-4">
                  <p className="text-lg font-bold text-ink">フォームは、ただいま準備中です。</p>
                  <p className="mt-2 text-[0.9375rem] leading-[1.95]">
                    お手数ですが、{contactWays({ form: false }).join("・")}でご連絡ください。お見積もりは無料で、現地調査にもうかがいます。
                  </p>
                  {phone && (
                    <a href={telHref(phone)} className="num mt-3 inline-block text-[1.75rem] font-medium tracking-wider text-navy-900" data-cv="tel">
                      {phone}
                    </a>
                  )}
                  {line && (
                    <p className="mt-3">
                      <a href={line} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm" data-cv="line">
                        <LineIcon className="size-5" />
                        <span><Phrase>LINE で相談する</Phrase></span>
                      </a>
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 連絡方法（電話と LINE は、スマホ・タブレットでは上のボタンに出しているので、ここには出さない） */}
          <aside className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
            <dl className="card card-line px-5 sm:px-6">
              {phone && (
                <div className="border-b-2 border-dotted border-silver-300 py-5 last:border-b-0 max-lg:hidden">
                  <dt className="text-[0.8125rem] font-bold tracking-wider text-ink-mute">お電話</dt>
                  <dd className="mt-1">
                    <a href={telHref(phone)} className="num text-[1.9rem] font-medium leading-tight tracking-wider text-navy-900 transition-colors hover:text-brand-700" data-cv="tel">
                      {phone}
                    </a>
                    {mobile && (
                      <a href={telHref(mobile)} className="num mt-1 block text-lg font-medium tracking-wider text-navy-900" data-cv="tel">
                        携帯 {mobile}
                      </a>
                    )}
                    {hours && <span className="mt-1 block text-sm text-ink-mute">受付 {hours}</span>}
                    <span className="mt-2 block text-[0.8125rem] leading-relaxed text-ink-mute">お電話が混み合っているときは、折り返しのご連絡までお時間をいただく場合があります。</span>
                  </dd>
                </div>
              )}
              {line && (
                <div className="border-b-2 border-dotted border-silver-300 py-5 last:border-b-0 max-lg:hidden">
                  <dt className="text-[0.8125rem] font-bold tracking-wider text-ink-mute">LINE</dt>
                  <dd className="mt-1 text-[0.9375rem] leading-[1.9]">
                    公式アカウントを友だちに追加して、メッセージでご相談いただけます。機器の型番のシールや、設置場所の写真もお送りください。
                    <a href={line} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm mt-3 w-full" data-cv="line">
                      <LineIcon className="size-5" />
                      <span><Phrase>LINE で相談する</Phrase></span>
                    </a>
                    {/* パソコンで見ている方は、ボタンを押しても LINE を開けないことが多いので、スマホで読み取る QR コードを出す */}
                    <span className="mt-4 flex items-center gap-4">
                      <Image
                        src={qr.src}
                        width={112}
                        height={112}
                        alt="LINE 公式アカウントを友だちに追加する QR コード"
                        unoptimized
                        loading="lazy"
                        className="size-28 shrink-0 rounded-lg border border-silver-300 bg-white p-1"
                      />
                      <span className="text-[0.8125rem] leading-relaxed text-ink-mute">
                        パソコンでご覧の方は、スマートフォンの LINE で QR コードを読み取ってください。
                        {lineId && <span className="mt-1 block">ID 検索：{lineId}</span>}
                      </span>
                    </span>
                  </dd>
                </div>
              )}
              {instagram && (
                <div className="border-b-2 border-dotted border-silver-300 py-5 last:border-b-0">
                  <dt className="text-[0.8125rem] font-bold tracking-wider text-ink-mute">Instagram</dt>
                  <dd className="mt-1 text-[0.9375rem] leading-[1.9]">
                    メッセージでもご相談いただけます。
                    <a href={instagram} target="_blank" rel="noopener noreferrer" className="text-link mt-0.5 inline-flex items-center gap-1 break-all text-[0.875rem] tracking-normal">
                      {/* 1行に入りきらない幅では、単語の切れ目で折り返す（「…solution／s」のように、最後の1文字だけが次の行に落ちないように） */}
                      <span>
                        <Chunks parts={`@${siteConfig.social.instagramHandle}`.split(/(?=total|housing|solutions)/)} />
                      </span>
                      <Icon name="arrowUpRight" className="size-3.5 shrink-0" />
                    </a>
                  </dd>
                </div>
              )}
              <div className="py-5">
                <dt className="text-[0.8125rem] font-bold tracking-wider text-ink-mute">送信のあとの流れ</dt>
                <dd className="mt-2">
                  <ol className="space-y-3">
                    {nextSteps().map((a, i) => (
                      <li key={a.title} className="flex gap-3.5">
                        <span className="num w-4 shrink-0 text-base font-medium leading-[1.7] text-silver-500">{i + 1}</span>
                        <div>
                          <p className="text-[0.9375rem] font-bold text-ink">{a.title}</p>
                          <p className="mt-0.5 text-sm leading-relaxed">{a.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-4">
                    <Link href="/flow" className="link-arrow !text-sm">
                      <span><Phrase>工事の流れ</Phrase></span>
                      <Icon name="arrowRight" className="size-3.5" />
                    </Link>
                  </p>
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    </>
  );
}
