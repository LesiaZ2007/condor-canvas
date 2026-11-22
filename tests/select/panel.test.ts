import { describe, expect, it } from "vitest";
import { openPanel, selStore } from "@/select/selectTool";

const sel = (id: string) => ({ itemIds: [id], strokeRefs: [] });

describe("selection bar panels", () => {
  it("open for the selection they were opened for", () => {
    openPanel("area", sel("a"));
    expect(selStore.getState().panel).toBe("area");
  });

  it("close for good once something else is selected — reselecting doesn't reopen them", () => {
    openPanel("area", sel("a"));
    selStore.setState({ sel: sel("b") });
    selStore.setState({ sel: sel("a") });
    expect(selStore.getState().panel).toBeNull();
  });
});
