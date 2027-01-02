import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PageLoading from "../components/PageLoading/PageLoading";
import { installChunkReload } from "../utils/chunkReload";

// A window stand-in, so each "page load" has its own listeners.
const page = () => Object.assign(new EventTarget(), { location: { reload: vi.fn() } });
const fail = (target) => {
  const event = new Event("vite:preloadError", { cancelable: true });
  target.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  sessionStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("missing chunks after a deploy", () => {
  it("reloads once, and not again when the reloaded page fails too", () => {
    const first = page();
    installChunkReload(first);
    expect(fail(first).defaultPrevented).toBe(true);
    expect(first.location.reload).toHaveBeenCalledTimes(1);

    const second = page();
    installChunkReload(second);
    expect(fail(second).defaultPrevented).toBe(false);
    expect(second.location.reload).not.toHaveBeenCalled();
  });

  it("may reload again after a start that went well", () => {
    sessionStorage.setItem("smartcafe_chunk_reload", "1");
    const target = page();
    installChunkReload(target);
    vi.advanceTimersByTime(30000);
    fail(target);
    expect(target.location.reload).toHaveBeenCalledTimes(1);
  });
});

it("says it is loading, invisibly at first", () => {
  render(<PageLoading />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading...");
  expect(screen.getByRole("status")).toHaveClass("appear-late");
});
