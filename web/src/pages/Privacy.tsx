import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { IcpNotice } from "@/components/IcpNotice";
import { PublicSecurityNotice } from "@/components/PublicSecurityNotice";
import { TopBarControls } from "@/components/TopBarControls";
import { useI18n, useT } from "@/lib/i18n";

/**
 * Privacy policy for the guest-session product.
 *
 * Opening the site creates a session whose token lives in this browser. There is no recoverable identity
 * and no profile page. The copy below is that product, in both languages.
 */
export default function PrivacyPage() {
  const t = useT();
  const { locale } = useI18n();
  const isZh = locale === "zh";

  return (
    <div className="min-h-dvh bg-subtle px-4 py-10">
      <TopBarControls pinned />
      <div className="mx-auto max-w-3xl">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-brand-ink hover:text-brand"
        >
          <ArrowLeft className="size-4" />
          {t("返回首页")}
        </Link>

        <article className="mt-6 rounded-xl border border-line bg-canvas p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold text-strong">{t("隐私政策")}</h1>
          <p className="mt-2 text-sm text-muted">{t("最近更新日期：2026-12-01")}</p>

          {isZh ? <ChinesePolicy /> : <EnglishPolicy />}
        </article>

        {/* The same number the homepage carries: this page is the other one a visitor reaches without an
            account, and a policy that states who operates the site should say which filing it runs under. */}
        <div className="mt-6 text-center">
          <IcpNotice className="text-xs text-muted hover:text-brand" />
          <span className="mx-2 text-xs text-faint">·</span>
          <PublicSecurityNotice className="text-xs text-muted hover:text-brand" />
          <span className="mx-2 text-xs text-faint">·</span>
          <Link to="/report" className="text-xs text-muted hover:text-brand">
            {t("举报")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="text-base font-semibold text-strong">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-body">{children}</div>
    </section>
  );
}

/** A list item with a label, used for the "what we store" table. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
      <span className="shrink-0 font-medium text-strong sm:w-32">{label}</span>
      <span>{children}</span>
    </li>
  );
}

export function ChinesePolicy() {
  return (
    <>
      <Section title="一、这是什么">
        <p>
          Kada 是一个打开就能用的短链工具。第一次打开站点时，浏览器会得到一个游客会话。这个会话只属于这一台浏览器。
        </p>
      </Section>

      <Section title="二、我们保存什么">
        <ul className="space-y-2">
          <Row label="会话凭证">
            一个令牌，保存在这台浏览器的本地存储里，默认大约 720 小时后失效。清除站点数据、令牌过期，或换一台设备，都会开始一个新的会话。旧会话不能恢复，也不能在另一台设备上认领。这里没有可以找回的身份，也没有资料页。
          </Row>
          <Row label="你创建的内容">
            短链、文件夹、标签、UTM 模板，以及你主动创建的 API 令牌。令牌的明文只在创建时显示一次。
          </Row>
          <Row label="点击记录">
            有人打开短链时，我们记录时间、来源 IP、User-Agent、由 User-Agent 推断的平台，以及 Referer。这些用于点击统计，不用来把你认成一个可以恢复的身份。
          </Row>
          <Row label="访问日志">
            服务器记录请求路径、状态码和来源 IP，用于排障和阻止滥用。
          </Row>
        </ul>
      </Section>

      <Section title="三、信息如何被使用">
        <p>只用于提供短链、跳转和点击统计，以及防止滥用。我们不出售这些信息，也不把它用于本服务之外的广告。</p>
      </Section>

      <Section title="四、其他方">
        <p>
          数据存放在本服务自己的服务器和数据库中。你提交的目标网址可能会被本服务请求一次，用来显示标题预览；该请求发往你填写的网站。除法律法规要求外，我们不把这些信息交给其他方。
        </p>
      </Section>

      <Section title="五、保存多久">
        <p>
          会话凭证留在你的浏览器里。删除一条短链时，它的点击记录会一并删除。你可以在链接、文件夹、标签和 API 页面删除自己创建的内容。清除浏览器里的站点数据之后，这个会话就没有了。
        </p>
      </Section>

      <Section title="六、你能做什么">
        <p>
          你可以删除自己创建的短链和相关内容。因为会话不能认领，也不能恢复，我们无法凭一个身份把数据交到另一台设备上。如需联系，请写
          <a href="mailto:privacy@kada.click" className="text-brand-ink hover:text-brand">
            {" "}
            privacy@kada.click
          </a>
          。
        </p>
      </Section>

      <Section title="七、未成年人">
        <p>本服务不面向 14 周岁以下的儿童。若你未满 14 周岁，请在监护人陪同下使用。</p>
      </Section>

      <Section title="八、政策变更">
        <p>本政策如有变更，我们会在本页面更新并写明日期。继续使用本服务即视为接受更新后的政策。</p>
      </Section>
    </>
  );
}

export function EnglishPolicy() {
  return (
    <>
      <Section title="1. What this is">
        <p>
          Kada is a short-link tool you can use as soon as you open it. The first visit creates a guest
          session that belongs to this browser.
        </p>
      </Section>

      <Section title="2. What we store">
        <ul className="space-y-2">
          <Row label="Session">
            A token kept in this browser&apos;s local storage. It lasts about 720 hours by default. Clearing
            site data, letting it expire, or opening the site on another device starts a new session. The old
            one cannot be recovered or claimed elsewhere. There is no identity to restore, and no profile page.
          </Row>
          <Row label="What you create">
            Short links, folders, tags, UTM templates, and API tokens you choose to create. A token&apos;s
            plaintext is shown once, when it is created.
          </Row>
          <Row label="Clicks">
            When someone opens a short link we record the time, source IP, User-Agent, the platform inferred
            from that User-Agent, and the referer. That is the analytics. It is not used to treat you as a
            recoverable identity.
          </Row>
          <Row label="Access logs">
            The server records the request path, status code, and source IP to debug problems and stop abuse.
          </Row>
        </ul>
      </Section>

      <Section title="3. How it is used">
        <p>
          Only to run short links, redirects, and click analytics, and to limit abuse. We do not sell this
          information or use it to advertise outside the service.
        </p>
      </Section>

      <Section title="4. Anyone else">
        <p>
          Data stays on this service&apos;s own servers and database. The address you submit may be requested
          once so we can show a title preview; that request goes to the site you named. We do not hand the
          information to anyone else unless the law requires it.
        </p>
      </Section>

      <Section title="5. How long it stays">
        <p>
          The session token stays in your browser. Deleting a short link deletes its click records with it.
          You can delete what you created from the links, folders, tags, and API pages. After you clear this
          site&apos;s data in the browser, the session is gone.
        </p>
      </Section>

      <Section title="6. What you can do">
        <p>
          You can delete the short links and related items you created. Because a session cannot be claimed
          or restored, we cannot hand the data to someone on another device. To reach us, email{" "}
          <a href="mailto:privacy@kada.click" className="text-brand-ink hover:text-brand">
            privacy@kada.click
          </a>
          .
        </p>
      </Section>

      <Section title="7. Children">
        <p>This service is not aimed at children under 14. If you are younger, please use it with a guardian.</p>
      </Section>

      <Section title="8. Changes">
        <p>
          If this policy changes, the date above changes with it. Continuing to use the service means
          accepting the updated policy.
        </p>
      </Section>
    </>
  );
}
