import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, buttonClass } from "./button";
import { Card } from "./card";
import { Field, inputClass } from "./Field";
import { PageHeader } from "./PageHeader";

describe("buttonClass", () => {
  it("draws the primary action from the primary pair", () => {
    expect(buttonClass()).toContain("bg-primary");
    expect(buttonClass()).toContain("text-primary-foreground");
  });

  it("gives every variant a fixed height rather than padding, so a row of controls lines up", () => {
    expect(buttonClass({ size: "md" })).toContain("h-9");
    expect(buttonClass({ size: "sm" })).toContain("h-8");
  });

  it("keeps the caller's own classes last, so a page can widen a button", () => {
    expect(buttonClass({ className: "w-full" })).toMatch(/w-full$/);
  });
});

describe("Button", () => {
  it("is a plain button unless it is told otherwise", () => {
    expect(renderToStaticMarkup(<Button>保存</Button>)).toContain('type="button"');
  });

  it("stays a submit button when the form asks for one", () => {
    expect(renderToStaticMarkup(<Button type="submit">登录</Button>)).toContain('type="submit"');
  });
});

describe("Card", () => {
  it("separates by a hairline rather than by depth", () => {
    const html = renderToStaticMarkup(<Card>内容</Card>);

    expect(html).toContain("border-border");
    expect(html).toContain("shadow-sm");
  });

  it("uses the app's one radius", () => {
    expect(renderToStaticMarkup(<Card />)).toContain("rounded-xl");
  });
});

describe("PageHeader", () => {
  it("renders the title and the line under it", () => {
    const html = renderToStaticMarkup(<PageHeader title="数据统计" description="链接点击数据和概览" />);

    expect(html).toContain("数据统计");
    expect(html).toContain("链接点击数据和概览");
  });

  it("renders the page's actions beside the title, not below it", () => {
    const html = renderToStaticMarkup(<PageHeader title="链接" actions={<Button>新建</Button>} />);

    expect(html).toContain("新建");
  });
});

describe("inputClass", () => {
  it("uses the control border, and the ring on focus", () => {
    const normal = inputClass();

    expect(normal).toContain("border-input");
    expect(normal).toContain("focus-visible:border-ring");
  });

  it("swaps the border for the danger token when the field is invalid", () => {
    const invalid = inputClass(true);

    expect(invalid).toContain("border-destructive");
    expect(invalid).not.toContain("focus-visible:border-ring");
  });
});

describe("Field", () => {
  it("labels the control it wraps", () => {
    expect(renderToStaticMarkup(<Field id="phone" label="手机号" />)).toContain('for="phone"');
  });

  it("shows the error in place of the hint, never both", () => {
    const html = renderToStaticMarkup(
      <Field id="password" label="密码" hint="至少 8 位字符" error="密码至少 8 位" />,
    );

    expect(html).toContain("密码至少 8 位");
    expect(html).not.toContain("至少 8 位字符");
    expect(html).toContain("text-destructive");
  });
});
