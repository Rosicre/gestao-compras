import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { Comparison } from "@/app/demo/commercial";
import { getRound, seed, selections } from "@/app/demo/flow";
import type { Context } from "@/app/demo/ui";

afterEach(() => vi.unstubAllGlobals());

// No ambiente Node, exercitamos os manipuladores do próprio formulário.
function controls(node: ReactNode): React.ReactElement<{
  children?: ReactNode;
  onSubmit?: (event: {
    preventDefault: () => void;
    currentTarget: object;
  }) => void;
  onClick?: (event: {
    currentTarget: { form: object };
    detail: number;
  }) => void;
}>[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child)
      ? [child, ...controls(child.props.children)]
      : [],
  );
}

function quote() {
  const data = seed();
  const q = getRound(data, 15);
  const run = vi.fn<Context["run"]>((change) => change(data));
  const view = Comparison({ q, ctx: { role: "buyer", data, run } });
  const elements = controls(view);
  const form = elements.find((el) => el.type === "form")!;
  const button = elements.find(
    (el) => el.type === "button" && el.props.children === "Encerrar rodada",
  )!;
  const fields = new FormData();
  fields.set("P06F01", "8.50");
  const target = { reportValidity: vi.fn(() => true) };
  vi.stubGlobal(
    "FormData",
    vi.fn(function (source: unknown) {
      expect(source).toBe(target);
      return fields;
    }),
  );
  const submit = () => {
    const preventDefault = vi.fn();
    form.props.onSubmit!({ currentTarget: target, preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
  };
  const activate = (detail: number) =>
    button.props.onClick!({ currentTarget: { form: target }, detail });
  return { data, q, run, fields, form, button, target, submit, activate };
}

it("CT-2026-0015 · envio implícito por Enter no preço de R$ 8,50 não encerra nem registra eventos", () => {
  const { data, q, run, fields, submit } = quote();
  const before = structuredClone(data);
  submit();
  expect(q.open).toBe(true);
  expect(run).not.toHaveBeenCalled();
  expect(data).toEqual(before);
  expect(selections(data, q.request)).toEqual({});
  expect(fields.get("P06F01")).toBe("8.50");
});

it("Enter preserva preços, fornecedores e condições até o clique em Encerrar rodada", () => {
  const { data, q, fields, submit, activate } = quote();
  fields.set("P06F02", "8.10");
  fields.set("P06", "F01");
  fields.set("P07F03", "4.25");
  fields.set("P07", "F03");
  fields.set("condition", "Entrega amanhã\nFrete incluso");
  const before = structuredClone(data);
  submit();
  expect(data).toEqual(before);
  expect(FormData).not.toHaveBeenCalled();
  activate(1);
  expect(q.open).toBe(false);
  expect(q.slots.P06).toMatchObject({
    offers: [
      { supplier: "F01", price: 8.5 },
      { supplier: "F02", price: 8.1 },
    ],
    selected: "F01",
  });
  expect(q.slots.P07).toMatchObject({
    offers: [{ supplier: "F03", price: 4.25 }],
    selected: "F03",
  });
  expect(q.condition).toBe("Entrega amanhã\nFrete incluso");
  expect(q.history).toHaveLength(2);
  expect(data.orders).toEqual(before.orders);
  expect(data.nextOrder).toBe(before.nextOrder);
});

it("a matriz não tem botão de envio padrão e mantém as condições multilinha", () => {
  const { form } = quote();
  const html = renderToStaticMarkup(form);
  expect(html).toContain('name="P06F01"');
  expect(html).toContain('<textarea name="condition"');
  for (const [tag] of html.matchAll(/<button\b[^>]*>/g))
    expect(tag).toContain('type="button"');
});

it("o botão nativo aceita ativação por teclado sem exigir clique de ponteiro", () => {
  const { data, q, button, run, activate } = quote();
  const orders = structuredClone(data.orders);
  const html = renderToStaticMarkup(button);
  expect(html).toMatch(/^<button[^>]* type="button"/);
  expect(html).not.toMatch(/disabled|tabindex="-1"/i);
  // O navegador envia click com detail zero para Enter ou Espaço no botão.
  activate(0);
  expect(run).toHaveBeenCalledOnce();
  expect(q.open).toBe(false);
  expect(q.slots.P06.selected).toBe("");
  expect(data.orders).toEqual(orders);
});

it("o botão respeita a validação nativa antes de registrar ofertas", () => {
  const { data, run, target, activate } = quote();
  const before = structuredClone(data);
  target.reportValidity.mockReturnValue(false);
  activate(1);
  expect(target.reportValidity).toHaveBeenCalledOnce();
  expect(run).not.toHaveBeenCalled();
  expect(data).toEqual(before);
});
