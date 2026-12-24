import { describe, expect, it } from "vitest";
import { getFlowTemplate } from "./templates";
import { validateFlowForActivation } from "./validate";

describe("upyard_booking flow template", () => {
  const tpl = getFlowTemplate("upyard_booking")!;

  it("is registered and starts on a guest's first message", () => {
    expect(tpl).toBeTruthy();
    expect(tpl.trigger_type).toBe("first_inbound_message");
  });

  it("passes activation validation with no errors", () => {
    const issues = validateFlowForActivation(
      {
        name: tpl.name,
        trigger_type: tpl.trigger_type,
        trigger_config: tpl.trigger_config as Record<string, unknown>,
        entry_node_id: tpl.entry_node_id,
      },
      tpl.nodes.map((n) => ({
        node_key: n.node_key,
        node_type: n.node_type,
        config: n.config as Record<string, unknown>,
      })),
    );
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("interpolates the collected booking details into the confirmation", () => {
    const confirm = tpl.nodes.find((n) => n.node_key === "confirm")!;
    const text = (confirm.config as { text: string }).text;
    expect(text).toContain("{{vars.name}}");
    expect(text).toContain("{{vars.guests}}");
    expect(text).toContain("{{vars.datetime}}");
  });
});
